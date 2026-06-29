import { validateGitlabToken, validateJiraSignature } from "../../lambdas/event-router/index";

describe("event-router webhook validation", () => {
  it("validateGitlabToken returns true when tokens match", () => {
    expect(validateGitlabToken("secret-token", "secret-token")).toBe(true);
  });

  it("validateGitlabToken returns false when tokens differ", () => {
    expect(validateGitlabToken("secret-token", "wrong-token")).toBe(false);
  });
});
