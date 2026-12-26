import "server-only";

export async function sendAdminPasswordResetEmail(email: string, resetUrl: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FEZA_EMAIL_FROM;
  if (!apiKey || !from) throw new Error("Email delivery is not configured.");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Reset your FEZA VOTE administrator password",
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#17212b">
        <h2 style="color:#f47b20">FEZA VOTE</h2>
        <p>We received a request to reset the password for your campus administrator account.</p>
        <p><a href="${resetUrl}" style="display:inline-block;padding:13px 20px;background:#f47b20;color:#111820;text-decoration:none;border-radius:8px;font-weight:bold">Reset password</a></p>
        <p>This link expires in 30 minutes and can only be used once.</p>
        <p>If you did not request this, you can ignore this email. Your password will not change.</p>
      </div>`,
      text: `Reset your FEZA VOTE administrator password using this link: ${resetUrl}\n\nThe link expires in 30 minutes and can only be used once. If you did not request this, ignore this email.`,
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Email provider rejected the message: ${detail.slice(0, 300)}`);
  }
}
