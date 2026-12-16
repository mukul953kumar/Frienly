import http from "node:http";
import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { createApp } from "./app";

function startTestServer() {
  const app = createApp();
  const server = http.createServer(app);
  return new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address() as AddressInfo;
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => done());
          }),
      });
    });
  });
}

test("API health and security boundaries work", async () => {
  const srv = await startTestServer();
  try {
    const health = await fetch(`${srv.url}/health`);
    assert.equal(health.status, 200);
    const healthJson = (await health.json()) as { ok: boolean };
    assert.equal(healthJson.ok, true);

    const profileRes = await fetch(`${srv.url}/api/v1/profiles/me`);
    assert.equal(profileRes.status, 401);

    const adminRes = await fetch(`${srv.url}/api/v1/admin/stats`);
    assert.equal(adminRes.status, 401);

    const changePwRes = await fetch(`${srv.url}/api/v1/auth/change-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: "NewPassword123" }),
    });
    assert.equal(changePwRes.status, 401);

    const underageDob = new Date();
    underageDob.setUTCFullYear(underageDob.getUTCFullYear() - 16);
    const registerRes = await fetch(`${srv.url}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "minor@example.com",
        password: "Password123",
        dob: underageDob.toISOString(),
        displayName: "Minor",
        gender: "Man",
        acceptTerms: true,
      }),
    });
    assert.equal(registerRes.status, 403);

    const missingRes = await fetch(`${srv.url}/api/v1/does-not-exist`);
    assert.equal(missingRes.status, 404);

    const badOriginRes = await fetch(`${srv.url}/api/v1/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example.com",
      },
      body: JSON.stringify({ target: "a@b.com", password: "Password123" }),
    });
    assert.equal(badOriginRes.status, 403);

    const otpRes = await fetch(`${srv.url}/api/v1/auth/send-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: "a@b.com", channel: "EMAIL" }),
    });
    assert.equal(otpRes.status, 404);

    const configRes = await fetch(`${srv.url}/api/v1/auth/config`);
    assert.equal(configRes.status, 200);
    const configJson = (await configRes.json()) as {
      googleEnabled: boolean;
      emailOtpRequired: boolean;
    };
    assert.equal(typeof configJson.emailOtpRequired, "boolean");

    const verifyEmailRes = await fetch(`${srv.url}/api/v1/auth/verify-email-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: "123456" }),
    });
    assert.equal(verifyEmailRes.status, 401);

    const verifyRegOtpRes = await fetch(
      `${srv.url}/api/v1/auth/verify-register-otp`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "invalid-email", code: "123456" }),
      }
    );
    assert.equal(verifyRegOtpRes.status, 400);

    const verifyResetOtpRes = await fetch(
      `${srv.url}/api/v1/auth/verify-reset-otp`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "invalid-email", code: "123456" }),
      }
    );
    assert.equal(verifyResetOtpRes.status, 400);

    const presenceRes = await fetch(`${srv.url}/api/v1/presence`);
    assert.equal(presenceRes.status, 200);
    const presenceJson = (await presenceRes.json()) as {
      onlineCount: number;
      liveQueueCount: number;
    };
    assert.equal(typeof presenceJson.onlineCount, "number");

    const oversizedBodyRes = await fetch(`${srv.url}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: "a".repeat(150_000), password: "x" }),
    });
    assert.equal(oversizedBodyRes.status, 413);
  } finally {
    await srv.close();
  }
});
