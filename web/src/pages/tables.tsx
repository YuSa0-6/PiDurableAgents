import { createMemo, For, Loading } from "solid-js";
import * as v from "valibot";
import { api } from "../lib/agent";

const Rows = v.array(v.record(v.string(), v.unknown()));

const cell = (value: unknown) =>
  typeof value === "string" ? value : (JSON.stringify(value) ?? "");

function JsonTable(props: { title: string; path: string }) {
  const rows = createMemo(() => api(Rows, props.path));
  const columns = () => Object.keys(rows()[0] ?? {});
  return (
    <main class="mx-auto max-w-4xl p-4">
      <h1 class="mb-2 text-lg font-bold">{props.title}</h1>
      <Loading fallback={<p class="text-sm text-gray-500">読み込み中</p>}>
        <table class="w-full text-sm">
          <thead>
            <tr>
              <For each={columns()}>
                {(column) => <th class="border-b p-1 text-left">{column}</th>}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={rows()}>
              {(row) => (
                <tr>
                  <For each={columns()}>
                    {(column) => <td class="border-b p-1">{cell(row[column])}</td>}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </Loading>
    </main>
  );
}

export const Bots = () => <JsonTable title="Bot 一覧" path="/bots" />;
export const Grants = () => <JsonTable title="ParentBot の grants" path="/grants/bot_parent" />;
export const Audit = () => <JsonTable title="監査ログ" path="/audit" />;
