import type { BotId } from "../../domain/naisei/grant";
import { D1NaiseiStore } from "../../infra/naisei/d1-store";
import type { BotToolDeps } from "../../infra/naisei/pi/tools";
import { compose } from "../compose";

export function botToolDeps(env: Env, exports: Cloudflare.Exports, botId: BotId): BotToolDeps {
  const store = new D1NaiseiStore(env.DB);
  return {
    botId,
    grants: store,
    audit: store,
    google: env,
    githubToken: env.GITHUB_TOKEN,
    codingAgent: compose(env, exports),
  };
}
