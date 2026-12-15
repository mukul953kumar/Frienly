import { z } from "zod";

const DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

export const imageSourceSchema = z
  .string()
  .trim()
  .max(950_000)
  .refine(
    (val) =>
      val.startsWith("https://") ||
      val.startsWith("http://") ||
      DATA_IMAGE_REGEX.test(val),
    { message: "Must be a valid URL or JPEG/PNG/WebP image" }
  );
