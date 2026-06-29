import { handler } from "../../lambdas/trigger/index";
import type { APIGatewayProxyEvent } from "aws-lambda";

describe("trigger handler POST /runs", () => {
  it("rejects requests with missing projectName", async () => {
    const event = { body: JSON.stringify({ intentBrief: "build something" }) } as unknown as APIGatewayProxyEvent;
    const result = await handler(event);
    expect(result.statusCode).toBe(400);
  });

  it("rejects requests with missing intentBrief", async () => {
    const event = { body: JSON.stringify({ projectName: "my-proj" }) } as unknown as APIGatewayProxyEvent;
    const result = await handler(event);
    expect(result.statusCode).toBe(400);
  });
});
