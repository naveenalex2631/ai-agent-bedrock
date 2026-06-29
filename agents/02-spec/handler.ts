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
      content: `You are the Spec Agent. Convert this business context into user stories with acceptance criteria.

Business Context:
${priorContent}

Respond with a JSON array of user stories, each containing: id (string), title (string), description (string), acceptanceCriteria (string[]).`,
    }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type from Bedrock");

  return {
    stateId: 2,
    stateName: "SPEC",
    artifact: { type: "user-stories", content: content.text, path: null },
    evidence: [],
    owner: "02-spec",
    guardrails: ["Only derive stories from stated goals", "Do not invent requirements"],
    autonomyLevel: "draft",
    humanGateRequired: true,
    gateId: "gate-01-spec-approval",
    timestamp: new Date().toISOString(),
    nextStateId: "ARCHITECTURE",
  };
}

function mockPacket(): HandoffPacket {
  return {
    stateId: 2,
    stateName: "SPEC",
    artifact: {
      type: "user-stories",
      content: JSON.stringify([{ id: "US-001", title: "Mock story", description: "Mock description", acceptanceCriteria: ["Mock criterion"] }]),
      path: null,
    },
    evidence: [],
    owner: "02-spec",
    guardrails: [],
    autonomyLevel: "draft",
    humanGateRequired: true,
    gateId: "gate-01-spec-approval",
    timestamp: new Date().toISOString(),
    nextStateId: "ARCHITECTURE",
  };
}
