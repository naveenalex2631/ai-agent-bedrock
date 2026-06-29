import * as path from "path";
import { Stack, StackProps } from "aws-cdk-lib";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { Runtime, Architecture } from "aws-cdk-lib/aws-lambda";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { Key } from "aws-cdk-lib/aws-kms";
import { Construct } from "constructs";
import type { ClientConfig } from "../../config/client.schema";

export interface NotificationStackProps extends StackProps {
  config: ClientConfig;
  encryptionKey: Key;
}

export class NotificationStack extends Stack {
  readonly notificationFunction: NodejsFunction;

  constructor(scope: Construct, id: string, props: NotificationStackProps) {
    super(scope, id, props);

    this.notificationFunction = new NodejsFunction(this, "NotificationFn", {
      entry: path.join(__dirname, "../../lambdas/notification/index.ts"),
      handler: "handler",
      runtime: Runtime.NODEJS_20_X,
      architecture: Architecture.ARM_64,
      environment: {
        APPROVER_EMAIL: props.config.approverEmail,
        TEAMS_WEBHOOK_SECRET_ARN: props.config.teamsWebhookSecretArn,
        SES_DOMAIN: props.config.sesInboundDomain,
      },
      bundling: {
        minify: true,
        externalModules: [],
      },
    });

    this.notificationFunction.addToRolePolicy(new PolicyStatement({
      actions: ["ses:SendEmail", "ses:SendRawEmail"],
      resources: ["*"],
    }));
  }
}
