import { FlowState, FLOW_STATE_MAP } from "../../control-plane/state-machine";

describe("FLOW_STATE_MAP", () => {
  it("has 7 states", () => {
    expect(Object.keys(FLOW_STATE_MAP)).toHaveLength(7);
  });

  it("BUSINESS_CONTEXT is runtime lambda", () => {
    expect(FLOW_STATE_MAP[FlowState.BUSINESS_CONTEXT].runtime).toBe("lambda");
  });

  it("ARCHITECTURE is runtime fargate", () => {
    expect(FLOW_STATE_MAP[FlowState.ARCHITECTURE].runtime).toBe("fargate");
  });

  it("DEV_CODE is runtime fargate", () => {
    expect(FLOW_STATE_MAP[FlowState.DEV_CODE].runtime).toBe("fargate");
  });

  it("PARALLEL_OPS has no nextStateId (terminal)", () => {
    expect(FLOW_STATE_MAP[FlowState.PARALLEL_OPS].nextStateId).toBeNull();
  });

  it("SPEC has a humanGateId", () => {
    expect(FLOW_STATE_MAP[FlowState.SPEC].humanGateId).toBe("gate-01-spec-approval");
  });
});
