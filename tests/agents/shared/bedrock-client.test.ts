jest.mock("@anthropic-ai/bedrock-sdk", () => {
  const mockMessages = {
    create: jest.fn(),
  };
  return class MockAnthropicBedrock {
    messages = mockMessages;
  };
});

import { buildBedrockClient, CLAUDE_SONNET, CLAUDE_OPUS } from "../../../agents/shared/bedrock-client";

describe("buildBedrockClient", () => {
  it("returns an AnthropicBedrock instance", () => {
    const client = buildBedrockClient("us-east-1");
    expect(client).toBeDefined();
    expect(typeof client.messages.create).toBe("function");
  });

  it("CLAUDE_SONNET is the Bedrock model ID for Sonnet 4.6", () => {
    expect(CLAUDE_SONNET).toContain("claude-sonnet");
  });

  it("CLAUDE_OPUS is the Bedrock model ID for Opus 4.7", () => {
    expect(CLAUDE_OPUS).toContain("claude-opus");
  });
});
