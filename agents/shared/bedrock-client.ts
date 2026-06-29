import AnthropicBedrock from "@anthropic-ai/bedrock-sdk";

export const CLAUDE_SONNET = "anthropic.claude-sonnet-4-6-20251001-v1:0";
export const CLAUDE_OPUS = "anthropic.claude-opus-4-7-20251001-v1:0";

export function buildBedrockClient(region: string): AnthropicBedrock {
  return new AnthropicBedrock({ awsRegion: region });
}
