import * as v from "valibot";
import { describe, expect, it } from "vite-plus/test";
import {
  AccessClaims,
  ClientMessage,
  DecideInput,
  EventsPage,
  GitHubSearch,
  GrantInput,
  parseJson,
  ServerMessage,
} from "./schemas";

describe("naisei schemas", () => {
  it("accepts a prompt over the WebSocket", () => {
    const message = parseJson(
      ClientMessage,
      '{"type":"prompt","text":"今日の予定は？","operationId":"op_1"}',
    );
    expect(message.type).toBe("prompt");
  });

  it("stops unknown types, empty text and broken JSON", () => {
    expect(() => parseJson(ClientMessage, '{"type":"shell","cmd":"rm"}')).toThrow(v.ValiError);
    expect(() =>
      parseJson(ClientMessage, '{"type":"prompt","text":"","operationId":"op_1"}'),
    ).toThrow(v.ValiError);
    expect(() => parseJson(ClientMessage, "not json")).toThrow(SyntaxError);
  });

  it("accepts only the three grant tools", () => {
    const valid = { tool: "calendar.read", scope: "primary", approval: "auto", expiresAt: 1 };
    expect(v.safeParse(GrantInput, valid).success).toBe(true);
    expect(v.safeParse(GrantInput, { ...valid, tool: "github.write" }).success).toBe(false);
    expect(v.safeParse(GrantInput, { ...valid, scope: "" }).success).toBe(false);
    expect(v.safeParse(GrantInput, { ...valid, expiresAt: 1.5 }).success).toBe(false);
  });

  it("limits an approval note to 500 characters", () => {
    expect(v.safeParse(DecideInput, { allow: true }).success).toBe(true);
    expect(v.safeParse(DecideInput, { allow: "yes" }).success).toBe(false);
    expect(v.safeParse(DecideInput, { allow: false, note: "あ".repeat(501) }).success).toBe(false);
  });

  it("keeps only the calendar fields the bot uses", () => {
    const page = v.parse(EventsPage, {
      items: [{ id: "e1", status: "confirmed", extra: 1 }],
      nextSyncToken: "s",
    });
    expect(page.items?.[0]).toEqual({ id: "e1", status: "confirmed" });
    expect(() => v.parse(EventsPage, { items: [{ id: 1 }] })).toThrow(v.ValiError);
  });

  it("stops a GitHub reply without items", () => {
    expect(() => v.parse(GitHubSearch, { message: "Bad credentials" })).toThrow(v.ValiError);
  });

  it("accepts aud as a string or an array", () => {
    const base = {
      exp: 1,
      iss: "https://t.cloudflareaccess.com",
      email: "a@example.com",
      sub: "u",
    };
    expect(v.safeParse(AccessClaims, { ...base, aud: "x" }).success).toBe(true);
    expect(v.safeParse(AccessClaims, { ...base, aud: ["x", "y"] }).success).toBe(true);
    expect(v.safeParse(AccessClaims, { ...base, aud: 1 }).success).toBe(false);
  });

  it("ignores agent messages that are not ours", () => {
    expect(v.safeParse(ServerMessage, { type: "notice", text: "上限に近い" }).success).toBe(true);
    expect(v.safeParse(ServerMessage, { type: "cf_agent_state", state: {} }).success).toBe(false);
  });
});
