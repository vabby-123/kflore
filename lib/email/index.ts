const RESEND_API_KEY = process.env.RESEND_API_KEY;
const BUSINESS_EMAIL = process.env.BUSINESS_EMAIL;

/**
 * Sends a transactional notification email via Resend when RESEND_API_KEY is
 * configured. Silently no-ops otherwise (the enquiry is still saved to the
 * database and visible in /admin) so local development never fails on a
 * missing third-party key.
 */
export async function sendEnquiryNotification(params: {
  customerName: string;
  phone?: string;
  email?: string;
  message?: string;
  interestedProduct?: string;
}) {
  if (!RESEND_API_KEY || !BUSINESS_EMAIL) {
    console.info("[email] RESEND_API_KEY / BUSINESS_EMAIL not configured — skipping notification email.");
    return { skipped: true };
  }

  const html = `
    <h2>New KFLORÉ enquiry</h2>
    <p><strong>Name:</strong> ${escapeHtml(params.customerName)}</p>
    ${params.phone ? `<p><strong>Phone:</strong> ${escapeHtml(params.phone)}</p>` : ""}
    ${params.email ? `<p><strong>Email:</strong> ${escapeHtml(params.email)}</p>` : ""}
    ${params.interestedProduct ? `<p><strong>Interested product:</strong> ${escapeHtml(params.interestedProduct)}</p>` : ""}
    ${params.message ? `<p><strong>Message:</strong><br/>${escapeHtml(params.message)}</p>` : ""}
  `;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "KFLORÉ Website <onboarding@resend.dev>",
      to: [BUSINESS_EMAIL],
      subject: `New enquiry from ${params.customerName}`,
      html,
    }),
  });

  if (!res.ok) {
    console.error("[email] Failed to send notification:", await res.text());
    return { skipped: false, ok: false };
  }
  return { skipped: false, ok: true };
}

/**
 * Sends one email through Resend. Skips quietly (returns { skipped: true }) when RESEND_API_KEY
 * isn't set, so ordering never fails because email isn't configured.
 *
 * EMAIL_FROM must be an address on a domain verified in Resend (e.g. "KFLORÉ <orders@kflore.com.my>");
 * Resend's shared onboarding@resend.dev sender can only deliver to the Resend account owner.
 */
export async function sendEmail(params: { to: string | string[]; subject: string; html: string; replyTo?: string }) {
  if (!RESEND_API_KEY) {
    console.info(`[email] RESEND_API_KEY not configured, skipping "${params.subject}".`);
    return { skipped: true as const };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "KFLORÉ <onboarding@resend.dev>",
        to: Array.isArray(params.to) ? params.to : [params.to],
        subject: params.subject,
        html: params.html,
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      }),
    });
    if (!res.ok) {
      console.error(`[email] Failed to send "${params.subject}":`, await res.text());
      return { skipped: false as const, ok: false };
    }
    return { skipped: false as const, ok: true };
  } catch (err) {
    console.error(`[email] Failed to send "${params.subject}":`, err);
    return { skipped: false as const, ok: false };
  }
}

export function isEmailConfigured() {
  return Boolean(RESEND_API_KEY);
}

export function escapeHtml(input: string) {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
