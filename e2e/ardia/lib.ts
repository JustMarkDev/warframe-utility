import { spawnSync } from "node:child_process";

export type Context = {
  base: string;
  harness: string;
  session: string;
};

export type Smoke = {
  name: string;
  path: (context: Context) => string;
  script: (context: Context) => string;
};

// Ardia is Mac-only today. The suite drives a running Vite dev server through
// `ardia browse`, so no Playwright or browser download is involved.
export function makeContext(): Context {
  return {
    base: (process.env.WARFRAME_E2E_BASE_URL ?? "http://localhost:1420").replace(/\/$/, ""),
    harness: process.env.WARFRAME_E2E_HARNESS ?? "/e2e/ardia/harness.html",
    session: process.env.WARFRAME_E2E_SESSION ?? `warframe-e2e-${process.pid}`,
  };
}

// Emits the shared page-level assertions every smoke starts with. The caller
// waits for the app to finish its first render before this runs.
export function expectations(label: string, wants: ReadonlyArray<string>): string {
  return `
const body = await page.text();
const url = await page.url();
const title = await page.title();
const wants = ${JSON.stringify(wants)};
for (const want of wants) {
  if (!body.toLowerCase().includes(want.toLowerCase()))
    throw new Error(${JSON.stringify(label)} + ': expected page text to contain ' + JSON.stringify(want) + '; url=' + url + ' title=' + title);
}
`;
}

export function ardia(): string {
  const found = process.env.ARDIA_BIN ?? Bun.which("ardia");
  if (!found) {
    throw new Error(
      "ardia is not on PATH. Install the Ardia Command Line plugin, or set ARDIA_BIN.",
    );
  }
  return found;
}

function run(
  args: ReadonlyArray<string>,
  input?: string,
): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(ardia(), ["browse", ...args], {
    input,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

export function open(context: Context, path: string) {
  const result = run([
    "open",
    `${context.base}${path}`,
    "--no-changes",
    "--session",
    context.session,
  ]);
  if (result.status !== 0) {
    throw new Error(
      `ardia browse open ${path} failed (${result.status}): ${result.stderr || result.stdout}`,
    );
  }
}

export function script(context: Context, body: string) {
  const result = run(["script", "--session", context.session, "--timeout", "120s"], body);
  if (result.status !== 0) {
    throw new Error(
      `ardia browse script failed (${result.status}): ${result.stderr || result.stdout}`,
    );
  }
  if (result.stdout.trim()) process.stdout.write(`${result.stdout.trim()}\n`);
}

export function close(context: Context) {
  const result = run(["close", "--session", context.session]);
  if (result.status !== 0) {
    process.stderr.write(
      `ardia browse close failed (${result.status}): ${result.stderr || result.stdout}\n`,
    );
  }
}

export function smoke(item: Smoke, context: Context): { name: string; url: string } {
  open(context, item.path(context));
  script(context, item.script(context));
  return { name: item.name, url: `${context.base}${item.path(context)}` };
}
