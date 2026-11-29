import { describe, expect, it } from "vite-plus/test";
import { sortByName, visibleTools } from "./bot";

describe("visibleTools", () => {
  it("orders tools by name whatever the input order", () => {
    const tools = [{ name: "github_read" }, { name: "calendar_read" }, { name: "delegate_dev" }];
    expect(sortByName(tools)).toEqual(sortByName([...tools].reverse()));
    expect(sortByName(tools).map((tool) => tool.name)).toEqual([
      "calendar_read",
      "delegate_dev",
      "github_read",
    ]);
  });

  it("shows only granted tools", () => {
    const all = [
      { name: "github_request_dev" },
      { name: "calendar_read" },
      { name: "github_read" },
    ];
    expect(
      visibleTools(all, new Set(["github_read", "calendar_read"])).map((tool) => tool.name),
    ).toEqual(["calendar_read", "github_read"]);
  });
});
