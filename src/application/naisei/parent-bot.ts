import type { TaskId } from "@earendil-works/pi-durable";
import { Agent, getAgentByName, type Connection, type WSMessage } from "agents";
import * as v from "valibot";
import { decide, type ApprovalRow } from "../../domain/naisei/approval";
import { CHAT_MODEL } from "../../domain/naisei/bot";
import { fetchChanges, googleAccessToken } from "../../infra/naisei/google-calendar";
import {
  fetchInvolvedSince,
  fetchReviewRequests,
  isoSecondsAgo,
} from "../../infra/naisei/github-search";
import { ApprovalDecision, type PendingApproval } from "../../infra/naisei/pi/approval-gate";
import { buildBotHarness } from "../../infra/naisei/pi/harness";
import { ClientMessage, parseJson, type ServerMessage } from "../../infra/naisei/schemas";
import { botToolDeps } from "./bot-deps";
import { delegateDev } from "./delegate-dev";
import { childBots } from "./namespaces";

const INSTRUCTIONS = [
  "あなたは ゆさ の内製Bot(ParentBot)です。日本語で、短く、結論から答えます。",
  "予定と GitHub は Tool で確かめてから答えます。開発依頼は delegate_dev で ChildBot に任せます。",
  "外部に影響することは、承認ボタンが押されるまで実行されません。",
].join("\n");

const HOUR_MS = 60 * 60 * 1000;

type ApprovalSqlRow = {
  id: string;
  bot_id: string;
  tool: string;
  input: string;
  task_id: number;
  status: ApprovalRow["status"];
  created_at: number;
  expires_at: number;
  decided_at: number | null;
};

export type HeartbeatOutcome = "duplicate" | "no_change" | "submitted";

export class ParentBot extends Agent<Env> {
  harness = buildBotHarness(this.env, {
    tools: () => botToolDeps(this.env, this.ctx.exports, this.name),
    instructions: INSTRUCTIONS,
    model: CHAT_MODEL,
    extraTools: (deps) => [delegateDev(this.env, deps.botId)],
    onPending: (pending) => this.addPending({ ...pending, botId: this.name }),
  });

  private watching = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.lifecycle.use(this.harness);
  }

  async onStart() {
    void this.sql`CREATE TABLE IF NOT EXISTS approvals (
      id TEXT PRIMARY KEY, bot_id TEXT NOT NULL, tool TEXT NOT NULL, input TEXT NOT NULL,
      task_id INTEGER NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL, decided_at INTEGER)`;
    void this.sql`CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)`;
  }

  async onConnect(connection: Connection) {
    await this.startWatch();
    connection.send(this.message({ type: "approvals", items: this.listApprovals() }));
  }

  async onMessage(connection: Connection, raw: WSMessage) {
    let message: ClientMessage;
    try {
      message = parseJson(
        ClientMessage,
        typeof raw === "string" ? raw : new TextDecoder().decode(raw),
      );
    } catch {
      connection.send(this.message({ type: "notice", text: "メッセージの形が正しくありません" }));
      return;
    }
    if (message.type === "prompt") {
      await this.harness.submit(message.text, { operationId: message.operationId });
      return;
    }
    await this.decideApproval(message.id, message.allow, message.note);
  }

  private message(message: ServerMessage): string {
    return JSON.stringify(message);
  }

  private async startWatch() {
    if (this.watching) return;
    this.watching = true;
    const { session } = await this.harness.root();
    const watch = await session.watch();
    this.broadcast(this.message({ type: "view", view: watch.value }));
    watch.start(async (call: { kind: string; value?: unknown }) => {
      if (call.kind === "value") this.broadcast(this.message({ type: "view", view: call.value }));
      else this.watching = false;
    });
  }

  async addPending(pending: PendingApproval & { botId: string }) {
    void this.sql`INSERT OR IGNORE INTO approvals
      (id, bot_id, tool, input, task_id, status, created_at, expires_at, decided_at)
      VALUES (${pending.id}, ${pending.botId}, ${pending.tool}, ${JSON.stringify(pending.input)},
        ${pending.taskId}, 'pending', ${Date.now()}, ${pending.expiresAt}, NULL)`;
    this.broadcast(this.message({ type: "approvals", items: this.listApprovals() }));
  }

  async approvalsJson(): Promise<string> {
    return JSON.stringify(this.listApprovals());
  }

  private listApprovals(): ApprovalRow[] {
    return this.sql<ApprovalSqlRow>`SELECT * FROM approvals ORDER BY created_at DESC LIMIT 50`.map(
      (row) => ({
        id: row.id,
        botId: row.bot_id,
        tool: row.tool,
        input: JSON.parse(row.input),
        taskId: row.task_id,
        status: row.status,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        decidedAt: row.decided_at,
      }),
    );
  }

  async decideApproval(
    id: string,
    allow: boolean,
    note?: string,
  ): Promise<{ ok: boolean; reason?: string }> {
    const row = this.listApprovals().find((candidate) => candidate.id === id);
    if (!row) return { ok: false, reason: "not found" };
    const decision = decide(row, allow, Date.now());
    if (decision.kind === "ignored") return { ok: false, reason: decision.reason };
    void this.sql`UPDATE approvals SET status = ${decision.row.status}, decided_at = ${decision.row.decidedAt}
      WHERE id = ${id} AND status = 'pending'`;
    if (decision.row.status !== "expired") {
      if (row.botId === this.name) {
        await this.harness.signal(row.taskId as TaskId, ApprovalDecision, row.id, {
          allow: decision.row.status === "approved",
          note,
        });
      } else {
        const child = await getAgentByName(childBots(this.env), row.botId);
        await child.deliverDecision(row.id, row.taskId, decision.row.status === "approved");
      }
    }
    this.broadcast(this.message({ type: "approvals", items: this.listApprovals() }));
    return { ok: true };
  }

  async heartbeat(id: string): Promise<HeartbeatOutcome> {
    if (this.getKv(`receipt:${id}`, v.boolean())) return "duplicate";
    this.setKv(`receipt:${id}`, true);
    const now = Date.now();
    const lines: string[] = [];
    const token = await googleAccessToken(this.env);
    const calendar = await fetchChanges(
      token,
      this.getKv("calendarSyncToken", v.string()),
      new Date(now),
    );
    this.setKv("calendarSyncToken", calendar.nextSyncToken);
    if (!calendar.reset) {
      for (const event of calendar.events) {
        lines.push(`予定 ${event.status}: ${event.summary ?? "(無題)"}`);
      }
    }
    const since = this.getKv("githubSince", v.string()) ?? isoSecondsAgo(now, HOUR_MS);
    const [involved, reviews] = await Promise.all([
      fetchInvolvedSince(this.env.GITHUB_TOKEN, since),
      fetchReviewRequests(this.env.GITHUB_TOKEN),
    ]);
    this.setKv("githubSince", isoSecondsAgo(now, 0));
    for (const item of involved) lines.push(`GitHub 更新: ${item.title}`);
    if (reviews.length > 0) lines.push(`レビュー依頼 ${reviews.length}件`);
    if (lines.length === 0) return "no_change";
    await this.harness.submit(
      `毎時の見回りです。次の変化のうち、ゆさ に知らせるべきものだけを短く伝えてください。不要なら HEARTBEAT_OK とだけ返してください。\n${lines.join("\n")}`,
      { operationId: id, entry: { kind: "app.heartbeat", data: { id } } },
    );
    return "submitted";
  }

  private getKv<S extends v.GenericSchema>(key: string, schema: S): v.InferOutput<S> | null {
    const [row] = this.sql<{ value: string }>`SELECT value FROM kv WHERE key = ${key}`;
    if (!row) return null;
    const parsed = v.safeParse(schema, JSON.parse(row.value));
    return parsed.success ? parsed.output : null;
  }

  private setKv(key: string, value: unknown) {
    void this.sql`INSERT INTO kv (key, value) VALUES (${key}, ${JSON.stringify(value)})
      ON CONFLICT(key) DO UPDATE SET value = excluded.value`;
  }
}
