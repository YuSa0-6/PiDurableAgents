import type { BotId } from "../../domain/naisei/grant";
import { narrowGrants, type GrantRequest } from "../../domain/naisei/narrow-grants";
import type { BotRegistry } from "../ports/naisei-store";

export type SpawnResult =
  | { readonly ok: true; readonly childId: BotId }
  | { readonly ok: false; readonly reasons: readonly string[] };

export async function spawnChild(
  registry: BotRegistry,
  child: { readonly id: BotId; readonly parentId: BotId; readonly task: string },
  requests: readonly GrantRequest[],
  now: number,
): Promise<SpawnResult> {
  const narrowed = narrowGrants(await registry.findGrants(child.parentId), child.id, requests, now);
  if (!narrowed.ok) return narrowed;
  await registry.register(
    {
      id: child.id,
      parentId: child.parentId,
      name: "dev-requester",
      role: "child",
      task: child.task,
      status: "running",
      createdAt: now,
      expiresAt: Math.max(now, ...narrowed.grants.map((grant) => grant.expiresAt)),
    },
    narrowed.grants,
  );
  return { ok: true, childId: child.id };
}
