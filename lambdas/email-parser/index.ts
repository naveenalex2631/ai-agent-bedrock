import type { SESEvent } from "aws-lambda";

const SUBJECT_REGEX = /^RUN\s*\|\s*(.+?)\s*\|\s*(.+)$/i;

interface ParsedRun {
  projectName: string;
  intentBrief: string;
  senderEmail: string;
}

export function parseEmailSubject(subject: string, from: string): ParsedRun | null {
  const match = SUBJECT_REGEX.exec(subject);
  if (!match || !match[1] || !match[2]) return null;
  return { projectName: match[1].trim(), intentBrief: match[2].trim(), senderEmail: from };
}

export async function handler(event: SESEvent): Promise<void> {
  for (const record of event.Records) {
    const mail = record.ses.mail;
    const subject = mail.commonHeaders.subject ?? "";
    const from = mail.commonHeaders.from?.[0] ?? "";

    const parsed = parseEmailSubject(subject, from);
    if (!parsed) {
      console.warn("Email subject did not match RUN pattern:", subject);
      continue;
    }

    const apiBase = process.env["API_BASE_URL"]!;
    await fetch(`${apiBase}/runs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectName: parsed.projectName,
        intentBrief: parsed.intentBrief,
        sponsor: parsed.senderEmail,
      }),
    });
  }
}
