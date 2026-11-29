import { defineTool, type Extension, type ToolExecutionResult } from "@earendil-works/pi-durable";
import { num, obj, opt, str } from "@earendil-works/pi-schema";
import { visibleTools } from "../../../domain/naisei/bot";
import type { BotId, ToolName } from "../../../domain/naisei/grant";
import type { AuditLog, GrantReader } from "../../../usecase/ports/naisei-store";
import { authorizeTool } from "../../../usecase/naisei/authorize-tool";
import { sendEvent, type SendEventDeps } from "../../../usecase/send-event";
import { fail, guarded, ok } from "../../pi/extensions/tool-result";
import { fetchUpcoming, googleAccessToken, startOf, type GoogleSecrets } from "../google-calendar";
import { fetchInvolvedSince, fetchReviewRequests, isoSecondsAgo, repoName } from "../github-search";
import type { GitHubItem } from "../schemas";
import type { GatedTool } from "./approval-gate";

export type BotToolDeps = {
  readonly botId: BotId;
  readonly grants: GrantReader;
  readonly audit: AuditLog;
  readonly google: GoogleSecrets;
  readonly githubToken: string;
  readonly codingAgent: SendEventDeps;
};

export const TOOL_OF_GRANT: Record<ToolName, string> = {
  "calendar.read": "calendar_read",
  "github.read": "github_read",
  "github.requestDev": "github_request_dev",
};

export const GATED_TOOLS: readonly GatedTool[] = [
  { name: "calendar_read", grant: "calendar.read", scopeOf: () => "primary" },
  { name: "github_read", grant: "github.read", scopeOf: () => "@me" },
  {
    name: "github_request_dev",
    grant: "github.requestDev",
    scopeOf: (args) => (typeof args.repo === "string" ? args.repo : ""),
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

async function granted(
  deps: BotToolDeps,
  tool: ToolName,
  scope: string,
  run: () => Promise<ToolExecutionResult>,
): Promise<ToolExecutionResult> {
  const decision = await authorizeTool(deps, deps.botId, tool, scope, Date.now());
  if (!decision.allowed) return fail(`この Bot には ${tool}(${scope})の権限がありません。`);
  return guarded(run);
}

const line = (item: GitHubItem) => `- ${repoName(item)}: ${item.title} ${item.html_url}`;

export function botTools(deps: BotToolDeps) {
  return [
    defineTool({
      name: "calendar_read",
      description: "Google カレンダーのこれからの予定を読む。days は何日先まで(既定 1、最大 14)。",
      parameters: obj({ days: opt(num()) }),
      replay: "safe",
      execute: ({ days }) =>
        granted(deps, "calendar.read", "primary", async () => {
          const span = Math.min(Math.max(days ?? 1, 1), 14);
          const now = new Date();
          const token = await googleAccessToken(deps.google);
          const events = await fetchUpcoming(token, now, new Date(now.getTime() + span * DAY_MS));
          const lines = events.map((event) => `${startOf(event)} ${event.summary ?? "(無題)"}`);
          return ok(lines.length > 0 ? lines.join("\n") : "予定はありません。");
        }),
    }),
    defineTool({
      name: "github_read",
      description:
        "GitHub で自分が関わる Issue・PR の更新(sinceHours 時間以内、既定 24)と、自分へのレビュー依頼を読む。",
      parameters: obj({ sinceHours: opt(num()) }),
      replay: "safe",
      execute: ({ sinceHours }) =>
        granted(deps, "github.read", "@me", async () => {
          const since = isoSecondsAgo(Date.now(), (sinceHours ?? 24) * HOUR_MS);
          const [involved, reviews] = await Promise.all([
            fetchInvolvedSince(deps.githubToken, since),
            fetchReviewRequests(deps.githubToken),
          ]);
          return ok(
            [
              `レビュー依頼 ${reviews.length}件`,
              ...reviews.map(line),
              `更新 ${involved.length}件`,
              ...involved.map(line),
            ].join("\n"),
          );
        }),
    }),
    defineTool({
      name: "github_request_dev",
      description:
        "D1Agents に開発を依頼する(ブランチを切って PR を作る)。repo は owner/name。実行前に本人の承認が要る。",
      parameters: obj({ repo: str(), instruction: str() }),
      replay: "safe",
      execute: ({ repo, instruction }, api, context) =>
        granted(deps, "github.requestDev", repo, async () => {
          const requestId = await api.memo("requestId", crypto.randomUUID(), context);
          const { result } = await sendEvent(
            deps.codingAgent,
            {
              id: requestId,
              session: `naisei-${requestId}`,
              type: "dev-request",
              text: `対象リポジトリ: ${repo}\n依頼: ${instruction}`,
              wait: false,
            },
            "naisei-bot",
          );
          return ok(
            `D1Agents に依頼しました(session naisei-${requestId}、状態 ${result.status})。`,
          );
        }),
    }),
  ];
}

export function botToolsExtension(
  tools: ReturnType<typeof botTools>,
  extra: readonly ReturnType<typeof defineTool>[],
  allowed: ReadonlySet<string>,
): Extension {
  return {
    name: "naisei.tools",
    tools: visibleTools(
      [...tools, ...extra],
      new Set([...allowed, ...extra.map((tool) => tool.name)]),
    ),
  };
}
