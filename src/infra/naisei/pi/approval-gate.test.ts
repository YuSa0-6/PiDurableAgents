import { describe, expect, it } from "vite-plus/test";
import { approvalKey } from "./approval-gate";

describe("approvalKey", () => {
  it("gives the same key for the same arguments in any order", async () => {
    expect(await approvalKey("t", { repo: "a/b", instruction: "x" })).toBe(
      await approvalKey("t", { instruction: "x", repo: "a/b" }),
    );
  });

  it("gives a new key when one argument changes", async () => {
    expect(await approvalKey("t", { repo: "a/b" })).not.toBe(
      await approvalKey("t", { repo: "a/c" }),
    );
  });
});
