import { SFNClient, StartExecutionCommand } from "@aws-sdk/client-sfn";
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import { randomUUID } from "crypto";
import { z } from "zod";

const sfn = new SFNClient({});

const RunInputSchema = z.object({
  projectName: z.string().min(1),
  intentBrief: z.string().min(1),
  constraints: z.array(z.string()).default([]),
  sponsor: z.string().default(""),
});

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const body = safeParseBody(event.body);
  const parsed = RunInputSchema.safeParse(body);

  if (!parsed.success) {
    return { statusCode: 400, body: JSON.stringify({ error: parsed.error.message }) };
  }

  const runId = randomUUID();
  const projectId = parsed.data.projectName.toLowerCase().replace(/\s+/g, "-");

  const input = {
    runId,
    projectId,
    intentBrief: parsed.data.intentBrief,
    constraints: parsed.data.constraints,
    sponsor: parsed.data.sponsor,
  };

  await sfn.send(new StartExecutionCommand({
    stateMachineArn: process.env["STATE_MACHINE_ARN"]!,
    name: `${projectId}-${runId}`,
    input: JSON.stringify(input),
  }));

  return {
    statusCode: 202,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ runId, projectId, status: "started" }),
  };
}

function safeParseBody(raw: string | null): unknown {
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}
