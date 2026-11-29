import { createSignal, For, onSettled } from "solid-js";
import type { ApprovalRow } from "../../../src/domain/naisei/approval";
import { connectParentBot } from "../lib/agent";

export default function Approvals() {
  const [items, setItems] = createSignal<readonly ApprovalRow[]>([]);
  const bot = connectParentBot((message) => {
    if (message.type === "approvals") setItems(message.items);
  });
  onSettled(() => () => bot.close());

  return (
    <main class="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      <h1 class="text-lg font-bold">承認</h1>
      <For each={items()}>
        {(approval) => (
          <section class="rounded border p-3">
            <p class="font-mono text-sm">{approval.tool}</p>
            <pre class="whitespace-pre-wrap text-sm">{JSON.stringify(approval.input, null, 2)}</pre>
            <p class="text-xs text-gray-500">{approval.status}</p>
            {approval.status === "pending" && (
              <div class="mt-2 flex gap-2">
                <button
                  class="rounded bg-black px-3 py-1 text-white"
                  onClick={() => bot.decide(approval.id, true)}
                >
                  承認
                </button>
                <button
                  class="rounded border px-3 py-1"
                  onClick={() => bot.decide(approval.id, false)}
                >
                  却下
                </button>
              </div>
            )}
          </section>
        )}
      </For>
    </main>
  );
}
