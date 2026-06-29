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
      content: `You are the Architecture Agent. Design a complete system architecture based on this specification:

${input.packet.artifact.content ?? ""}

Produce a system-design artifact containing: components, data flows, API contracts, and ADRs. Format as JSON.`,
    }],
  });

  const content = response.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type");

  const packet: HandoffPacket = {
    stateId: 3,
    stateName: "ARCHITECTURE",
    artifact: { type: "system-design", content: content.text, path: null },
    evidence: [],
    owner: "03-architecture",
    guardrails: ["Never design components that violate stated constraints"],
    autonomyLevel: "act-with-approval",
    humanGateRequired: true,
    gateId: "gate-02-architecture-approval",
    timestamp: new Date().toISOString(),
    nextStateId: "DEV_CODE",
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
    stateId: 3,
    stateName: "ARCHITECTURE",
    artifact: { type: "system-design", content: '{"components":[],"adrs":[]}', path: null },
    evidence: [],
    owner: "03-architecture",
    guardrails: [],
    autonomyLevel: "act-with-approval",
    humanGateRequired: true,
    gateId: "gate-02-architecture-approval",
    timestamp: new Date().toISOString(),
    nextStateId: "DEV_CODE",
  };
}

main().catch((err) => { console.error(err); process.exit(1); });
