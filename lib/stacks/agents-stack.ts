import { Stack, StackProps } from "aws-cdk-lib";
import { Cluster } from "aws-cdk-lib/aws-ecs";
import { Vpc } from "aws-cdk-lib/aws-ec2";
import { Repository } from "aws-cdk-lib/aws-ecr";
import { Key } from "aws-cdk-lib/aws-kms";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { FargateTaskDefinition } from "aws-cdk-lib/aws-ecs";
import { Construct } from "constructs";
import { AgentLambda } from "../constructs/agent-lambda";
import { AgentFargate } from "../constructs/agent-fargate";
import type { ClientConfig } from "../../config/client.schema";

export interface AgentsStackProps extends StackProps {
  config: ClientConfig;
  encryptionKey: Key;
}

const LAMBDA_AGENT_IDS = [
  "01-business-context", "02-spec",
  "05a-test", "05b-security", "05c-review",
  "06a-release", "06b-policy", "07a-observability",
] as const;

const FARGATE_AGENT_IDS = ["03-architecture", "04-dev-code"] as const;

export class AgentsStack extends Stack {
  readonly agentFunctions: Map<string, NodejsFunction>;
  readonly agentTaskDefs: Map<string, FargateTaskDefinition>;
  readonly cluster: Cluster;
  readonly ecrRepository: Repository;

  constructor(scope: Construct, id: string, props: AgentsStackProps) {
    super(scope, id, props);

    this.agentFunctions = new Map();
    this.agentTaskDefs = new Map();

    const vpc = new Vpc(this, "Vpc", { maxAzs: 2, natGateways: 1 });
    this.cluster = new Cluster(this, "Cluster", { vpc, clusterName: `${props.config.clientId}-agents` });

    this.ecrRepository = new Repository(this, "AgentImages", {
      repositoryName: `${props.config.clientId}/agents`,
      encryptionKey: props.encryptionKey,
    });

    for (const agentId of LAMBDA_AGENT_IDS) {
      const construct = new AgentLambda(this, `Agent-${agentId}`, {
        agentId,
        bedrockRegion: props.config.bedrockRegion,
        encryptionKey: props.encryptionKey,
      });
      this.agentFunctions.set(agentId, construct.fn);
    }

    for (const agentId of FARGATE_AGENT_IDS) {
      const construct = new AgentFargate(this, `Agent-${agentId}`, {
        agentId,
        bedrockRegion: props.config.bedrockRegion,
        encryptionKey: props.encryptionKey,
        ecrRepository: this.ecrRepository,
        imageTag: "latest",
      });
      this.agentTaskDefs.set(agentId, construct.taskDefinition);
    }
  }
}
