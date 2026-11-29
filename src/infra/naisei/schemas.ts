import * as v from "valibot";
import type { ApprovalRow } from "../../domain/naisei/approval";
import { TOOL_NAMES } from "../../domain/naisei/grant";

export const GrantInput = v.object({
  tool: v.picklist(TOOL_NAMES),
  scope: v.pipe(v.string(), v.minLength(1)),
  approval: v.picklist(["auto", "required"]),
  expiresAt: v.pipe(v.number(), v.integer(), v.minValue(1)),
});

const Note = v.optional(v.pipe(v.string(), v.maxLength(500)));

export const DecideInput = v.object({ allow: v.boolean(), note: Note });

export const ClientMessage = v.variant("type", [
  v.object({
    type: v.literal("prompt"),
    text: v.pipe(v.string(), v.minLength(1), v.maxLength(10_000)),
    operationId: v.pipe(v.string(), v.minLength(1), v.maxLength(100)),
  }),
  v.object({ type: v.literal("decide"), id: v.string(), allow: v.boolean(), note: Note }),
]);
export type ClientMessage = v.InferOutput<typeof ClientMessage>;

const ApprovalRowSchema = v.object({
  id: v.string(),
  botId: v.string(),
  tool: v.string(),
  input: v.unknown(),
  taskId: v.number(),
  status: v.picklist(["pending", "approved", "rejected", "expired"]),
  createdAt: v.number(),
  expiresAt: v.number(),
  decidedAt: v.nullable(v.number()),
}) satisfies v.GenericSchema<unknown, ApprovalRow>;

export const ServerMessage = v.variant("type", [
  v.object({ type: v.literal("view"), view: v.unknown() }),
  v.object({ type: v.literal("approvals"), items: v.array(ApprovalRowSchema) }),
  v.object({ type: v.literal("notice"), text: v.string() }),
]);
export type ServerMessage = v.InferOutput<typeof ServerMessage>;

export const AccessCerts = v.object({
  keys: v.array(v.looseObject({ kid: v.string(), kty: v.string() })),
});

export const JwtHeader = v.object({ alg: v.string(), kid: v.string() });

export const AccessClaims = v.object({
  aud: v.union([v.string(), v.array(v.string())]),
  exp: v.number(),
  iss: v.string(),
  email: v.string(),
  sub: v.string(),
});

export const GoogleToken = v.object({ access_token: v.string() });

const CalendarEventSchema = v.object({
  id: v.string(),
  status: v.string(),
  summary: v.optional(v.string()),
  start: v.optional(v.object({ dateTime: v.optional(v.string()), date: v.optional(v.string()) })),
  htmlLink: v.optional(v.string()),
});
export type CalendarEvent = v.InferOutput<typeof CalendarEventSchema>;

export const EventsPage = v.object({
  items: v.optional(v.array(CalendarEventSchema)),
  nextPageToken: v.optional(v.string()),
  nextSyncToken: v.optional(v.string()),
});

const GitHubItemSchema = v.object({
  id: v.number(),
  title: v.string(),
  html_url: v.string(),
  updated_at: v.string(),
  repository_url: v.string(),
  pull_request: v.optional(v.unknown()),
});
export type GitHubItem = v.InferOutput<typeof GitHubItemSchema>;

export const GitHubSearch = v.object({ items: v.array(GitHubItemSchema) });

export const AuditRowSchema = v.object({
  id: v.number(),
  bot_id: v.string(),
  tool: v.string(),
  allowed: v.number(),
  reason: v.string(),
  created_at: v.number(),
});

export function parseJson<S extends v.GenericSchema>(schema: S, text: string): v.InferOutput<S> {
  return v.parse(schema, JSON.parse(text));
}
