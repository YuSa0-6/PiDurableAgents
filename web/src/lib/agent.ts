import { AgentClient } from "agents/client";
import * as v from "valibot";
import { type ClientMessage, ServerMessage } from "../../../src/infra/naisei/schemas";

export function connectParentBot(onMessage: (message: ServerMessage) => void) {
  const client = new AgentClient({ agent: "ParentBot", name: "bot_parent", host: location.host });
  client.addEventListener("message", (event: MessageEvent) => {
    let data: unknown;
    try {
      data = JSON.parse(String(event.data));
    } catch {
      return;
    }
    const parsed = v.safeParse(ServerMessage, data);
    if (parsed.success) onMessage(parsed.output);
  });
  const send = (message: ClientMessage) => client.send(JSON.stringify(message));
  return {
    prompt: (text: string) =>
      send({ type: "prompt", text, operationId: `op_${crypto.randomUUID()}` }),
    decide: (id: string, allow: boolean, note?: string) =>
      send({ type: "decide", id, allow, note }),
    close: () => client.close(),
  };
}

export async function api<S extends v.GenericSchema>(
  schema: S,
  path: string,
): Promise<v.InferOutput<S>> {
  const response = await fetch(`/naisei/api${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return v.parse(schema, await response.json());
}
