import {
  ANY_SCOPE,
  decideGrant,
  type Approval,
  type BotId,
  type Grant,
  type ToolName,
} from "./grant";

export type GrantRequest = {
  readonly tool: ToolName;
  readonly scope: string;
  readonly approval?: Approval;
  readonly expiresAt: number;
};

export type NarrowResult =
  | { readonly ok: true; readonly grants: readonly Grant[] }
  | { readonly ok: false; readonly reasons: readonly string[] };

export function narrowGrants(
  parent: readonly Grant[],
  childId: BotId,
  requests: readonly GrantRequest[],
  now: number,
): NarrowResult {
  const grants: Grant[] = [];
  const reasons: string[] = [];
  for (const request of requests) {
    if (request.scope === ANY_SCOPE) {
      reasons.push(`a child cannot get "${ANY_SCOPE}": ${request.tool}`);
      continue;
    }
    const decision = decideGrant(parent, request.tool, request.scope, now);
    if (!decision.allowed) {
      reasons.push(`outside the parent's grants: ${decision.reason}`);
      continue;
    }
    grants.push({
      botId: childId,
      tool: request.tool,
      scope: request.scope,
      approval: decision.approval === "required" ? "required" : (request.approval ?? "auto"),
      expiresAt: Math.min(request.expiresAt, decision.grant.expiresAt),
      revokedAt: null,
    });
  }
  return reasons.length > 0 ? { ok: false, reasons } : { ok: true, grants };
}
