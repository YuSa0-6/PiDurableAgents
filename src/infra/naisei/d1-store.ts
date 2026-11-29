import * as v from "valibot";
import type { AuditEntry, Bot, BotRole, BotStatus } from "../../domain/naisei/bot";
import type { Approval, BotId, Grant, ToolName } from "../../domain/naisei/grant";
import type { AuditLog, BotRegistry } from "../../usecase/ports/naisei-store";
import { AuditRowSchema } from "./schemas";

type BotRow = {
  id: string;
  parent_id: string | null;
  name: string;
  role: BotRole;
  task: string | null;
  status: BotStatus;
  created_at: number;
  expires_at: number | null;
};

type GrantRow = {
  bot_id: string;
  tool: ToolName;
  scope: string;
  approval: Approval;
  expires_at: number;
  revoked_at: number | null;
};

const toBot = (row: BotRow): Bot => ({
  id: row.id,
  parentId: row.parent_id,
  name: row.name,
  role: row.role,
  task: row.task,
  status: row.status,
  createdAt: row.created_at,
  expiresAt: row.expires_at,
});

const toGrant = (row: GrantRow): Grant => ({
  botId: row.bot_id,
  tool: row.tool,
  scope: row.scope,
  approval: row.approval,
  expiresAt: row.expires_at,
  revokedAt: row.revoked_at,
});

export class D1NaiseiStore implements BotRegistry, AuditLog {
  constructor(private readonly db: D1Database) {}

  async findGrants(botId: BotId, tool?: ToolName): Promise<Grant[]> {
    const statement = tool
      ? this.db.prepare("SELECT * FROM grants WHERE bot_id = ? AND tool = ?").bind(botId, tool)
      : this.db.prepare("SELECT * FROM grants WHERE bot_id = ?").bind(botId);
    const { results } = await statement.all<GrantRow>();
    return results.map(toGrant);
  }

  async register(bot: Bot, grants: readonly Grant[]): Promise<void> {
    await this.db.batch([
      this.db
        .prepare(
          "INSERT OR IGNORE INTO bots (id, parent_id, name, role, task, status, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(
          bot.id,
          bot.parentId,
          bot.name,
          bot.role,
          bot.task,
          bot.status,
          bot.createdAt,
          bot.expiresAt,
        ),
      ...grants.map((grant) =>
        this.db
          .prepare(
            "INSERT INTO grants (bot_id, tool, scope, approval, expires_at) VALUES (?, ?, ?, ?, ?)",
          )
          .bind(grant.botId, grant.tool, grant.scope, grant.approval, grant.expiresAt),
      ),
    ]);
  }

  async setStatus(botId: BotId, status: BotStatus): Promise<void> {
    await this.db.prepare("UPDATE bots SET status = ? WHERE id = ?").bind(status, botId).run();
  }

  async revokeGrants(botId: BotId, at: number): Promise<void> {
    await this.db
      .prepare("UPDATE grants SET revoked_at = ? WHERE bot_id = ? AND revoked_at IS NULL")
      .bind(at, botId)
      .run();
  }

  async record(entry: AuditEntry, at: number): Promise<void> {
    try {
      await this.db
        .prepare(
          "INSERT INTO audit_log (bot_id, tool, allowed, reason, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(entry.botId, entry.tool, entry.allowed ? 1 : 0, entry.reason, at)
        .run();
    } catch (error) {
      console.error("audit_log write failed", error);
    }
  }

  async listBots(limit = 100): Promise<Bot[]> {
    const { results } = await this.db
      .prepare("SELECT * FROM bots ORDER BY created_at DESC LIMIT ?")
      .bind(limit)
      .all<BotRow>();
    return results.map(toBot);
  }

  async listAudit(limit = 200): Promise<v.InferOutput<typeof AuditRowSchema>[]> {
    const { results } = await this.db
      .prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?")
      .bind(limit)
      .all();
    return results.map((row) => v.parse(AuditRowSchema, row));
  }
}
