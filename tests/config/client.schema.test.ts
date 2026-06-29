import { ClientConfigSchema, parseClientConfig } from "../../config/client.schema";

describe("ClientConfigSchema", () => {
  const valid = {
    clientId: "acme-corp",
    bedrockRegion: "us-east-1",
    approverEmail: "pm@acme.com",
    teamsWebhookSecretArn: "",
    sesInboundDomain: "",
    jiraWebhookSecret: "",
    gitlabWebhookToken: "",
  };

  it("accepts a valid config", () => {
    expect(() => parseClientConfig(valid)).not.toThrow();
  });

  it("rejects missing clientId", () => {
    const { clientId, ...rest } = valid;
    expect(() => parseClientConfig(rest)).toThrow();
  });

  it("rejects invalid email", () => {
    expect(() => parseClientConfig({ ...valid, approverEmail: "not-an-email" })).toThrow();
  });

  it("rejects empty clientId", () => {
    expect(() => parseClientConfig({ ...valid, clientId: "" })).toThrow();
  });

  it("allows empty optional fields", () => {
    const result = parseClientConfig(valid);
    expect(result.teamsWebhookSecretArn).toBe("");
  });
});
