import { SFNClient, SendTaskSuccessCommand, SendTaskFailureCommand } from "@aws-sdk/client-sfn";
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";

const sfn = new SFNClient({});

const ALLOWED_ACTIONS = new Set(["approve", "reject"]);

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const action = event.pathParameters?.["action"];
  if (!action || !ALLOWED_ACTIONS.has(action)) {
    return { statusCode: 400, body: JSON.stringify({ error: "action must be 'approve' or 'reject'" }) };
  }

  const body = safeParseBody(event.body);
  const taskToken = (body as Record<string, unknown>)["taskToken"];
  if (typeof taskToken !== "string" || !taskToken) {
    return { statusCode: 400, body: JSON.stringify({ error: "taskToken is required" }) };
  }

  if (action === "approve") {
    await sfn.send(new SendTaskSuccessCommand({
      taskToken,
      output: JSON.stringify({ approved: true, approvedAt: new Date().toISOString() }),
    }));
  } else {
    await sfn.send(new SendTaskFailureCommand({
      taskToken,
      error: "GateRejected",
      cause: "Approver rejected the gate",
    }));
  }

  return { statusCode: 200, body: JSON.stringify({ action, recorded: true }) };
}

function safeParseBody(raw: string | null): unknown {
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}
