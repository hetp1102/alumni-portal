import { env } from "@/lib/env";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function layout(title: string, bodyHtml: string, cta?: { label: string; href: string }) {
  const button = cta
    ? `<p style="margin:24px 0"><a href="${esc(cta.href)}" style="background:#4338ca;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">${esc(cta.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="font-family:system-ui,Segoe UI,sans-serif;color:#0f172a;max-width:520px;margin:0 auto;padding:24px">
<h1 style="font-size:20px">${esc(title)}</h1>${bodyHtml}${button}
<p style="color:#475569;font-size:12px;margin-top:32px">Alumni Mentorship &amp; Referral Portal</p></body></html>`;
}

export function otpEmail(code: string) {
  return {
    subject: `Your sign-in code: ${code}`,
    text: `Your sign-in code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`,
    html: layout(
      "Your sign-in code",
      `<p style="font-size:32px;letter-spacing:6px;font-weight:700;margin:16px 0">${esc(code)}</p><p>It expires in 10 minutes and works once. If you did not request it, you can ignore this email.</p>`,
    ),
  };
}

export function notificationEmail(title: string, body: string, href?: string) {
  const link = href ? `${env().APP_URL}${href}` : undefined;
  return {
    subject: title,
    text: `${title}\n\n${body}${link ? `\n\n${link}` : ""}`,
    html: layout(title, `<p>${esc(body)}</p>`, link ? { label: "Open in portal", href: link } : undefined),
  };
}
