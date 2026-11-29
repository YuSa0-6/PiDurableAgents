import { createRegistry, Harness, type ToolRegistration } from "@earendil-works/pi-durable";
import { PiHarness, skills } from "agents/harness/pi";
import { createAI } from "agents/models/pi-ai";
import * as agentSkills from "agents/skills";
import { BOT_DAILY_BUDGET, BOT_RUN_BUDGET } from "../../../domain/naisei/bot";
import { isLive } from "../../../domain/naisei/grant";
import { MODEL_CHOICES } from "../../../domain/model-choice";
import { catalogModel, gatewayModels } from "../../llm/gateway-models";
import { createBudgetExtension } from "../../pi/extensions/budget";
import { approvalGate, type ApprovalGateDeps } from "./approval-gate";
import { botTools, botToolsExtension, GATED_TOOLS, TOOL_OF_GRANT, type BotToolDeps } from "./tools";

export type BotHarnessEnv = {
  readonly AI: Ai;
  readonly AI_GATEWAY_ID: string;
  readonly SKILLS_BUCKET: R2Bucket;
};

export type BotHarnessOptions = {
  readonly tools: () => BotToolDeps;
  readonly instructions: string;
  readonly model: string;
  readonly extraTools?: (deps: BotToolDeps) => readonly ToolRegistration<any>[];
  readonly onPending: ApprovalGateDeps["onPending"];
};

function choice(name: string) {
  const found = MODEL_CHOICES.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`Unknown model ${name}`);
  return found;
}

export function buildBotHarness(env: BotHarnessEnv, options: BotHarnessOptions): PiHarness {
  const ai = createAI({ binding: env.AI, id: env.AI_GATEWAY_ID });
  return new PiHarness({
    harness: async ({ storage, context, onWake }) => {
      const deps = options.tools();
      const now = Date.now();
      const grants = await deps.grants.findGrants(deps.botId);
      const allowed = new Set(
        grants.filter((g) => isLive(g, now)).map((g) => TOOL_OF_GRANT[g.tool]),
      );
      const registry = createRegistry();
      registry.install({
        name: "naisei.prompt",
        sections: [{ key: "preamble", render: () => options.instructions, tag: false }],
      });
      registry.install(
        botToolsExtension(botTools(deps), options.extraTools?.(deps) ?? [], allowed),
      );
      registry.install(
        approvalGate({
          tools: GATED_TOOLS,
          grants: () => deps.grants.findGrants(deps.botId),
          onPending: options.onPending,
        }),
      );
      registry.install(
        createBudgetExtension(
          () => BOT_RUN_BUDGET,
          () => BOT_DAILY_BUDGET,
        ),
      );
      registry.install(await skills([agentSkills.r2(env.SKILLS_BUCKET, { prefix: "skills/" })]));
      return Harness.open(storage, { models: gatewayModels(ai), registry, onWake }, context);
    },
    defaults: { model: catalogModel(choice(options.model)), thinkingLevel: "low" },
  });
}
