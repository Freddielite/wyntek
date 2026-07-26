// Sends transactional emails via Resend (https://resend.com).
//
// Setup (5 minutes):
//   1. Sign up free at https://resend.com
//   2. Dashboard -> API Keys -> create one, copy it into RESEND_API_KEY
//   3. For RESEND_FROM_EMAIL: while testing, leave it unset — it defaults to
//      Resend's shared "onboarding@resend.dev" sender, which works with no
//      setup. Once you verify your own domain in Resend, set
//      RESEND_FROM_EMAIL="Wyntek <noreply@yourdomain.com>" instead.

export async function sendMail({ to, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL || "Wyntek <onboarding@resend.dev>";

  if (!apiKey) {
    return {
      sent: false,
      reason:
        "RESEND_API_KEY is not set. Sign up free at resend.com, create an API key, add it to .env.local, and restart the server.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ from, to, subject, html, text }),
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const reason = `Resend rejected it: "${data.message || res.status}".`;
      console.warn("[mail]", reason);
      return { sent: false, reason };
    }
    return { sent: true };
  } catch (err) {
    const reason = `Could not reach api.resend.com (${err.name}). Check the server's internet connection.`;
    console.warn("[mail]", reason);
    return { sent: false, reason };
  }
}

// Sent when you reply to a buyer's dispute from the admin dashboard --
// lets them know without them having to keep checking the download page.
export async function sendDisputeReplyEmail({ to, productTitle, text, link }) {
  const subject = `Update on your ${productTitle} report`;
  const textBody = [
    `Hi,`,
    ``,
    `You have a new reply about your "${productTitle}" purchase:`,
    ``,
    text,
    ``,
    link ? `View the full conversation and reply here: ${link}` : null,
    ``,
    `— Wyntek Technologies`,
  ]
    .filter((line) => line !== null)
    .join("\n");
  const html = `
    <div style="font-family: sans-serif; font-size: 15px; color: #111;">
      <p>Hi,</p>
      <p>You have a new reply about your <strong>${productTitle}</strong> purchase:</p>
      <p style="white-space: pre-wrap; border-left: 3px solid #ddd; padding-left: 12px; color: #333;">${text}</p>
      ${link ? `<p><a href="${link}" style="color:#2563eb;">View the full conversation and reply</a></p>` : ""}
      <p>— Wyntek Technologies</p>
    </div>
  `;
  return sendMail({ to, subject, text: textBody, html });
}

export async function sendDownloadLinkEmail({ to, productTitle, link }) {
  const subject = `Your ${productTitle} download link`;
  const text = [
    `Hi,`,
    ``,
    `Here's a fresh download link for your purchase of "${productTitle}":`,
    link,
    ``,
    `This link works for 7 days and up to 5 downloads.`,
    ``,
    `— Wyntek Technologies`,
  ].join("\n");
  const html = `
    <div style="font-family: sans-serif; font-size: 15px; color: #111;">
      <p>Hi,</p>
      <p>Here's a fresh download link for your purchase of <strong>${productTitle}</strong>:</p>
      <p><a href="${link}" style="color:#2563eb;">${link}</a></p>
      <p>This link works for 7 days and up to 5 downloads.</p>
      <p>— Wyntek Technologies</p>
    </div>
  `;
  return sendMail({ to, subject, text, html });
}

// Sent whenever hosting goes active for a purchase -- whether the buyer
// paid for it themselves or an admin comped/added it manually. Deliberately
// does NOT put the actual admin password in the email body: email isn't a
// secure channel end-to-end, so this only ever links back to the buyer's
// own download page, which shows the real password over HTTPS and is
// gated by their unguessable download token -- the same trust model every
// other password reveal in this app already relies on.
export async function sendHostingActivatedEmail({ to, productTitle, link }) {
  const subject = `Your ${productTitle} hosting is active`;
  const text = [
    `Hi,`,
    ``,
    `Good news -- hosting is now active for your "${productTitle}" site. You now have a`,
    `point-and-click admin, automatic backups, and free template updates.`,
    ``,
    `Get your live admin details (and re-download your site if you need to) here:`,
    link,
    ``,
    `— Wyntek Technologies`,
  ].join("\n");
  const html = `
    <div style="font-family: sans-serif; font-size: 15px; color: #111;">
      <p>Hi,</p>
      <p>Good news — hosting is now active for your <strong>${productTitle}</strong> site. You now
      have a point-and-click admin, automatic backups, and free template updates.</p>
      <p>Get your live admin details (and re-download your site if you need to) here:</p>
      <p><a href="${link}" style="color:#2563eb;">${link}</a></p>
      <p>— Wyntek Technologies</p>
    </div>
  `;
  return sendMail({ to, subject, text, html });
}
