import { handler } from "../../lambdas/gate-callback/index";
import type { APIGatewayProxyEvent } from "aws-lambda";

describe("gate-callback handler", () => {
  it("rejects missing taskToken", async () => {
    const event = {
      pathParameters: { runId: "test-123", action: "approve" },
      body: JSON.stringify({}),
    } as unknown as APIGatewayProxyEvent;
    const result = await handler(event);
    expect(result.statusCode).toBe(400);
  });

  it("rejects unknown action", async () => {
    const event = {
      pathParameters: { runId: "test-123", action: "maybe" },
      body: JSON.stringify({ taskToken: "token-abc" }),
    } as unknown as APIGatewayProxyEvent;
    const result = await handler(event);
    expect(result.statusCode).toBe(400);
  });
});
