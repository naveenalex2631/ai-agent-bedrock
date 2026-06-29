import { Stack, StackProps } from "aws-cdk-lib";
import { StateMachine, DefinitionBody } from "aws-cdk-lib/aws-stepfunctions";
import { Role, ServicePrincipal, PolicyStatement, Effect } from "aws-cdk-lib/aws-iam";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { FargateTaskDefinition, Cluster } from "aws-cdk-lib/aws-ecs";
import { Key } from "aws-cdk-lib/aws-kms";
import { Construct } from "constructs";
import * as fs from "fs";
import * as path from "path";
import type { ClientConfig } from "../../config/client.schema";

export interface PipelineStackProps extends StackProps {
  config: ClientConfig;
  encryptionKey: Key;
  agentFunctions: Map<string, NodejsFunction>;
  agentTaskDefs: Map<string, FargateTaskDefinition>;
  notificationFunction: NodejsFunction;
  cluster: Cluster;
  scheduleCron?: string;
}

export class PipelineStack extends Stack {
  readonly stateMachine: StateMachine;

  constructor(scope: Construct, id: string, props: PipelineStackProps) {
    super(scope, id, props);

    const { config, agentFunctions, agentTaskDefs, notificationFunction, cluster } = props;

    const sfRole = new Role(this, "SfRole", {
      assumedBy: new ServicePrincipal("states.amazonaws.com"),
    });

    for (const fn of agentFunctions.values()) {
      fn.grantInvoke(sfRole);
    }
    notificationFunction.grantInvoke(sfRole);

    for (const taskDef of agentTaskDefs.values()) {
      sfRole.addToPrincipalPolicy(new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["ecs:RunTask", "ecs:StopTask", "ecs:DescribeTasks"],
        resources: [taskDef.taskDefinitionArn],
      }));
      taskDef.taskRole.grantPassRole(sfRole);
      taskDef.obtainExecutionRole().grantPassRole(sfRole);
    }

    sfRole.addToPrincipalPolicy(new PolicyStatement({
      effect: Effect.ALLOW,
      actions: ["events:PutTargets", "events:PutRule", "events:DescribeRule"],
      resources: [`arn:aws:events:${this.region}:${this.account}:rule/*`],
    }));

    const fn = (id: string) => agentFunctions.get(id)?.functionArn ?? "";

    const aslTemplate = fs.readFileSync(
      path.join(__dirname, "../../step-functions/delivery-pipeline.asl.json"),
      "utf-8"
    );

    const aslJson = aslTemplate
      .replace("${BusinessContextFunctionArn}", fn("01-business-context"))
      .replace("${SpecFunctionArn}", fn("02-spec"))
      .replace(/\$\{NotificationFunctionArn\}/g, notificationFunction.functionArn)
      .replace("${ArchitectureTaskDefArn}", agentTaskDefs.get("03-architecture")?.taskDefinitionArn ?? "")
      .replace("${DevCodeTaskDefArn}", agentTaskDefs.get("04-dev-code")?.taskDefinitionArn ?? "")
      .replace("${TestFunctionArn}", fn("05a-test"))
      .replace("${SecurityFunctionArn}", fn("05b-security"))
      .replace("${ReviewFunctionArn}", fn("05c-review"))
      .replace("${ReleaseFunctionArn}", fn("06a-release"))
      .replace("${PolicyFunctionArn}", fn("06b-policy"))
      .replace("${ObservabilityFunctionArn}", fn("07a-observability"))
      .replace(/\$\{ClusterArn\}/g, cluster.clusterArn)
      .replace(/\$\{BedrockRegion\}/g, config.bedrockRegion);

    this.stateMachine = new StateMachine(this, "Pipeline", {
      stateMachineName: `${config.clientId}-delivery-pipeline`,
      definitionBody: DefinitionBody.fromString(aslJson),
      role: sfRole,
    });
  }
}
