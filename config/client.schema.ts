import { z } from "zod";

export const ClientConfigSchema = z.object({
  clientId: z.string().min(1).regex(/^[a-z0-9-]+$/, "clientId must be lowercase alphanumeric with hyphens"),
  bedrockRegion: z.string().min(1),
  approverEmail: z.string().email(),
  teamsWebhookSecretArn: z.string(),
  sesInboundDomain: z.string(),
  jiraWebhookSecret: z.string(),
  gitlabWebhookToken: z.string(),
});

export type ClientConfig = z.infer<typeof ClientConfigSchema>;

export function parseClientConfig(raw: unknown): ClientConfig {
  return ClientConfigSchema.parse(raw);
}

export function loadClientConfig(context: Record<string, unknown>): ClientConfig {
  return parseClientConfig(context);
}
