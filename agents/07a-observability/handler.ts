import { buildBedrockClient, CLAUDE_SONNET } from "../shared/bedrock-client";
import type { HandoffPacket } from "../../control-plane/handoff-packet.schema";

interface RunInput {
  packet: HandoffPacket;
}

export async function handler(input: RunInput): Promise<HandoffPacket> {
  if (process.env.MOCK_BEDROCK === "true") {
    return mockPacket();
  }

  const bedrock = buildBedrockClient(process.env.BEDROCK_REGION ?? "us-east-1");
  const priorContent = input.packet.artifact.content ?? "";

  const response = await bedrock.messages.create({
    model: CLAUDE_SONNET,
    max_tokens: 4096,
    messages: [{
      role: "user",
      content: `You are the Observability Agent. Configure observability for this deployment: metrics, alerts, and dashboards.

Deployment Artifact:
${priorContent}

Respond with a JSON object containing: metrics (string[]), alerts (string[]), dashboards (string[]), loggingConfig (object), tracingEnabled (boolean).`,
    }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type from Bedrock");

  return {
    stateId: 7,
    stateName: "PARALLEL_OPS",
    artifact: { type: "ops-report", content: content.text, path: null },
    evidence: [],
    owner: "07a-observability",
    guardrails: ["Include SLO metrics", "Alert thresholds must be defined for all critical paths"],
    autonomyLevel: "draft",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: null,
  };
}

function mockPacket(): HandoffPacket {
  return {
    stateId: 7,
    stateName: "PARALLEL_OPS",
    artifact: {
      type: "ops-report",
      content: JSON.stringify({ metrics: ["error_rate", "latency_p99"], alerts: ["High error rate"], dashboards: ["Service Health"], loggingConfig: {}, tracingEnabled: true }),
      path: null,
    },
    evidence: [],
    owner: "07a-observability",
    guardrails: [],
    autonomyLevel: "draft",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: null,
  };
}
