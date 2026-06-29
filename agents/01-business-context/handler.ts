import { buildBedrockClient, CLAUDE_SONNET } from "../shared/bedrock-client";
import type { HandoffPacket } from "../../control-plane/handoff-packet.schema";

interface RunInput {
  projectId: string;
  intentBrief: string;
  constraints: string[];
  sponsor: string;
}

export async function handler(input: RunInput): Promise<HandoffPacket> {
  if (process.env.MOCK_BEDROCK === "true") {
    return mockPacket(input.projectId);
  }

  const bedrock = buildBedrockClient(process.env.BEDROCK_REGION ?? "us-east-1");

  const response = await bedrock.messages.create({
    model: CLAUDE_SONNET,
    max_tokens: 4096,
    messages: [{
      role: "user",
      content: `You are the Business Context Agent. Extract and structure the following delivery request into a business-context artifact.

Project: ${input.projectId}
Intent: ${input.intentBrief}
Constraints: ${input.constraints.join(", ")}
Sponsor: ${input.sponsor}

Respond with a JSON object containing: goals (array of strings), constraints (string[]), successMetrics (string[]), nfrs (string[]), glossary (object).`,
    }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type from Bedrock");

  return {
    stateId: 1,
    stateName: "BUSINESS_CONTEXT",
    artifact: { type: "business-context", content: content.text, path: null },
    evidence: [],
    owner: "01-business-context",
    guardrails: ["Never invent goals not present in the raw input", "Never include PII"],
    autonomyLevel: "draft",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: "SPEC",
  };
}

function mockPacket(projectId: string): HandoffPacket {
  return {
    stateId: 1,
    stateName: "BUSINESS_CONTEXT",
    artifact: {
      type: "business-context",
      content: JSON.stringify({ goals: [`Build ${projectId}`], constraints: [], successMetrics: [], nfrs: [], glossary: {} }),
      path: null,
    },
    evidence: [],
    owner: "01-business-context",
    guardrails: [],
    autonomyLevel: "draft",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: "SPEC",
  };
}
