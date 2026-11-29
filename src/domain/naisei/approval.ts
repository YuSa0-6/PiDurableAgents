export type ApprovalStatus = "pending" | "approved" | "rejected" | "expired";

export type ApprovalRow = {
  readonly id: string;
  readonly botId: string;
  readonly tool: string;
  readonly input: unknown;
  readonly taskId: number;
  readonly status: ApprovalStatus;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly decidedAt: number | null;
};

export const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

export function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  const record = value as Record<string, unknown>;
  const fields = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`);
  return `{${fields.join(",")}}`;
}

export function approvalSubject(tool: string, args: unknown): string {
  return `${tool}\n${stableJson(args)}`;
}

export type Decision =
  | { readonly kind: "decided"; readonly row: ApprovalRow }
  | { readonly kind: "ignored"; readonly reason: string };

export function decide(row: ApprovalRow, allow: boolean, now: number): Decision {
  if (row.status !== "pending") return { kind: "ignored", reason: `already ${row.status}` };
  if (now >= row.expiresAt) {
    return { kind: "decided", row: { ...row, status: "expired", decidedAt: now } };
  }
  return {
    kind: "decided",
    row: { ...row, status: allow ? "approved" : "rejected", decidedAt: now },
  };
}
