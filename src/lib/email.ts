import { Resend } from "resend";
import { env } from "@/lib/env";

export type Attachment = { filename: string; content: string; contentType: string };

export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: Attachment[];
}): Promise<void> {
  const e = env();
  if (!e.RESEND_API_KEY) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not configured");
    console.info(`\n[email:dev] to=${input.to}\nsubject=${input.subject}\n${input.text}\n`);
    return;
  }
  const resend = new Resend(e.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: e.EMAIL_FROM,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
    attachments: input.attachments?.map((a) => ({
      filename: a.filename,
      content: Buffer.from(a.content, "utf8"),
      contentType: a.contentType,
    })),
  });
  if (error) throw new Error(`Email delivery failed: ${error.message}`);
}

/** Best-effort wrapper for non-critical mail: logs and carries on. */
export async function sendEmailSafe(input: Parameters<typeof sendEmail>[0]): Promise<void> {
  try {
    await sendEmail(input);
  } catch (err) {
    console.error("[email] failed:", err);
  }
}
