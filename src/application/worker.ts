import { AgentMcp } from "./mcp/server";
import { app } from "./http/router";
import { isNaiseiPath, naiseiFetch, naiseiScheduled } from "./naisei/entry";

export { PiAgent } from "./pi-agent";
export { RegistryEgress } from "./registry-egress";
export { Sandbox } from "./sandbox";
export { ParentBot } from "./naisei/parent-bot";
export { ChildBot } from "./naisei/child-bot";

export default {
  fetch: (request, env, ctx) => {
    const { pathname } = new URL(request.url);
    if (pathname === AgentMcp.path) return AgentMcp.fetch(request, env, ctx);
    if (isNaiseiPath(pathname)) return naiseiFetch(request, env, ctx);
    return app.fetch(request, env, ctx);
  },
  scheduled: naiseiScheduled,
} satisfies ExportedHandler<Env>;
