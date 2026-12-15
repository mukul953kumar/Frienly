import test from "node:test";
import assert from "node:assert/strict";
import jpeg from "jpeg-js";
import { analyzeLiveSelfie } from "./selfie-ai";

test("analyzeLiveSelfie rejects blank image with NO_FACE_DETECTED", async () => {
  const width = 160;
  const height = 160;
  const frameData = Buffer.alloc(width * height * 4, 240);
  const encoded = jpeg.encode({ data: frameData, width, height }, 80);
  const dataUrl = `data:image/jpeg;base64,${encoded.data.toString("base64")}`;

  await assert.rejects(
    () => analyzeLiveSelfie(dataUrl),
    (err: { code?: string }) => err.code === "NO_FACE_DETECTED"
  );
});
