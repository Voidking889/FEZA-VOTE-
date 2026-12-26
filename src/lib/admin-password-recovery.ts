import "server-only";
import nodemailer from "nodemailer";

export async function sendAdminPasswordResetEmail(email: string, resetUrl: string) {
  const user = process.env.FEZA_SMTP_USER;
  const pass = process.env.FEZA_SMTP_PASS;
  if (!user || !pass) throw new Error("Gmail SMTP is not configured.");

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    requireTLS: true,
    auth: { user, pass: pass.replace(/\\s+/g, "") },
  });

  await transporter.sendMail({
    from: { name: "FEZA VOTE", address: user },
    to: email,
    subject: "Reset your FEZA VOTE administrator password",
    text: `Reset your FEZA VOTE administrator password using this link: ${resetUrl}

The link expires in 30 minutes and can only be used once. If you did not request this, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#17212b">
      <h2 style="color:#f47b20">FEZA VOTE</h2>
      <p>We received a request to reset the password for your campus administrator account.</p>
      <p><a href="${resetUrl}" style="display:inline-block;padding:13px 20px;background:#f47b20;color:#111820;text-decoration:none;border-radius:8px;font-weight:bold">Reset password</a></p>
      <p>This link expires in 30 minutes and can only be used once.</p>
      <p>If you did not request this, you can ignore this email. Your password will not change.</p>
    </div>`,
  });
}
