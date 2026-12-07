import { catalog } from "./catalog";
import { dashboard } from "./dashboard";
import { ardia, close, makeContext, smoke } from "./lib";
import { publish } from "./publish";
import type { Smoke } from "./lib";

// Ardia UI smoke suite. Start the dev server first, then run the suite:
//
//   bun run dev
//   bun run test:e2e
//   WARFRAME_E2E_BASE_URL=http://localhost:1420 bun run test:e2e
//   bun run e2e/ardia/index.ts dashboard catalog     # pick smokes
//
// The suite opens e2e/ardia/harness.html, which installs a small Tauri IPC mock
// and then loads the real React app, so it exercises the actual dashboard
// without touching warframe.market. Requires Ardia and its Command Line plugin,
// and only runs on macOS for now.

const all: ReadonlyArray<Smoke> = [dashboard, catalog, publish];

const wanted = new Set(process.argv.slice(2));
const picked = wanted.size ? all.filter((item) => wanted.has(item.name)) : all;
if (wanted.size && picked.length !== wanted.size) {
  const known = new Set(all.map((item) => item.name));
  const unknown = [...wanted].filter((name) => !known.has(name));
  throw new Error(`Unknown smoke(s): ${unknown.join(", ")}`);
}

const ctx = makeContext();
const harnessUrl = `${ctx.base}${ctx.harness}`;
try {
  const response = await fetch(harnessUrl, { signal: AbortSignal.timeout(5_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
} catch (error) {
  const reason = error instanceof Error ? error.message : String(error);
  throw new Error(
    `Cannot reach ${harnessUrl} (${reason}). Start the Vite dev server with \`bun run dev\` first.`,
  );
}

try {
  ardia();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}

const done: Array<{ name: string; url: string }> = [];
let failed = false;
try {
  for (const item of picked) {
    const path = item.path(ctx);
    process.stdout.write(`\n${item.name}: ${ctx.base}${path}\n`);
    try {
      done.push(smoke(item, ctx));
      process.stdout.write(`${item.name}: ok\n`);
    } catch (error) {
      failed = true;
      process.stderr.write(
        `${item.name}: FAIL ${error instanceof Error ? error.message : String(error)}\n`,
      );
    }
  }
} finally {
  close(ctx);
}

if (failed) process.exit(1);
process.stdout.write(`\n${done.length}/${picked.length} smokes passed\n`);
