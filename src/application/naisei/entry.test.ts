import { describe, expect, it } from "vite-plus/test";
import { heartbeatId, isNaiseiPath } from "./entry";

describe("heartbeatId", () => {
  it("switches at midnight Japan time", () => {
    expect(heartbeatId(Date.parse("2026-11-26T15:00:00Z"))).toBe("hb-2026-11-27T00");
  });
});

describe("isNaiseiPath", () => {
  it("takes only the bot's UI, API and socket", () => {
    expect(isNaiseiPath("/naisei")).toBe(true);
    expect(isNaiseiPath("/naisei/api/bots")).toBe(true);
    expect(isNaiseiPath("/agents/parent-bot/bot_parent")).toBe(true);
    expect(isNaiseiPath("/naiseix")).toBe(false);
    expect(isNaiseiPath("/api/health")).toBe(false);
  });
});
