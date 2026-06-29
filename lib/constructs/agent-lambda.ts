import * as path from "path";
import { Duration } from "aws-cdk-lib";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { Runtime, Architecture } from "aws-cdk-lib/aws-lambda";
import { PolicyStatement, Effect } from "aws-cdk-lib/aws-iam";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { Key } from "aws-cdk-lib/aws-kms";
import { Construct } from "constructs";

export interface AgentLambdaProps {
  agentId: string;
  bedrockRegion: string;
  encryptionKey: Key;
  timeoutSeconds?: number;
  environment?: Record<string, string>;
}

export class AgentLambda extends Construct {
  readonly fn: NodejsFunction;

  constructor(scope: Construct, id: string, props: AgentLambdaProps) {
    super(scope, id);

    const logGroup = new LogGroup(this, "Logs", {
      logGroupName: `/accelerator/agents/${props.agentId}`,
      retention: RetentionDays.THREE_MONTHS,
      encryptionKey: props.encryptionKey,
    });

    this.fn = new NodejsFunction(this, "Fn", {
      entry: path.join(__dirname, `../../agents/${props.agentId}/handler.ts`),
      handler: "handler",
      runtime: Runtime.NODEJS_20_X,
      architecture: Architecture.ARM_64,
      timeout: Duration.seconds(props.timeoutSeconds ?? 300),
      memorySize: 512,
      logGroup,
      environment: {
        BEDROCK_REGION: props.bedrockRegion,
        ...props.environment,
      },
      bundling: {
        minify: true,
        sourceMap: false,
        externalModules: [
          "@anthropic-ai/sdk",
          "@anthropic-ai/bedrock-sdk",
        ],
      },
    });

    // Grant Bedrock invocation via IAM role (no API key needed)
    this.fn.addToRolePolicy(new PolicyStatement({
      effect: Effect.ALLOW,
      actions: ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      resources: [`arn:aws:bedrock:${props.bedrockRegion}::foundation-model/anthropic.*`],
    }));
  }
}
