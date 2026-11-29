import { describe, expect, it } from "vite-plus/test";
import { decideGrant, type Grant } from "./grant";
import { narrowGrants } from "./narrow-grants";

const NOW = 1_000_000;

const grant = (over: Partial<Grant> = {}): Grant => ({
  botId: "bot_parent",
  tool: "github.requestDev",
  scope: "yusa/d1agents",
  approval: "required",
  expiresAt: NOW + 10_000,
  revokedAt: null,
  ...over,
});

describe("decideGrant", () => {
  it("refuses a tool with no grant", () => {
    expect(decideGrant([], "calendar.read", "primary", NOW).allowed).toBe(false);
  });

  it("refuses expired and revoked grants", () => {
    const ask = (g: Grant) => decideGrant([g], "github.requestDev", "yusa/d1agents", NOW).allowed;
    expect(ask(grant({ expiresAt: NOW }))).toBe(false);
    expect(ask(grant({ revokedAt: NOW - 1 }))).toBe(false);
  });

  it("matches the scope exactly, and * matches every scope", () => {
    expect(decideGrant([grant()], "github.requestDev", "other/repo", NOW).allowed).toBe(false);
    expect(
      decideGrant([grant({ scope: "*" })], "github.requestDev", "other/repo", NOW).allowed,
    ).toBe(true);
  });

  it("picks required when auto and required both match", () => {
    const decision = decideGrant(
      [grant({ scope: "*", approval: "auto" }), grant({ approval: "required" })],
      "github.requestDev",
      "yusa/d1agents",
      NOW,
    );
    expect(decision.allowed && decision.approval).toBe("required");
  });
});

describe("narrowGrants", () => {
  it("keeps a child inside the parent's scope, expiry and approval", () => {
    const result = narrowGrants(
      [grant()],
      "bot_child",
      [
        {
          tool: "github.requestDev",
          scope: "yusa/d1agents",
          approval: "auto",
          expiresAt: NOW + 99_999,
        },
      ],
      NOW,
    );
    expect(result).toEqual({
      ok: true,
      grants: [
        {
          botId: "bot_child",
          tool: "github.requestDev",
          scope: "yusa/d1agents",
          approval: "required",
          expiresAt: NOW + 10_000,
          revokedAt: null,
        },
      ],
    });
  });

  it("refuses * and anything outside the parent's grants, with a reason each", () => {
    const result = narrowGrants(
      [grant({ scope: "*" })],
      "bot_child",
      [
        { tool: "github.requestDev", scope: "*", expiresAt: NOW + 1 },
        { tool: "calendar.read", scope: "primary", expiresAt: NOW + 1 },
      ],
      NOW,
    );
    expect(result.ok === false && result.reasons.length).toBe(2);
  });
});
