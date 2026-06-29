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
      content: `You are the Security Agent. Perform a security vulnerability scan on this code. Report CVEs, secrets exposure, and OWASP issues.

Code:
${priorContent}

Respond with a JSON object containing: cves (string[]), secretsExposed (string[]), owaspIssues (string[]), riskLevel ("low" | "medium" | "high" | "critical"), recommendations (string[]).`,
    }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type from Bedrock");

  return {
    stateId: 5,
    stateName: "PARALLEL_QA",
    artifact: { type: "qa-report", content: content.text, path: null },
    evidence: [],
    owner: "05b-security",
    guardrails: ["Report all CVEs found", "Never suppress security findings"],
    autonomyLevel: "draft",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: "PARALLEL_RELEASE",
  };
}

function mockPacket(): HandoffPacket {
  return {
    stateId: 5,
    stateName: "PARALLEL_QA",
    artifact: {
      type: "qa-report",
      content: JSON.stringify({ cves: [], secretsExposed: [], owaspIssues: [], riskLevel: "low", recommendations: [] }),
      path: null,
    },
    evidence: [],
    owner: "05b-security",
    guardrails: [],
    autonomyLevel: "draft",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: "PARALLEL_RELEASE",
  };
}
