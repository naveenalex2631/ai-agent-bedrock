import { Stack, StackProps, RemovalPolicy } from "aws-cdk-lib";
import { Key } from "aws-cdk-lib/aws-kms";
import { Secret } from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";
import type { ClientConfig } from "../../config/client.schema";

export interface SecretsStackProps extends StackProps {
  config: ClientConfig;
}

export class SecretsStack extends Stack {
  readonly encryptionKey: Key;
  readonly githubTokenSecret: Secret;
  readonly gitlabTokenSecret: Secret;
  readonly jiraApiKeySecret: Secret;
  readonly teamsWebhookSecret: Secret;

  constructor(scope: Construct, id: string, props: SecretsStackProps) {
    super(scope, id, props);

    const { clientId } = props.config;

    this.encryptionKey = new Key(this, "EncryptionKey", {
      alias: `${clientId}/platform-key`,
      description: `${clientId} accelerator platform encryption key`,
      enableKeyRotation: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    this.githubTokenSecret = new Secret(this, "GithubToken", {
      secretName: `${clientId}/github-token`,
      description: "GitHub PAT for code commits",
      encryptionKey: this.encryptionKey,
    });

    this.gitlabTokenSecret = new Secret(this, "GitlabToken", {
      secretName: `${clientId}/gitlab-token`,
      description: "GitLab API token",
      encryptionKey: this.encryptionKey,
    });

    this.jiraApiKeySecret = new Secret(this, "JiraApiKey", {
      secretName: `${clientId}/jira-api-key`,
      description: "Jira API key for ticket updates",
      encryptionKey: this.encryptionKey,
    });

    this.teamsWebhookSecret = new Secret(this, "TeamsWebhook", {
      secretName: `${clientId}/teams-webhook-url`,
      description: "Microsoft Teams incoming webhook URL",
      encryptionKey: this.encryptionKey,
    });
  }
}
