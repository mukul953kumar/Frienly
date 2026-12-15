import fs from "node:fs";
import path from "node:path";
import * as tf from "@tensorflow/tfjs";
import { setWasmPaths } from "@tensorflow/tfjs-backend-wasm";
import jpeg from "jpeg-js";
import { AppError } from "../../utils/errors";

interface HumanFaceResult {
  faceScore?: number;
  boxScore?: number;
  gender?: string;
  genderScore?: number;
  real?: number;
  live?: number;
}

interface HumanInstance {
  tf: typeof tf;
  load: () => Promise<void>;
  detect: (input: tf.Tensor) => Promise<{ face: HumanFaceResult[] }>;
}

let humanPromise: Promise<HumanInstance> | null = null;
let fetchPatched = false;

function findModelsDir() {
  const candidates = [
    path.resolve(process.cwd(), "node_modules/@vladmandic/human/models"),
    path.resolve(process.cwd(), "../../node_modules/@vladmandic/human/models"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  throw new Error("Human AI models directory not found");
}

function findWasmDir() {
  const candidates = [
    path.resolve(process.cwd(), "node_modules/@tensorflow/tfjs-backend-wasm/dist"),
    path.resolve(
      process.cwd(),
      "../../node_modules/@tensorflow/tfjs-backend-wasm/dist"
    ),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) return dir;
  }
  throw new Error("TFJS WASM directory not found");
}

function findHumanBundle() {
  const candidates = [
    path.resolve(
      process.cwd(),
      "node_modules/@vladmandic/human/dist/human.node-wasm.js"
    ),
    path.resolve(
      process.cwd(),
      "../../node_modules/@vladmandic/human/dist/human.node-wasm.js"
    ),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) return file;
  }
  throw new Error("Human WASM bundle not found");
}

function ensureFileFetchPatch() {
  if (fetchPatched) return;
  fetchPatched = true;
  const origFetch = globalThis.fetch;
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.startsWith("file://")) {
      const filePath = url.replace(/^file:\/\//, "");
      const buf = fs.readFileSync(filePath);
      return Promise.resolve(new Response(buf, { status: 200 }));
    }
    return origFetch(input, init);
  };
}

async function getHumanInstance(): Promise<HumanInstance> {
  if (!humanPromise) {
    humanPromise = (async () => {
      ensureFileFetchPatch();
      const wasmDir = `${findWasmDir().replace(/\\/g, "/")}/`;
      const modelsDir = `file://${findModelsDir().replace(/\\/g, "/")}/`;
      setWasmPaths(wasmDir);

      const HumanModule = require(findHumanBundle()) as {
        Human: new (config: Record<string, unknown>) => HumanInstance;
      };

      const instance = new HumanModule.Human({
        backend: "wasm",
        wasmPath: wasmDir,
        modelBasePath: modelsDir,
        debug: false,
        async: false,
        face: {
          enabled: true,
          detector: { enabled: true, modelPath: "blazeface.json", maxDetected: 2 },
          description: { enabled: true, modelPath: "faceres.json" },
          antispoof: { enabled: true, modelPath: "antispoof.json" },
          liveness: { enabled: true, modelPath: "liveness.json" },
          mesh: { enabled: true, modelPath: "facemesh.json" },
          iris: { enabled: false },
          emotion: { enabled: false },
        },
        body: { enabled: false },
        hand: { enabled: false },
        gesture: { enabled: false },
        object: { enabled: false },
      });

      await instance.tf.setBackend("wasm");
      await instance.tf.ready();
      await instance.load();
      return instance;
    })();
  }
  return humanPromise;
}

export async function analyzeLiveSelfie(dataUrl: string) {
  const match = dataUrl.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new AppError(400, "INVALID_SELFIE", "Live JPEG selfie is required");
  }

  const buffer = Buffer.from(match[1], "base64");
  const decoded = jpeg.decode(buffer, {
    useTArray: true,
    formatAsRGBA: true,
    maxResolutionInMP: 4,
    maxMemoryUsageInMB: 64,
  });
  const { width, height, data } = decoded;
  if (width < 120 || height < 120 || width > 2048 || height > 2048) {
    throw new AppError(400, "SELFIE_INVALID_SIZE", "Selfie dimensions out of allowed range");
  }

  const rgb = new Int32Array(width * height * 3);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    rgb[j] = data[i];
    rgb[j + 1] = data[i + 1];
    rgb[j + 2] = data[i + 2];
  }

  const human = await getHumanInstance();
  const tensor = human.tf.tensor4d(rgb, [1, height, width, 3], "int32");
  let result: { face: HumanFaceResult[] };
  try {
    result = await human.detect(tensor);
  } finally {
    human.tf.dispose(tensor);
  }

  if (!result.face || result.face.length === 0) {
    throw new AppError(
      422,
      "NO_FACE_DETECTED",
      "No clear face detected. Look directly at the camera in good lighting."
    );
  }

  if (result.face.length > 1) {
    throw new AppError(
      422,
      "MULTIPLE_FACES",
      "Only one person should be visible in the live selfie."
    );
  }

  const face = result.face[0];
  const faceScore = face.faceScore ?? face.boxScore ?? 0;
  if (faceScore < 0.6) {
    throw new AppError(
      422,
      "LOW_FACE_QUALITY",
      "Face is unclear. Please retake in better lighting."
    );
  }

  if (typeof face.real === "number" && face.real < 0.4) {
    throw new AppError(
      422,
      "SPOOF_DETECTED",
      "Live face check failed. Use your real camera directly."
    );
  }

  const rawGender = (face.gender ?? "").toLowerCase();
  const confidence = face.genderScore ?? 0;
  if ((rawGender !== "male" && rawGender !== "female") || confidence < 0.55) {
    throw new AppError(
      422,
      "GENDER_UNCERTAIN",
      "Could not verify clearly. Center your face in bright light and try again."
    );
  }

  return {
    detectedGender: rawGender === "male" ? ("Man" as const) : ("Woman" as const),
    confidence: Math.round(confidence * 100),
    livenessScore: Math.round((face.real ?? 1) * 100),
  };
}
