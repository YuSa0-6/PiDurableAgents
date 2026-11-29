import type { TaskId } from "@earendil-works/pi-durable";
import { Agent, getAgentByName } from "agents";
import { CHAT_MODEL, PARENT_BOT_ID } from "../../domain/naisei/bot";
import { D1NaiseiStore } from "../../infra/naisei/d1-store";
import { ApprovalDecision } from "../../infra/naisei/pi/approval-gate";
import { buildBotHarness } from "../../infra/naisei/pi/harness";
import { botToolDeps } from "./bot-deps";
import { parentBots } from "./namespaces";

const INSTRUCTIONS =
  "あなたは開発依頼だけを担当する ChildBot です。依頼の中身を短く整理し、github_request_dev を1回だけ呼び、結果を1行で返します。";

export class ChildBot extends Agent<Env> {
  harness = buildBotHarness(this.env, {
    tools: () => botToolDeps(this.env, this.ctx.exports, this.name),
    instructions: INSTRUCTIONS,
    model: CHAT_MODEL,
    onPending: async (pending) => {
      const parent = await getAgentByName(parentBots(this.env), PARENT_BOT_ID);
      await parent.addPending({ ...pending, botId: this.name });
    },
  });

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.lifecycle.use(this.harness);
  }

  async runTask(input: { repo: string; instruction: string }): Promise<string> {
    const store = new D1NaiseiStore(this.env.DB);
    try {
      const result = await this.harness.prompt(`対象: ${input.repo}\n依頼: ${input.instruction}`);
      if (result.status !== "done") {
        throw new Error(`ChildBot stopped without an answer: ${result.reason ?? "unknown"}`);
      }
      await store.setStatus(this.name, "done");
      return result.text ?? "";
    } catch (error) {
      await store.setStatus(this.name, "failed");
      throw error;
    } finally {
      await store.revokeGrants(this.name, Date.now());
    }
  }

  async deliverDecision(id: string, taskId: number, allow: boolean): Promise<void> {
    await this.harness.signal(taskId as TaskId, ApprovalDecision, id, { allow });
  }
}
