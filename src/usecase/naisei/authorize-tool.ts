import {
  decideGrant,
  type BotId,
  type GrantDecision,
  type ToolName,
} from "../../domain/naisei/grant";
import type { AuditLog, GrantReader } from "../ports/naisei-store";

export type AuthorizeToolDeps = {
  readonly grants: GrantReader;
  readonly audit: AuditLog;
};

export async function authorizeTool(
  deps: AuthorizeToolDeps,
  botId: BotId,
  tool: ToolName,
  scope: string,
  now: number,
): Promise<GrantDecision> {
  const decision = decideGrant(await deps.grants.findGrants(botId, tool), tool, scope, now);
  await deps.audit.record(
    {
      botId,
      tool,
      allowed: decision.allowed,
      reason: decision.allowed ? `${decision.approval} ${scope}` : decision.reason,
    },
    now,
  );
  return decision;
}
