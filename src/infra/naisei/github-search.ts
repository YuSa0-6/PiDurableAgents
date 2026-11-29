import * as v from "valibot";
import { GitHubSearch, type GitHubItem } from "./schemas";

async function search(token: string, q: string): Promise<GitHubItem[]> {
  const response = await fetch(
    `https://api.github.com/search/issues?${new URLSearchParams({ q, per_page: "30" })}`,
    {
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "naisei-bot",
      },
    },
  );
  if (!response.ok) throw new Error(`GitHub search: ${response.status} ${await response.text()}`);
  return v.parse(GitHubSearch, await response.json()).items;
}

export function fetchInvolvedSince(token: string, sinceIso: string): Promise<GitHubItem[]> {
  return search(token, `involves:@me updated:>=${sinceIso}`);
}

export function fetchReviewRequests(token: string): Promise<GitHubItem[]> {
  return search(token, "is:open is:pr review-requested:@me");
}

export function repoName(item: GitHubItem): string {
  return item.repository_url.replace("https://api.github.com/repos/", "");
}

export function isoSecondsAgo(now: number, ms: number): string {
  return `${new Date(now - ms).toISOString().slice(0, 19)}Z`;
}
