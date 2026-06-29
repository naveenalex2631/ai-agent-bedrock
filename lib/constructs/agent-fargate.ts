import { FargateTaskDefinition, ContainerImage, LogDrivers, CpuArchitecture, OperatingSystemFamily } from "aws-cdk-lib/aws-ecs";
import { PolicyStatement, Effect } from "aws-cdk-lib/aws-iam";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { Key } from "aws-cdk-lib/aws-kms";
import { Repository } from "aws-cdk-lib/aws-ecr";
import { Construct } from "constructs";

export interface AgentFargateProps {
  agentId: string;
  bedrockRegion: string;
  encryptionKey: Key;
  ecrRepository: Repository;
  imageTag: string;
  cpu?: number;
  memoryLimitMiB?: number;
}

export class AgentFargate extends Construct {
  readonly taskDefinition: FargateTaskDefinition;

  constructor(scope: Construct, id: string, props: AgentFargateProps) {
    super(scope, id);

    const logGroup = new LogGroup(this, "Logs", {
      logGroupName: `/accelerator/agents/${props.agentId}`,
      retention: RetentionDays.THREE_MONTHS,
      encryptionKey: props.encryptionKey,
    });

    this.taskDefinition = new FargateTaskDefinition(this, "TaskDef", {
      cpu: props.cpu ?? 1024,
      memoryLimitMiB: props.memoryLimitMiB ?? 2048,
      runtimePlatform: {
        cpuArchitecture: CpuArchitecture.ARM64,
        operatingSystemFamily: OperatingSystemFamily.LINUX,
      },
    });

    this.taskDefinition.addContainer("Agent", {
      image: ContainerImage.fromEcrRepository(props.ecrRepository, props.imageTag),
      environment: {
        AGENT_ID: props.agentId,
        BEDROCK_REGION: props.bedrockRegion,
      },
      logging: LogDrivers.awsLogs({ streamPrefix: props.agentId, logGroup }),
    });

    this.taskDefinition.taskRole.addToPrincipalPolicy(new PolicyStatement({
      effect: Effect.ALLOW,
      actions: ["bedrock:InvokeModel", "bedrock:InvokeModelWithResponseStream"],
      resources: [`arn:aws:bedrock:${props.bedrockRegion}::foundation-model/anthropic.*`],
    }));
  }
}
