import { vValidator } from "@hono/valibot-validator";
import { getAgentByName } from "agents";
import { Hono } from "hono";
import { PARENT_BOT_ID } from "../../domain/naisei/bot";
import { InvalidInput } from "../../domain/errors";
import { D1NaiseiStore } from "../../infra/naisei/d1-store";
import { DecideInput, GrantInput } from "../../infra/naisei/schemas";
import { addParentGrant } from "../../usecase/naisei/add-parent-grant";
import { parentBots } from "./namespaces";

export const NAISEI_API = "/naisei/api";

export const adminRoutes = new Hono<{ Bindings: Env }>().basePath(NAISEI_API);

const parent = (env: Env) => getAgentByName(parentBots(env), PARENT_BOT_ID);

adminRoutes.get("/bots", async (c) => c.json(await new D1NaiseiStore(c.env.DB).listBots()));

adminRoutes.get("/grants/:botId", async (c) =>
  c.json(await new D1NaiseiStore(c.env.DB).findGrants(c.req.param("botId"))),
);

adminRoutes.post("/grants/:botId", vValidator("json", GrantInput), async (c) => {
  await addParentGrant(
    new D1NaiseiStore(c.env.DB),
    c.req.param("botId"),
    c.req.valid("json"),
    Date.now(),
  );
  return c.json({ ok: true });
});

adminRoutes.post("/grants/:botId/revoke", async (c) => {
  await new D1NaiseiStore(c.env.DB).revokeGrants(c.req.param("botId"), Date.now());
  return c.json({ ok: true });
});

adminRoutes.get("/audit", async (c) => c.json(await new D1NaiseiStore(c.env.DB).listAudit()));

adminRoutes.get(
  "/approvals",
  async (c) =>
    new Response(await (await parent(c.env)).approvalsJson(), {
      headers: { "content-type": "application/json" },
    }),
);

adminRoutes.post("/approvals/:id", vValidator("json", DecideInput), async (c) => {
  const { allow, note } = c.req.valid("json");
  return c.json(await (await parent(c.env)).decideApproval(c.req.param("id"), allow, note));
});

adminRoutes.onError((error, c) =>
  error instanceof InvalidInput
    ? c.json({ error: error.message }, 400)
    : c.json({ error: error.message }, 500),
);
