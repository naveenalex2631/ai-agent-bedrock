jest.mock("@anthropic-ai/bedrock-sdk", () => {
  const mockMessages = { create: jest.fn() };
  return class MockAnthropicBedrock {
    messages = mockMessages;
  };
});

import { handler as businessContextHandler } from "../../agents/01-business-context/handler";

describe("01-business-context handler", () => {
  it("exports a handler function", () => {
    expect(typeof businessContextHandler).toBe("function");
  });

  it("returns a HandoffPacket shape given a run input", async () => {
    process.env.MOCK_BEDROCK = "true";
    process.env.BEDROCK_REGION = "us-east-1";

    const input = {
      projectId: "test-proj",
      intentBrief: "Build a returns portal",
      constraints: ["GDPR"],
      sponsor: "Jane Smith",
    };

    const result = await businessContextHandler(input);

    expect(result).toMatchObject({
      stateId: 1,
      stateName: "BUSINESS_CONTEXT",
      artifact: { type: "business-context" },
      humanGateRequired: false,
    });

    delete process.env.MOCK_BEDROCK;
  });
});
