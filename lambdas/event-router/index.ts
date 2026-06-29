import { EventBridgeClient, PutEventsCommand } from "@aws-sdk/client-eventbridge";
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { createHmac, timingSafeEqual } from "crypto";

const eb = new EventBridgeClient({});

export function validateGitlabToken(expected: string, received: string): boolean {
  return expected === received;
}

export function validateJiraSignature(secret: string, body: string, signature: string): boolean {
  const expected = createHmac("sha256", secret).update(body).digest("hex");
  try {
    return timingSafeEqual(
      Buffer.from(expected, "hex"),
      Buffer.from(signature.replace("sha256=", ""), "hex")
    );
  } catch {
    return false;
  }
}

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const headers = event.headers ?? {};
  const source = detectSource(headers);

  if (source === "gitlab") {
    const token = headers["x-gitlab-token"] ?? "";
    const expected = process.env["GITLAB_WEBHOOK_TOKEN"] ?? "";
    if (!validateGitlabToken(expected, token)) {
      return { statusCode: 401, body: JSON.stringify({ error: "Invalid GitLab token" }) };
    }
  } else if (source === "jira") {
    const sig = headers["x-hub-signature-256"] ?? "";
    const secret = process.env["JIRA_WEBHOOK_SECRET"] ?? "";
    if (!validateJiraSignature(secret, event.body ?? "", sig)) {
      return { statusCode: 401, body: JSON.stringify({ error: "Invalid Jira signature" }) };
    }
  } else {
    return { statusCode: 400, body: JSON.stringify({ error: "Unknown event source" }) };
  }

  const payload = safeParseBody(event.body);

  await eb.send(new PutEventsCommand({
    Entries: [{
      Source: `accelerator.${source}`,
      DetailType: "WebhookEvent",
      Detail: JSON.stringify({ source, payload }),
      EventBusName: process.env["EVENT_BUS_NAME"] ?? "default",
    }],
  }));

  return { statusCode: 200, body: JSON.stringify({ received: true, source }) };
}

function detectSource(headers: Record<string, string | undefined>): string {
  if (headers["x-gitlab-token"] !== undefined) return "gitlab";
  if (headers["x-atlassian-token"] !== undefined || headers["x-hub-signature-256"] !== undefined) return "jira";
  return "unknown";
}

function safeParseBody(raw: string | null): unknown {
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}
