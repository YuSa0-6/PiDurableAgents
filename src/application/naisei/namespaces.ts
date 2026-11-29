import type { ChildBot } from "./child-bot";
import type { ParentBot } from "./parent-bot";

export function parentBots(env: Env): DurableObjectNamespace<ParentBot> {
  return env.PARENT_BOT as unknown as DurableObjectNamespace<ParentBot>;
}

export function childBots(env: Env): DurableObjectNamespace<ChildBot> {
  return env.CHILD_BOT as unknown as DurableObjectNamespace<ChildBot>;
}
