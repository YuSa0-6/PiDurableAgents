import type { BotId } from "./grant";

export const PARENT_BOT_ID: BotId = "bot_parent";

export const CHILD_TTL_MS = 2 * 60 * 60 * 1000;

export type BotRole = "parent" | "child";

export type BotStatus = "running" | "done" | "failed" | "revoked";

export type Bot = {
  readonly id: BotId;
  readonly parentId: BotId | null;
  readonly name: string;
  readonly role: BotRole;
  readonly task: string | null;
  readonly status: BotStatus;
  readonly createdAt: number;
  readonly expiresAt: number | null;
};

export type AuditEntry = {
  readonly botId: BotId;
  readonly tool: string;
  readonly allowed: boolean;
  readonly reason: string;
};

export function sortByName<T extends { readonly name: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export function visibleTools<T extends { readonly name: string }>(
  all: readonly T[],
  allowed: ReadonlySet<string>,
): T[] {
  return sortByName(all.filter((tool) => allowed.has(tool.name)));
}

export const BOT_RUN_BUDGET = {
  turns: 12,
  tokens: 500_000,
  costUsd: 0.1,
  elapsedMs: 5 * 60 * 1000,
} as const;

export const BOT_DAILY_BUDGET = { tokens: Number.MAX_SAFE_INTEGER, costUsd: 0.5 } as const;

export const CHAT_MODEL = "claude-sonnet-5.5";
