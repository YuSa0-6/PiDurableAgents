export type BotId = string;

export const TOOL_NAMES = ["calendar.read", "github.read", "github.requestDev"] as const;

export type ToolName = (typeof TOOL_NAMES)[number];

export type Approval = "auto" | "required";

export type Grant = {
  readonly botId: BotId;
  readonly tool: ToolName;
  readonly scope: string;
  readonly approval: Approval;
  readonly expiresAt: number;
  readonly revokedAt: number | null;
};

export type GrantDecision =
  | { readonly allowed: true; readonly approval: Approval; readonly grant: Grant }
  | { readonly allowed: false; readonly reason: string };

export const ANY_SCOPE = "*";

function covers(granted: string, wanted: string): boolean {
  return granted === ANY_SCOPE || granted === wanted;
}

export function isLive(grant: Grant, now: number): boolean {
  return grant.revokedAt === null && grant.expiresAt > now;
}

export function decideGrant(
  grants: readonly Grant[],
  tool: ToolName,
  scope: string,
  now: number,
): GrantDecision {
  const matches = grants.filter((g) => g.tool === tool && covers(g.scope, scope));
  if (matches.length === 0) return { allowed: false, reason: `no grant: ${tool} ${scope}` };
  const live = matches.filter((g) => isLive(g, now));
  const strictest = live.find((g) => g.approval === "required") ?? live[0];
  if (strictest === undefined) {
    return { allowed: false, reason: `grant expired or revoked: ${tool} ${scope}` };
  }
  return { allowed: true, approval: strictest.approval, grant: strictest };
}
