import * as path from "path";
import { Stack, StackProps } from "aws-cdk-lib";
import { RestApi, LambdaIntegration, Cors } from "aws-cdk-lib/aws-apigateway";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { Runtime, Architecture } from "aws-cdk-lib/aws-lambda";
import { EventBus, Rule } from "aws-cdk-lib/aws-events";
import { LambdaFunction as EventsLambdaTarget } from "aws-cdk-lib/aws-events-targets";
import { StateMachine } from "aws-cdk-lib/aws-stepfunctions";
import { Key } from "aws-cdk-lib/aws-kms";
import { Construct } from "constructs";
import type { ClientConfig } from "../../config/client.schema";

export interface ApiStackProps extends StackProps {
  config: ClientConfig;
  encryptionKey: Key;
  stateMachine: StateMachine;
}

export class ApiStack extends Stack {
  readonly api: RestApi;
  readonly eventBus: EventBus;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    const { config, stateMachine } = props;

    this.eventBus = new EventBus(this, "EventBus", {
      eventBusName: `${config.clientId}-events`,
    });

    const commonEnv = {
      STATE_MACHINE_ARN: stateMachine.stateMachineArn,
      APPROVER_EMAIL: config.approverEmail,
      TEAMS_WEBHOOK_SECRET_ARN: config.teamsWebhookSecretArn,
      GITLAB_WEBHOOK_TOKEN: config.gitlabWebhookToken,
      JIRA_WEBHOOK_SECRET: config.jiraWebhookSecret,
      EVENT_BUS_NAME: this.eventBus.eventBusName,
    };

    const fnDefaults = {
      runtime: Runtime.NODEJS_20_X,
      architecture: Architecture.ARM_64,
      bundling: { minify: true, externalModules: [] as string[] },
    };

    const triggerFn = new NodejsFunction(this, "TriggerFn", {
      ...fnDefaults,
      entry: path.join(__dirname, "../../lambdas/trigger/index.ts"),
      environment: commonEnv,
    });
    stateMachine.grantStartExecution(triggerFn);

    const callbackFn = new NodejsFunction(this, "CallbackFn", {
      ...fnDefaults,
      entry: path.join(__dirname, "../../lambdas/gate-callback/index.ts"),
      environment: commonEnv,
    });
    stateMachine.grantTaskResponse(callbackFn);

    const eventRouterFn = new NodejsFunction(this, "EventRouterFn", {
      ...fnDefaults,
      entry: path.join(__dirname, "../../lambdas/event-router/index.ts"),
      environment: commonEnv,
    });
    this.eventBus.grantPutEventsTo(eventRouterFn);

    const emailParserFn = new NodejsFunction(this, "EmailParserFn", {
      ...fnDefaults,
      entry: path.join(__dirname, "../../lambdas/email-parser/index.ts"),
      environment: { ...commonEnv, API_BASE_URL: "" }, // filled after deploy
    });

    // API Gateway
    this.api = new RestApi(this, "Api", {
      restApiName: `${config.clientId}-accelerator-api`,
      defaultCorsPreflightOptions: {
        allowOrigins: Cors.ALL_ORIGINS,
        allowMethods: ["GET", "POST", "OPTIONS"],
      },
    });

    const runs = this.api.root.addResource("runs");
    runs.addMethod("POST", new LambdaIntegration(triggerFn));
    runs.addMethod("GET", new LambdaIntegration(triggerFn));

    const run = runs.addResource("{runId}");
    run.addMethod("GET", new LambdaIntegration(triggerFn));

    const action = run.addResource("{action}");
    action.addMethod("POST", new LambdaIntegration(callbackFn));

    const events = this.api.root.addResource("events");
    events.addMethod("POST", new LambdaIntegration(eventRouterFn));

    // EventBridge rule: fire trigger when Jira/GitLab webhook lands
    new Rule(this, "WebhookTriggerRule", {
      eventBus: this.eventBus,
      eventPattern: { source: ["accelerator.jira", "accelerator.gitlab"] },
      targets: [new EventsLambdaTarget(triggerFn)],
    });

    // Suppress unused variable warning — emailParserFn is wired separately
    void emailParserFn;
  }
}
