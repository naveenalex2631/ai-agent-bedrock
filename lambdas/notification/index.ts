import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { getSecret } from "../../agents/shared/secrets";

const ses = new SESv2Client({});

interface GateNotificationInput {
  taskToken: string;
  gateId: string;
  stateName: string;
  packet?: unknown;
}

export async function handler(input: GateNotificationInput): Promise<void> {
  const { taskToken, gateId, stateName } = input;
  const approverEmail = process.env["APPROVER_EMAIL"]!;
  const apiBase = process.env["API_BASE_URL"] ?? "";
  const encodedToken = encodeURIComponent(taskToken);

  const approveUrl = `${apiBase}/runs/${encodedToken}/approve?taskToken=${encodedToken}`;
  const rejectUrl = `${apiBase}/runs/${encodedToken}/reject?taskToken=${encodedToken}`;

  const emailBody = [
    "Pipeline Human Gate — Action Required",
    "",
    `Gate: ${gateId}`,
    `State: ${stateName}`,
    "",
    `Click to approve: ${approveUrl}`,
    `Click to reject: ${rejectUrl}`,
    "",
    "This link expires in 72 hours.",
  ].join("\n");

  await ses.send(new SendEmailCommand({
    FromEmailAddress: `no-reply@${process.env["SES_DOMAIN"] ?? "accelerator.example.com"}`,
    Destination: { ToAddresses: [approverEmail] },
    Content: {
      Simple: {
        Subject: { Data: `[ACTION REQUIRED] Gate: ${gateId}` },
        Body: { Text: { Data: emailBody } },
      },
    },
  }));

  const teamsSecretArn = process.env["TEAMS_WEBHOOK_SECRET_ARN"];
  if (teamsSecretArn) {
    try {
      const webhookUrl = await getSecret(teamsSecretArn);
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `**Gate approval needed:** ${gateId} (${stateName})\n[Approve](${approveUrl}) | [Reject](${rejectUrl})`,
        }),
      });
    } catch {
      // Teams notification is best-effort
    }
  }
}
