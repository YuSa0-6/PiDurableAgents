import { defineExtension, defineSignal, hook, ToolTask } from "@earendil-works/pi-durable";
import { bool, obj, opt, str } from "@earendil-works/pi-schema";
import { APPROVAL_TTL_MS, approvalSubject } from "../../../domain/naisei/approval";
import { decideGrant, type Grant, type ToolName } from "../../../domain/naisei/grant";

export const ApprovalDecision = defineSignal({
  name: "naisei.approval",
  version: 1,
  schema: obj({ allow: bool(), note: opt(str()) }),
});

export type GatedTool = {
  readonly name: string;
  readonly grant: ToolName;
  readonly scopeOf: (args: Record<string, unknown>) => string;
};

export type PendingApproval = {
  readonly id: string;
  readonly tool: string;
  readonly input: unknown;
  readonly taskId: number;
  readonly expiresAt: number;
};

export type ApprovalGateDeps = {
  readonly tools: readonly GatedTool[];
  readonly grants: () => Promise<Grant[]>;
  readonly onPending: (pending: PendingApproval) => Promise<void>;
};

export async function approvalKey(tool: string, args: unknown): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(approvalSubject(tool, args)),
  );
  const hex = Array.from(new Uint8Array(digest).slice(0, 12), (byte) =>
    byte.toString(16).padStart(2, "0"),
  );
  return `apv_${hex.join("")}`;
}

export function approvalGate(deps: ApprovalGateDeps) {
  const byName = new Map(deps.tools.map((tool) => [tool.name, tool]));
  return defineExtension({
    name: "naisei.approval",
    hooks: [
      hook(ToolTask, {
        beforeTool: async (call, api, context) => {
          const spec = byName.get(call.name);
          if (!spec) return undefined;
          const args = (call.arguments ?? {}) as Record<string, unknown>;
          const decision = decideGrant(
            await deps.grants(),
            spec.grant,
            spec.scopeOf(args),
            api.now(),
          );
          if (!decision.allowed || decision.approval !== "required") return undefined;
          const key = await approvalKey(call.name, args);
          const state = await api.readSignal(ApprovalDecision, key, context);
          const until = await api.memo(
            `approval.until.${key}`,
            api.now() + APPROVAL_TTL_MS,
            context,
          );
          if (state === undefined) {
            await deps.onPending({
              id: key,
              tool: call.name,
              input: args,
              taskId: api.taskId,
              expiresAt: until,
            });
            return { sleep: { signals: [ApprovalDecision.key(key)], until } };
          }
          if ("expired" in state) return { block: "24時間返事がなかったので取り消しました。" };
          if (state.value.allow) return undefined;
          return { block: `却下されました。${state.value.note ?? ""}`.trim() };
        },
      }),
    ],
  });
}
