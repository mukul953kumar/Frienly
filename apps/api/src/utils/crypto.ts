import crypto from "node:crypto";
import bcrypt from "bcryptjs";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function verifyPasswordFlexible(password: string, hash: string) {
  if (await verifyPassword(password, hash)) {
    return true;
  }
  const trimmed = password.trim();
  if (trimmed.length > 0 && trimmed !== password) {
    return verifyPassword(trimmed, hash);
  }
  return false;
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function calculateAge(dob: Date) {
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())
  ) {
    age--;
  }
  return age;
}
