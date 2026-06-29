import { z } from "zod";

const FLOW_STATE_VALUES = [
  "BUSINESS_CONTEXT", "SPEC", "ARCHITECTURE", "DEV_CODE",
  "PARALLEL_QA", "PARALLEL_RELEASE", "PARALLEL_OPS",
] as const;

export type AutonomyLevel =
  | "recommend" | "draft" | "act-with-approval" | "act-within-policy";

export interface Artifact {
  type: string;
  content: string | null;
  path: string | null;
}

export interface HandoffPacket {
  stateId: number;
  stateName: string;
  artifact: Artifact;
  evidence: string[];
  owner: string;
  guardrails: string[];
  autonomyLevel: AutonomyLevel;
  humanGateRequired: boolean;
  gateId: string | null;
  timestamp: string;
  nextStateId: string | null;
}

const ArtifactSchema = z.object({
  type: z.string().min(1),
  content: z.string().nullable(),
  path: z.string().nullable(),
});

export const HandoffPacketSchema = z.object({
  stateId: z.number().int().positive(),
  stateName: z.enum(FLOW_STATE_VALUES),
  artifact: ArtifactSchema,
  evidence: z.array(z.string()),
  owner: z.string().min(1),
  guardrails: z.array(z.string()),
  autonomyLevel: z.enum(["recommend", "draft", "act-with-approval", "act-within-policy"]),
  humanGateRequired: z.boolean(),
  gateId: z.string().nullable(),
  timestamp: z.string().datetime(),
  nextStateId: z.string().nullable(),
}).refine(
  (p) => !p.humanGateRequired || p.gateId !== null,
  { message: "gateId must be set when humanGateRequired is true", path: ["gateId"] },
);

export function parseHandoffPacket(raw: unknown): HandoffPacket {
  return HandoffPacketSchema.parse(raw) as HandoffPacket;
}
