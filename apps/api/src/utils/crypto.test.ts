import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateAge,
  hashPassword,
  sha256,
  verifyPassword,
  verifyPasswordFlexible,
} from "./crypto";

test("calculateAge enforces exact 18+ birthday boundary", () => {
  const now = new Date();
  const eighteenYearsAgo = new Date(
    Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate())
  );
  const seventeenYearsAgo = new Date(
    Date.UTC(now.getUTCFullYear() - 18, now.getUTCMonth(), now.getUTCDate() + 1)
  );
  assert.equal(calculateAge(eighteenYearsAgo), 18);
  assert.equal(calculateAge(seventeenYearsAgo), 17);
});

test("hashPassword and verifyPassword validate credentials", async () => {
  const hash = await hashPassword("SecretPass123");
  assert.notEqual(hash, "SecretPass123");
  assert.equal(await verifyPassword("SecretPass123", hash), true);
  assert.equal(await verifyPassword("WrongPass", hash), false);
  assert.equal(await verifyPasswordFlexible(" SecretPass123 ", hash), true);
});

test("sha256 hashes deterministically", () => {
  assert.equal(sha256("token"), sha256("token"));
  assert.notEqual(sha256("token-a"), sha256("token-b"));
});
