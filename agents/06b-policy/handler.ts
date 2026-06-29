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
      content: `You are the Policy Agent. Check this release against org policies and compliance requirements.

Release Artifact:
${priorContent}

Respond with a JSON object containing: compliant (boolean), violations (string[]), warnings (string[]), frameworks (string[]), approvalRequired (boolean).`,
    }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type from Bedrock");

  return {
    stateId: 6,
    stateName: "PARALLEL_RELEASE",
    artifact: { type: "release-artifact", content: content.text, path: null },
    evidence: [],
    owner: "06b-policy",
    guardrails: ["Never approve non-compliant releases", "Flag all policy violations"],
    autonomyLevel: "draft",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: "PARALLEL_OPS",
  };
}

function mockPacket(): HandoffPacket {
  return {
    stateId: 6,
    stateName: "PARALLEL_RELEASE",
    artifact: {
      type: "release-artifact",
      content: JSON.stringify({ compliant: true, violations: [], warnings: [], frameworks: ["SOC2", "GDPR"], approvalRequired: false }),
      path: null,
    },
    evidence: [],
    owner: "06b-policy",
    guardrails: [],
    autonomyLevel: "draft",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: "PARALLEL_OPS",
  };
}
