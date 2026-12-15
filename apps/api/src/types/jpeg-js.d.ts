declare module "jpeg-js" {
  export function decode(
    jpegData: Uint8Array | Buffer,
    opts?: {
      useTArray?: boolean;
      formatAsRGBA?: boolean;
      maxResolutionInMP?: number;
      maxMemoryUsageInMB?: number;
    }
  ): { width: number; height: number; data: Uint8Array };
  export function encode(
    rawImageData: { data: Buffer | Uint8Array; width: number; height: number },
    quality?: number
  ): { data: Buffer; width: number; height: number };
}
