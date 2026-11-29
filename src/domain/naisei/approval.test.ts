import { describe, expect, it } from "vite-plus/test";
import { approvalSubject, decide, stableJson, type ApprovalRow } from "./approval";

const row = (over: Partial<ApprovalRow> = {}): ApprovalRow => ({
  id: "apv_x",
  botId: "bot_child",
  tool: "github_request_dev",
  input: {},
  taskId: 1,
  status: "pending",
  createdAt: 0,
  expiresAt: 1000,
  decidedAt: null,
  ...over,
});

describe("approvalSubject", () => {
  it("ignores key order", () => {
    expect(stableJson({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe(
      stableJson({ a: [2, { c: 4, d: 3 }], b: 1 }),
    );
    expect(approvalSubject("t", { repo: "a/b", instruction: "x" })).toBe(
      approvalSubject("t", { instruction: "x", repo: "a/b" }),
    );
  });

  it("changes when one argument changes", () => {
    expect(approvalSubject("t", { repo: "a/b" })).not.toBe(approvalSubject("t", { repo: "a/c" }));
  });
});

describe("decide", () => {
  it("ignores a second press", () => {
    const first = decide(row(), true, 10);
    expect(first.kind === "decided" && first.row.status).toBe("approved");
    if (first.kind !== "decided") return;
    expect(decide(first.row, false, 20).kind).toBe("ignored");
  });

  it("expires a press after the deadline", () => {
    const late = decide(row(), true, 1000);
    expect(late.kind === "decided" && late.row.status).toBe("expired");
  });
});
