import type { ConversationView } from "@earendil-works/pi-durable";
import { createSignal, For, onSettled, Show } from "solid-js";
import { connectParentBot } from "../lib/agent";

type Bubble = { id: string; role: "user" | "assistant"; text: string };

type Entry = ConversationView["entries"][number];
type ModelMessage = NonNullable<Entry["model"]>[number];

function textOf(message: ModelMessage): string {
  if (typeof message.content === "string") return message.content;
  return message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
}

function bubblesOf(entry: Entry): Bubble[] {
  return (entry.model ?? []).flatMap((message, index): Bubble[] => {
    if (message.role !== "user" && message.role !== "assistant") return [];
    const text = textOf(message);
    return text ? [{ id: `${entry.id}-${index}`, role: message.role, text }] : [];
  });
}

function toBubbles(view: unknown): Bubble[] {
  const entries = (view as Partial<ConversationView> | null)?.entries;
  return Array.isArray(entries) ? (entries as Entry[]).flatMap(bubblesOf) : [];
}

export default function Chat() {
  const [bubbles, setBubbles] = createSignal<Bubble[]>([]);
  const [notice, setNotice] = createSignal("");
  const [draft, setDraft] = createSignal("");
  const bot = connectParentBot((message) => {
    if (message.type === "view") setBubbles(toBubbles(message.view));
    if (message.type === "notice") setNotice(message.text);
  });
  onSettled(() => () => bot.close());

  const send = (event: SubmitEvent) => {
    event.preventDefault();
    const text = draft().trim();
    if (!text) return;
    bot.prompt(text);
    setDraft("");
  };

  return (
    <main class="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      <Show when={notice()}>
        <p class="rounded bg-amber-100 p-2 text-sm">{notice()}</p>
      </Show>
      <For each={bubbles()}>
        {(bubble) => (
          <p
            class={
              bubble.role === "user"
                ? "self-end rounded bg-blue-100 p-2"
                : "rounded bg-gray-100 p-2"
            }
          >
            {bubble.text}
          </p>
        )}
      </For>
      <form onSubmit={send} class="flex gap-2">
        <input
          class="flex-1 rounded border p-2"
          value={draft()}
          onInput={(event) => setDraft(event.currentTarget.value)}
          placeholder="話しかける"
        />
        <button class="rounded bg-black px-4 text-white">送る</button>
      </form>
    </main>
  );
}
