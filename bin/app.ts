import * as cdk from "aws-cdk-lib";
import { SecretsStack } from "../lib/stacks/secrets-stack";
import { AgentsStack } from "../lib/stacks/agents-stack";
import { NotificationStack } from "../lib/stacks/notification-stack";
import { PipelineStack } from "../lib/stacks/pipeline-stack";
import { ApiStack } from "../lib/stacks/api-stack";
import { FrontendStack } from "../lib/stacks/frontend-stack";
import { loadClientConfig } from "../config/client.schema";

const app = new cdk.App();

const config = loadClientConfig({
  clientId: app.node.tryGetContext("clientId") ?? "acme-corp",
  bedrockRegion: app.node.tryGetContext("bedrockRegion") ?? "us-east-1",
  approverEmail: app.node.tryGetContext("approverEmail") ?? "admin@example.com",
  teamsWebhookSecretArn: app.node.tryGetContext("teamsWebhookSecretArn") ?? "",
  sesInboundDomain: app.node.tryGetContext("sesInboundDomain") ?? "",
  jiraWebhookSecret: app.node.tryGetContext("jiraWebhookSecret") ?? "",
  gitlabWebhookToken: app.node.tryGetContext("gitlabWebhookToken") ?? "",
});

const env = {
  account: process.env["CDK_DEFAULT_ACCOUNT"],
  region: process.env["CDK_DEFAULT_REGION"],
};

const id = (name: string) => `${config.clientId}-${name}`;

const secretsStack = new SecretsStack(app, id("Secrets"), { env, config });

const agentsStack = new AgentsStack(app, id("Agents"), {
  env,
  config,
  encryptionKey: secretsStack.encryptionKey,
});

const notificationStack = new NotificationStack(app, id("Notification"), {
  env,
  config,
  encryptionKey: secretsStack.encryptionKey,
});

const pipelineStack = new PipelineStack(app, id("Pipeline"), {
  env,
  config,
  encryptionKey: secretsStack.encryptionKey,
  agentFunctions: agentsStack.agentFunctions,
  agentTaskDefs: agentsStack.agentTaskDefs,
  notificationFunction: notificationStack.notificationFunction,
  cluster: agentsStack.cluster,
});

const apiStack = new ApiStack(app, id("Api"), {
  env,
  config,
  encryptionKey: secretsStack.encryptionKey,
  stateMachine: pipelineStack.stateMachine,
});

new FrontendStack(app, id("Frontend"), {
  env,
  config,
  apiBaseUrl: apiStack.api.url,
});

app.synth();
