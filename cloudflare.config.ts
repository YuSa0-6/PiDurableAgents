import { bindings, defineConfig, defineContainer, exports, triggers } from "cf/config";
import * as entrypoint from "./src/application/worker.ts" with { type: "cf-worker" };

const WORKER_NAME = "d1agents-pi-durable";

const sandbox = defineContainer({
  name: "d1agents-sandbox",
  image: { dockerfile: "./sandbox/Dockerfile" },
  instanceType: "basic",
  maxInstances: 3,
  ssh: { enabled: false },
});

export default defineConfig({
  containers: [sandbox],
  worker: {
    name: WORKER_NAME,
    compatibilityDate: "2026-11-05",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint,
    observability: {
      enabled: true,
    },
    assets: { notFoundHandling: "single-page-application", runWorkerFirst: true },
    triggers: [triggers.scheduled({ schedule: "0 * * * *" })],
    exports: {
      PiAgent: exports.durableObject({ storage: "sqlite" }),
      Sandbox: exports.durableObject({ storage: "sqlite", container: sandbox }),
      ParentBot: exports.durableObject({ storage: "sqlite" }),
      ChildBot: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      ACCOUNT_ID: bindings.text("7beca1669580a2216d1e5b0bc3c346f8"),
      AI_GATEWAY_ID: bindings.text("d1agents"),
      AI: bindings.ai({
        dev: {
          remote: true,
        },
      }),
      LOADER: bindings.workerLoader(),
      ASSETS: bindings.assets(),
      PARENT_BOT: bindings.durableObject({ worker: WORKER_NAME, exportName: "ParentBot" }),
      CHILD_BOT: bindings.durableObject({ worker: WORKER_NAME, exportName: "ChildBot" }),
      DB: bindings.d1({ name: "naisei-bot" }),
      SKILLS_BUCKET: bindings.r2({ name: "naisei-bot-skills" }),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      GOOGLE_REFRESH_TOKEN: bindings.secret(),
      GITHUB_TOKEN: bindings.secret(),
      ACCESS_TEAM_DOMAIN: bindings.secret(),
      ACCESS_AUD: bindings.secret(),
      ARTIFACTS: bindings.artifacts({
        namespace: "d1agents",
        dev: {
          remote: true,
        },
      }),
    },
  },
});
