import { defineTool } from "@earendil-works/pi-durable";
import { obj, str } from "@earendil-works/pi-schema";
import { getAgentByName } from "agents";
import { CHILD_TTL_MS } from "../../domain/naisei/bot";
import type { BotId } from "../../domain/naisei/grant";
import { D1NaiseiStore } from "../../infra/naisei/d1-store";
import { fail, ok } from "../../infra/pi/extensions/tool-result";
import { spawnChild } from "../../usecase/naisei/spawn-child";
import { childBots } from "./namespaces";

export function delegateDev(env: Env, parentId: BotId) {
  return defineTool({
    name: "delegate_dev",
    description:
      "開発依頼を ChildBot に任せる。ChildBot は承認を待ってから D1Agents に依頼する。repo は owner/name。",
    parameters: obj({ repo: str(), instruction: str() }),
    replay: "safe",
    execute: async ({ repo, instruction }, api, context) => {
      const childId = await api.memo("childId", `bot_${crypto.randomUUID()}`, context);
      const now = Date.now();
      const spawned = await spawnChild(
        new D1NaiseiStore(env.DB),
        { id: childId, parentId, task: instruction },
        [
          {
            tool: "github.requestDev",
            scope: repo,
            approval: "required",
            expiresAt: now + CHILD_TTL_MS,
          },
        ],
        now,
      );
      if (!spawned.ok) return fail(`ChildBot を作れません: ${spawned.reasons.join(" / ")}`);
      const child = await getAgentByName(childBots(env), spawned.childId);
      return ok(await child.runTask({ repo, instruction }));
    },
  });
}
