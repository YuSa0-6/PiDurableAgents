import { PARENT_BOT_ID } from "../../domain/naisei/bot";
import type { Approval, ToolName } from "../../domain/naisei/grant";
import { InvalidInput } from "../../domain/errors";
import type { BotRegistry } from "../ports/naisei-store";

export type ParentGrantInput = {
  readonly tool: ToolName;
  readonly scope: string;
  readonly approval: Approval;
  readonly expiresAt: number;
};

export async function addParentGrant(
  registry: BotRegistry,
  botId: string,
  input: ParentGrantInput,
  now: number,
): Promise<void> {
  if (botId !== PARENT_BOT_ID) {
    throw new InvalidInput("only the parent bot's grants can be added from the web UI");
  }
  await registry.register(
    {
      id: botId,
      parentId: null,
      name: "parent",
      role: "parent",
      task: null,
      status: "running",
      createdAt: now,
      expiresAt: null,
    },
    [{ botId, ...input, revokedAt: null }],
  );
}
