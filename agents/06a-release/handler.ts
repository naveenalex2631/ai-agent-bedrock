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
      content: `You are the Release Agent. Generate release notes, changelog, and release artifact metadata.

Artifact:
${priorContent}

Respond with a JSON object containing: version (string), releaseNotes (string), changelog (string[]), artifactMetadata (object).`,
    }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type from Bedrock");

  return {
    stateId: 6,
    stateName: "PARALLEL_RELEASE",
    artifact: { type: "release-artifact", content: content.text, path: null },
    evidence: [],
    owner: "06a-release",
    guardrails: ["Version must follow semver", "Include all breaking changes in notes"],
    autonomyLevel: "act-with-approval",
    humanGateRequired: true,
    gateId: "gate-03-release-approval",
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
      content: JSON.stringify({ version: "1.0.0", releaseNotes: "Initial release", changelog: ["Initial release"], artifactMetadata: {} }),
      path: null,
    },
    evidence: [],
    owner: "06a-release",
    guardrails: [],
    autonomyLevel: "act-with-approval",
    humanGateRequired: true,
    gateId: "gate-03-release-approval",
    timestamp: new Date().toISOString(),
    nextStateId: "PARALLEL_OPS",
  };
}
