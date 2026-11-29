import type { AuditEntry, Bot, BotStatus } from "../../domain/naisei/bot";
import type { BotId, Grant, ToolName } from "../../domain/naisei/grant";

export interface GrantReader {
  findGrants(botId: BotId, tool?: ToolName): Promise<Grant[]>;
}

export interface AuditLog {
  record(entry: AuditEntry, at: number): Promise<void>;
}

export interface BotRegistry extends GrantReader {
  register(bot: Bot, grants: readonly Grant[]): Promise<void>;
  setStatus(botId: BotId, status: BotStatus): Promise<void>;
  revokeGrants(botId: BotId, at: number): Promise<void>;
}
