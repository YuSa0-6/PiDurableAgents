import { getAgentByName, routeAgentRequest } from "agents";
import { BOT_HOURS, isActiveHour } from "../../domain/naisei/active-hours";
import { PARENT_BOT_ID } from "../../domain/naisei/bot";
import { verifyAccess } from "../../infra/naisei/access-jwt";
import { adminRoutes, NAISEI_API } from "./admin-routes";
import { parentBots } from "./namespaces";

const UI_PREFIX = "/naisei";
const PARENT_SOCKET = `/agents/parent-bot/${PARENT_BOT_ID}`;

export function isNaiseiPath(pathname: string): boolean {
  return (
    pathname === UI_PREFIX ||
    pathname.startsWith(`${UI_PREFIX}/`) ||
    pathname.startsWith(PARENT_SOCKET)
  );
}

function assetRequest(request: Request): Request {
  const url = new URL(request.url);
  url.pathname = url.pathname.slice(UI_PREFIX.length) || "/";
  return new Request(url, request);
}

export async function naiseiFetch(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  const protectedPath = pathname.startsWith(NAISEI_API) || pathname.startsWith(PARENT_SOCKET);
  if (!protectedPath) return env.ASSETS.fetch(assetRequest(request));
  const who = await verifyAccess(request, env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD);
  if (!who) return Response.json({ error: "Forbidden" }, { status: 403 });
  if (pathname.startsWith(NAISEI_API)) return adminRoutes.fetch(request, env, ctx);
  return (
    (await routeAgentRequest(request, env)) ??
    Response.json({ error: "Not found" }, { status: 404 })
  );
}

export function heartbeatId(at: number): string {
  return `hb-${new Date(at + BOT_HOURS.offsetMinutes * 60 * 1000).toISOString().slice(0, 13)}`;
}

export async function naiseiScheduled(
  controller: ScheduledController,
  env: Env,
  ctx: ExecutionContext,
): Promise<void> {
  if (!isActiveHour(controller.scheduledTime, BOT_HOURS)) return;
  const parent = await getAgentByName(parentBots(env), PARENT_BOT_ID);
  ctx.waitUntil(parent.heartbeat(heartbeatId(controller.scheduledTime)));
}
