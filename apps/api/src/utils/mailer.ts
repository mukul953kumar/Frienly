import { env } from "../config/env";
import { AppError } from "./errors";

export type EmailOtpPurpose = "REGISTER" | "VERIFY" | "RESET_PASSWORD";

function getEmailCopy(purpose: EmailOtpPurpose, code: string) {
  if (purpose === "RESET_PASSWORD") {
    return {
      subject: `${code} is your Frienly password reset code`,
      heading: "Reset your Frienly password",
      intro: "Use the 6-digit verification code below to set a new password.",
    };
  }
  return {
    subject: `${code} is your Frienly verification code`,
    heading: "Verify your email on Frienly",
    intro: "Enter this 6-digit verification code to confirm your email address.",
  };
}

export async function sendOtpEmail(input: {
  to: string;
  code: string;
  purpose: EmailOtpPurpose;
}) {
  if (!env.RESEND_API_KEY) {
    if (env.NODE_ENV === "production") {
      throw new AppError(
        503,
        "EMAIL_NOT_CONFIGURED",
        "Email verification service is not configured"
      );
    }
    console.info(`[DEV OTP] ${input.purpose} ${input.to}: ${input.code}`);
    return;
  }

  const copy = getEmailCopy(input.purpose, input.code);
  const html = `
    <div style="font-family:Arial,sans-serif;background:#FBF5FA;padding:24px;color:#301B35;">
      <div style="max-width:460px;margin:0 auto;background:#FFFFFF;border:1px solid #E8D7F0;border-radius:20px;padding:28px;">
        <div style="font-size:20px;font-weight:700;color:#D978C7;margin-bottom:8px;">Frienly</div>
        <h1 style="font-size:18px;margin:0 0 10px 0;color:#301B35;">${copy.heading}</h1>
        <p style="font-size:14px;line-height:1.5;color:#5D4A62;margin:0 0 20px 0;">${copy.intro}</p>
        <div style="background:#FBF5FA;border:1px dashed #D978C7;border-radius:14px;padding:16px;text-align:center;font-size:30px;font-weight:700;letter-spacing:8px;color:#301B35;margin-bottom:20px;">
          ${input.code}
        </div>
        <p style="font-size:12px;color:#8A7C8D;margin:0;">
          This code expires in 10 minutes. Never share it with anyone. If you did not request this, you can safely ignore this email.
        </p>
      </div>
    </div>
  `.trim();

  const text = `${copy.heading}\n\nYour Frienly code is: ${input.code}\nExpires in 10 minutes. If you did not request this, ignore this email.`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL,
      to: [input.to],
      subject: copy.subject,
      html,
      text,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("Resend email delivery failed:", res.status, errText);
    throw new AppError(
      502,
      "EMAIL_SEND_FAILED",
      "Could not send verification email right now"
    );
  }
}
