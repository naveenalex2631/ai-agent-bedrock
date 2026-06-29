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
      content: `You are the QA Test Agent. Generate a test plan and automated test suite for this code.

Code:
${priorContent}

Respond with a JSON object containing: testPlan (string), testSuite (string), coverage (number), failedTests (string[]).`,
    }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type from Bedrock");

  return {
    stateId: 5,
    stateName: "PARALLEL_QA",
    artifact: { type: "qa-report", content: content.text, path: null },
    evidence: [],
    owner: "05a-test",
    guardrails: ["Cover all acceptance criteria", "Flag any failing tests"],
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
      content: JSON.stringify({ testPlan: "Mock test plan", testSuite: "Mock test suite", coverage: 80, failedTests: [] }),
      path: null,
    },
    evidence: [],
    owner: "05a-test",
    guardrails: [],
    autonomyLevel: "draft",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: "PARALLEL_RELEASE",
  };
}
