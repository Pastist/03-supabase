// One-command local launch. Idempotent: every step is skipped when it is already done.
//   tunnel:  brings the CloudPub endpoint of the local API online and keeps it running in the background
//   env:     PUBLIC_URL in the env file follows the tunnel address
//   stack:   started if down, restarted only when the env file changed (or with --restart)
//   webhook: registered only when the tunnel address changed
// Only orchestrates the tasks from supabase/deno.json (dev:tunnel, dev:tunnel:ls, dev:tunnel:register,
// dev:stack:down, dev:up, dev:webhook): commands and flags live there.
// Usage: deno task dev:start [--restart] [--no-webhook]
// Paths are resolved from this file, so the script runs from any directory.

import {join} from "node:path";

const ROOT = join(import.meta.dirname!, ".."); // the folder that holds scripts/ and supabase/
const TASKS_DIR = join(ROOT, "supabase"); // deno.json with the dev:* tasks lives here
const ENV_FILE = join(TASKS_DIR, "functions", ".env");
const STATE_DIR = join(TASKS_DIR, ".temp");
const TUNNEL_LOG = join(STATE_DIR, "tunnel.log");
const WEBHOOK_STATE = join(STATE_DIR, "webhook-url");
const API_URL = "http://127.0.0.1:54321";
const ENDPOINT = "telegram-webhook";
// "clo ls" prints one line per endpoint:
//   online <guid> [telegram-webhook] http://localhost:54321 -> https://<host>.cloudpub.ru:443
const TUNNEL_URL = /https:\/\/[a-z0-9-]+\.cloudpub\.ru(?::\d+)?/;
const TUNNEL_TIMEOUT_MS = 30_000;
const WEBHOOK_ATTEMPTS = 15;
const WEBHOOK_RETRY_DELAY_MS = 3_000;

const forceRestart = Deno.args.includes("--restart");
const skipWebhook = Deno.args.includes("--no-webhook");

const decoder = new TextDecoder();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Every CloudPub call is a task, so the shell syntax stays in supabase/deno.json
async function runTask(task: string): Promise<void> {
    const child = new Deno.Command("deno", {
        args: ["task", "--cwd", TASKS_DIR, task],
        stdout: "inherit",
        stderr: "inherit",
    }).spawn();
    const {code} = await child.status;
    if (code !== 0) {
        throw new Error(`Task "${task}" exited with code ${code}`);
    }
}

async function captureTask(task: string): Promise<string> {
    const {code, stdout, stderr} = await new Deno.Command("deno", {
        args: ["task", "--cwd", TASKS_DIR, task],
        stdout: "piped",
        stderr: "piped",
    }).output();
    if (code !== 0) {
        throw new Error(`Task "${task}" exited with code ${code}: ${decoder.decode(stderr).trim()}`);
    }
    return decoder.decode(stdout);
}

async function readIfExists(file: string): Promise<string | null> {
    try {
        return await Deno.readTextFile(file);
    } catch (error) {
        if (error instanceof Deno.errors.NotFound) return null;
        throw error;
    }
}

async function readTunnel(): Promise<{online: boolean; url: string | null}> {
    const output = await captureTask("dev:tunnel:ls");
    const line = output.split("\n").find((candidate) => candidate.includes(`[${ENDPOINT}]`))?.trim() ?? "";
    return {
        online: line.startsWith("online"),
        url: line.match(TUNNEL_URL)?.[0] ?? null,
    };
}

// The tunnel runs detached (output in a log file) so it survives this script and a closed terminal.
// Deno cannot hand an open file to a child process, so the output redirection is done by the system shell
function spawnTunnel(): Deno.ChildProcess {
    const stdio = {stdin: "null", stdout: "null", stderr: "null"} as const;

    if (Deno.build.os === "windows") {
        // Paths are quoted so spaces survive; windowsRawArguments keeps Deno from escaping those quotes
        // as \" — cmd does not understand that escaping, and the outer quotes are stripped by cmd /s
        const command = `deno task --cwd "${TASKS_DIR}" dev:tunnel > "${TUNNEL_LOG}" 2>&1`;
        return new Deno.Command("cmd", {
            args: ["/d", "/s", "/c", `"${command}"`],
            windowsRawArguments: true,
            ...stdio,
        }).spawn();
    }

    const command = `deno task --cwd '${TASKS_DIR}' dev:tunnel > '${TUNNEL_LOG}' 2>&1 &`;
    return new Deno.Command("sh", {args: ["-c", command], ...stdio}).spawn();
}

// CloudPub keeps the endpoint address between runs, so a running tunnel is simply reused
async function startTunnel(): Promise<string> {
    if (!(await readTunnel()).url) {
        console.log("    no endpoint yet, registering it...");
        await runTask("dev:tunnel:register");
    }

    const child = spawnTunnel();

    let exitCode: number | null = null;
    child.status.then(({code}) => exitCode = code);

    const deadline = Date.now() + TUNNEL_TIMEOUT_MS;
    while (Date.now() < deadline) {
        await sleep(500);
        const {online, url} = await readTunnel();
        if (online && url) {
            child.unref();
            return url;
        }
        if (exitCode !== null && exitCode !== 0) {
            const tail = (await readIfExists(TUNNEL_LOG) ?? "").trim().split("\n").slice(-3).join("\n");
            throw new Error(`dev:tunnel exited with code ${exitCode} before the endpoint came online:\n${tail}`);
        }
    }
    throw new Error(`The endpoint did not come online in ${TUNNEL_TIMEOUT_MS / 1000}s, see ${TUNNEL_LOG}`);
}

// Returns true when the file content actually changed
async function setEnvValue(file: string, key: string, value: string): Promise<boolean> {
    const text = await Deno.readTextFile(file);
    const line = `${key}=${value}`;
    const pattern = new RegExp(`^${key}=.*$`, "m");
    const updated = pattern.test(text) ? text.replace(pattern, line) : `${text.trimEnd()}\n${line}\n`;
    if (updated === text) return false;
    await Deno.writeTextFile(file, updated);
    return true;
}

async function isStackUp(): Promise<boolean> {
    try {
        await fetch(API_URL, {signal: AbortSignal.timeout(2_000)});
        return true;
    } catch {
        return false;
    }
}

// The function cold-starts and the tunnel needs a moment to route, so retry
async function registerWebhook(): Promise<void> {
    let lastError = "no response";
    for (let attempt = 1; attempt <= WEBHOOK_ATTEMPTS; attempt++) {
        try {
            const raw = await captureTask("dev:webhook");
            const body = raw.includes("{") ? JSON.parse(raw.slice(raw.indexOf("{"))) : null;
            if (body?.result?.ok) {
                console.log(`    registered: ${body.webhookUrl}`);
                return;
            }
            lastError = body?.result?.description ?? body?.message ?? `unexpected response: ${raw.trim().slice(0, 120)}`;
        } catch (error) {
            lastError = String(error);
        }
        console.log(`    attempt ${attempt}/${WEBHOOK_ATTEMPTS} failed (${lastError}), retrying...`);
        await sleep(WEBHOOK_RETRY_DELAY_MS);
    }
    throw new Error(`Webhook was not registered: ${lastError}`);
}

try {
    await Deno.mkdir(STATE_DIR, {recursive: true});

    console.log("1/4 Tunnel...");
    let tunnel = await readTunnel();
    if (tunnel.online && tunnel.url) {
        console.log(`    reusing ${tunnel.url}`);
    } else {
        console.log("    bringing the CloudPub endpoint online...");
        tunnel = {online: true, url: await startTunnel()};
        console.log(`    ${tunnel.url}`);
    }
    const tunnelUrl = tunnel.url as string;

    console.log("2/4 PUBLIC_URL in supabase/functions/.env...");
    const envChanged = await setEnvValue(ENV_FILE, "PUBLIC_URL", tunnelUrl);
    console.log(envChanged ? "    updated" : "    already up to date");

    console.log("3/4 Supabase stack...");
    const stackUp = await isStackUp();
    if (stackUp && !envChanged && !forceRestart) {
        console.log("    already running, nothing to restart");
    } else {
        // The env file is read only when the Edge Runtime container is created
        if (stackUp) await runTask("dev:stack:down");
        await runTask("dev:up");
    }

    console.log("4/4 Telegram webhook...");
    const registeredUrl = (await readIfExists(WEBHOOK_STATE))?.trim();
    if (skipWebhook) {
        console.log("    skipped (--no-webhook)");
    } else if (registeredUrl === tunnelUrl) {
        console.log("    already registered for this tunnel");
    } else {
        await registerWebhook();
        await Deno.writeTextFile(WEBHOOK_STATE, tunnelUrl);
    }
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    Deno.exit(1);
}

console.log("\nReady. The tunnel keeps running in the background.");
console.log("Stop the stack and the tunnel with: deno task dev:down (in supabase/)");
