import { buildBedrockClient, CLAUDE_OPUS } from "../shared/bedrock-client";
import type { HandoffPacket } from "../../control-plane/handoff-packet.schema";
import * as fs from "fs";

async function main(): Promise<void> {
  const rawInput = process.env["SF_INPUT"];
  if (!rawInput) throw new Error("SF_INPUT environment variable not set");

  const input = JSON.parse(rawInput) as { packet: HandoffPacket };

  if (process.env["MOCK_BEDROCK"] === "true") {
    writeOutput(mockPacket());
    return;
  }

  const bedrock = buildBedrockClient(process.env["BEDROCK_REGION"] ?? "us-east-1");

  const response = await bedrock.messages.create({
    model: CLAUDE_OPUS,
    max_tokens: 8192,
    messages: [{
      role: "user",
      content: `You are the Dev Code Agent. Write production code based on this architecture design:

${input.packet.artifact.content ?? ""}

Generate the implementation code. Return a JSON object with: files (array of {path, content}), commitMessage (string), sha (placeholder string).`,
    }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type");

  const packet: HandoffPacket = {
    stateId: 4,
    stateName: "DEV_CODE",
    artifact: { type: "commit-sha", content: content.text, path: null },
    evidence: [],
    owner: "04-dev-code",
    guardrails: [
      "Never include credentials or secrets in code",
      "Always write tests alongside implementation code",
    ],
    autonomyLevel: "act-within-policy",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: "PARALLEL_QA",
  };

  writeOutput(packet);
}

function writeOutput(packet: HandoffPacket): void {
  const outputPath = process.env["SF_OUTPUT_PATH"];
  if (outputPath) {
    fs.writeFileSync(outputPath, JSON.stringify(packet));
  }
  process.stdout.write(JSON.stringify(packet) + "\n");
}

function mockPacket(): HandoffPacket {
  return {
    stateId: 4,
    stateName: "DEV_CODE",
    artifact: { type: "commit-sha", content: '{"files":[],"commitMessage":"mock commit","sha":"abc1234"}', path: null },
    evidence: [],
    owner: "04-dev-code",
    guardrails: [],
    autonomyLevel: "act-within-policy",
    humanGateRequired: false,
    gateId: null,
    timestamp: new Date().toISOString(),
    nextStateId: "PARALLEL_QA",
  };
}

main().catch((err) => { console.error(err); process.exit(1); });
