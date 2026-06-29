import { parseHandoffPacket } from "./handoff-packet.schema";
import type { AutonomyLevel } from "./handoff-packet.schema";

export enum FlowState {
  BUSINESS_CONTEXT = "BUSINESS_CONTEXT",
  SPEC = "SPEC",
  ARCHITECTURE = "ARCHITECTURE",
  DEV_CODE = "DEV_CODE",
  PARALLEL_QA = "PARALLEL_QA",
  PARALLEL_RELEASE = "PARALLEL_RELEASE",
  PARALLEL_OPS = "PARALLEL_OPS",
}

export interface FlowStateDefinition {
  id: number;
  name: string;
  agentIds: readonly string[];
  autonomyLevel: AutonomyLevel;
  humanGateId: string | null;
  handoffArtifactType: string;
  nextStateId: FlowState | null;
  runtime: "lambda" | "fargate";
}

export const FLOW_STATE_MAP: Readonly<Record<FlowState, FlowStateDefinition>> = {
  [FlowState.BUSINESS_CONTEXT]: { id: 1, name: "Business Context", agentIds: ["01-business-context"], autonomyLevel: "draft", humanGateId: null, handoffArtifactType: "business-context", nextStateId: FlowState.SPEC, runtime: "lambda" },
  [FlowState.SPEC]: { id: 2, name: "Specification", agentIds: ["02-spec"], autonomyLevel: "draft", humanGateId: "gate-01-spec-approval", handoffArtifactType: "user-stories", nextStateId: FlowState.ARCHITECTURE, runtime: "lambda" },
  [FlowState.ARCHITECTURE]: { id: 3, name: "Architecture", agentIds: ["03-architecture"], autonomyLevel: "act-with-approval", humanGateId: "gate-02-architecture-approval", handoffArtifactType: "system-design", nextStateId: FlowState.DEV_CODE, runtime: "fargate" },
  [FlowState.DEV_CODE]: { id: 4, name: "Dev / Code", agentIds: ["04-dev-code"], autonomyLevel: "act-within-policy", humanGateId: null, handoffArtifactType: "commit-sha", nextStateId: FlowState.PARALLEL_QA, runtime: "fargate" },
  [FlowState.PARALLEL_QA]: { id: 5, name: "Parallel QA", agentIds: ["05a-test", "05b-security", "05c-review"], autonomyLevel: "act-within-policy", humanGateId: null, handoffArtifactType: "qa-report", nextStateId: FlowState.PARALLEL_RELEASE, runtime: "lambda" },
  [FlowState.PARALLEL_RELEASE]: { id: 6, name: "Parallel Release", agentIds: ["06a-release", "06b-policy"], autonomyLevel: "act-with-approval", humanGateId: "gate-03-release-approval", handoffArtifactType: "release-artifact", nextStateId: FlowState.PARALLEL_OPS, runtime: "lambda" },
  [FlowState.PARALLEL_OPS]: { id: 7, name: "Parallel Ops", agentIds: ["07a-observability", "07b-learning"], autonomyLevel: "act-within-policy", humanGateId: null, handoffArtifactType: "ops-report", nextStateId: null, runtime: "lambda" },
} as const;

export class GateBlockedError extends Error {
  readonly gateId: string;
  readonly stateId: number;
  readonly stateName: FlowState;
  constructor(gateId: string, stateId: number, stateName: FlowState, reason: string) {
    super(`Gate "${gateId}" blocked transition out of ${stateName}: ${reason}`);
    this.name = "GateBlockedError";
    this.gateId = gateId;
    this.stateId = stateId;
    this.stateName = stateName;
  }
}

export class TransitionError extends Error {
  constructor(message: string) { super(message); this.name = "TransitionError"; }
}

export interface GateApprovalRecord {
  gateId: string;
  approved: boolean;
  approvedBy: string;
  approvedAt: string;
}
