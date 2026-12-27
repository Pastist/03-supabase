// One-command local launch. Idempotent: every step is skipped when it is already done.
//   tunnel:  brings the CloudPub endpoint of the local API online and keeps it running in the background
//   env:     PUBLIC_URL in the env file follows the tunnel address
//   stack:   started if down, restarted only when the env file changed (or with --restart)
//   webhook: registered only when the tunnel address changed
// CloudPub is driven by running the `clo` binary through Deno.Command and the local webhook is called
// through fetch, so the CloudPub and webhook subcommands need no shell and work on Windows and POSIX.
// The only shell left is spawnTunnel(), which redirects the tunnel log and detaches the process:
// cmd on Windows, sh on POSIX (a separate concern that still needs a run on Linux and macOS).
// The tasks in supabase/deno.json wrap the subcommands of this script:
//   tunnel       serve the CloudPub endpoint in the foreground (dev:tunnel)
//   tunnel-stop  take the endpoint offline (dev:tunnel:stop)
//   webhook      call the local set-webhook function (dev:webhook)
// Usage: deno task dev:start [--restart] [--no-webhook]
//        deno run -A scripts/dev.ts <tunnel|tunnel-stop|webhook> (via the deno.json tasks)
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
const TUNNEL_URL = /https:\/\/[a-z0-9-]+\.cloudpub\.ru(?::\d+)?/;
const TUNNEL_TIMEOUT_MS = 30_000;
const STOP_WAIT_MS = 3_000;
const WEBHOOK_TIMEOUT_MS = 15_000;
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

async function readIfExists(file: string): Promise<string | null> {
    try {
        return await Deno.readTextFile(file);
    } catch (error) {
        if (error instanceof Deno.errors.NotFound) return null;
        throw error;
    }
}

interface TunnelEndpoint {
    online: boolean;
    guid: string;
    url: string | null;
}

// "clo ls" prints one line per endpoint and puts a progress line ending with \r in front of it, so the
// output is split on [\r\n]+ and the endpoint line is looked up among the lines, not at the start of
// the text. Real output captured on Windows (the progress line ends with \r):
//   "…Подключение к серверу…\roffline 4e419afb-dce9-468e-94d1-6510c238df3b [telegram-webhook]
//    http://localhost:54321 -> https://<host>.cloudpub.ru:443\n\n"
// The endpoint line itself:
//   online <guid> [telegram-webhook] http://localhost:54321 -> https://<host>.cloudpub.ru:443
const parseCloLs = (output: string): TunnelEndpoint | null => {
    const line = output
        .split(/[\r\n]+/)
        .map((candidate) => candidate.trim())
        .find((candidate) => candidate.includes(`[${ENDPOINT}]`));

    if (!line) {
        return null;
    }

    return {
        online: line.startsWith("online"),
        guid: line.split(/\s+/)[1] ?? "",
        url: line.match(TUNNEL_URL)?.[0] ?? null,
    };
};

const cloLs = async (): Promise<TunnelEndpoint | null> => {
    const {code, stdout, stderr} = await new Deno.Command("clo", {
        args: ["ls"],
        stdout: "piped",
        stderr: "piped",
    }).output();

    if (code !== 0) {
        throw new Error(`clo ls exited with code ${code}: ${decoder.decode(stderr).trim()}`);
    }

    return parseCloLs(decoder.decode(stdout));
};

async function readTunnel(): Promise<{online: boolean; url: string | null}> {
    const endpoint = await cloLs();
    return {
        online: endpoint?.online ?? false,
        url: endpoint?.url ?? null,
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

// Returns true when the file content actually changed; an appended key keeps the line ending of the file
async function setEnvValue(file: string, key: string, value: string): Promise<boolean> {
    const text = await Deno.readTextFile(file);
    const eol = text.includes("\r\n") ? "\r\n" : "\n";
    const line = `${key}=${value}`;
    // `$` in a multiline regex also matches before \r, so replacing a line keeps its CRLF ending
    const pattern = new RegExp(`^${key}=.*$`, "m");
    const updated = pattern.test(text) ? text.replace(pattern, line) : `${text.trimEnd()}${eol}${line}${eol}`;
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

interface WebhookReply {
    status: number; // 0 when there was no response at all
    text: string;
    body: {webhookUrl?: string; result?: {ok?: boolean; description?: string}; message?: string} | null;
    error?: string;
}

// Calls the local set-webhook function directly (no curl and no shell), the same call `dev:webhook` makes
async function invokeSetWebhook(): Promise<WebhookReply> {
    try {
        const response = await fetch(`${API_URL}/functions/v1/set-webhook`, {
            signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
        });
        const text = await response.text();
        let body: WebhookReply["body"] = null;

        try {
            body = JSON.parse(text);
        } catch {
            // A non-JSON body stays in `text` for the error message
        }

        return {status: response.status, text, body};
    } catch (error) {
        return {status: 0, text: "", body: null, error: error instanceof Error ? error.message : String(error)};
    }
}

// The function cold-starts and the tunnel needs a moment to route, so retry
async function registerWebhook(): Promise<void> {
    let lastError = "no response";
    for (let attempt = 1; attempt <= WEBHOOK_ATTEMPTS; attempt++) {
        const reply = await invokeSetWebhook();

        if (reply.body?.result?.ok) {
            console.log(`    registered: ${reply.body.webhookUrl}`);
            return;
        }

        lastError =
            reply.error ??
            reply.body?.result?.description ??
            reply.body?.message ??
            `unexpected response (HTTP ${reply.status}): ${reply.text.trim().slice(0, 120)}`;

        console.log(`    attempt ${attempt}/${WEBHOOK_ATTEMPTS} failed (${lastError}), retrying...`);
        await sleep(WEBHOOK_RETRY_DELAY_MS);
    }
    throw new Error(`Webhook was not registered: ${lastError}`);
}

// Serves the CloudPub endpoint in the foreground. `clo run` publishes the endpoint itself and keeps
// serving it, both for an offline endpoint and for an online one; `clo start <guid>` was observed to
// exit immediately on Windows (the endpoint returns to offline), so it is not used here
async function tunnelUp(): Promise<void> {
    const endpoint = await cloLs();

    if (!endpoint?.guid) {
        console.error("endpoint is not registered: run deno task dev:tunnel:register");
        Deno.exit(1);
    }

    const child = new Deno.Command("clo", {
        args: ["run"],
        stdin: "inherit",
        stdout: "inherit",
        stderr: "inherit",
    }).spawn();
    const {code} = await child.status;
    Deno.exit(code);
}

// Takes the endpoint offline. `clo stop` may keep running after it has done its work (observed on
// Windows: it prints «Сервис остановлен» and hangs), so the endpoint state from `clo ls` is the
// confirmation: only an endpoint that is really offline is reported as stopped
async function tunnelStop(): Promise<void> {
    const endpoint = await cloLs();

    if (!endpoint?.guid || !endpoint.online) {
        console.log("tunnel was not running");
        return;
    }

    const child = new Deno.Command("clo", {
        args: ["stop", endpoint.guid],
        stdin: "null",
        stdout: "null",
        stderr: "null",
    }).spawn();

    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        try {
            child.kill();
        } catch {
            // The process has already exited
        }
    }, STOP_WAIT_MS);

    const {code} = await child.status;
    clearTimeout(timer);

    if (!timedOut && code !== 0) {
        console.error(`clo stop exited with code ${code}`);
        Deno.exit(1);
    }

    if (await isEndpointOffline()) {
        console.log(`stopped: ${endpoint.guid}`);
        return;
    }

    console.error(
        `clo stop did not take the endpoint offline` +
            (timedOut ? ` (the process was killed after ${STOP_WAIT_MS / 1000}s)` : ""),
    );
    console.error("state: online");
    Deno.exit(1);
}

// The endpoint state is the source of truth: clo stop may report before the state is visible in clo ls
async function isEndpointOffline(attempts = 5): Promise<boolean> {
    for (let attempt = 1; attempt <= attempts; attempt++) {
        if (!(await cloLs())?.online) {
            return true;
        }
        if (attempt < attempts) await sleep(400);
    }
    return false;
}

// Calls the local set-webhook function: the response body goes to stdout, the reason for a failure to stderr
async function runSetWebhook(): Promise<void> {
    const reply = await invokeSetWebhook();

    if (reply.status === 0) {
        console.log("set-webhook: no response");
        console.error(`set-webhook request failed: ${reply.error ?? "unknown error"}`);
        Deno.exit(1);
    }

    console.log(reply.text);

    if (reply.status < 200 || reply.status >= 300 || reply.body?.result?.ok !== true) {
        const reason = reply.body?.result?.description ?? reply.body?.message ?? "unexpected response";
        console.error(`set-webhook failed: HTTP ${reply.status} — ${reason}`);
        Deno.exit(1);
    }
}

// The tasks run these subcommands; without a subcommand the script orchestrates the whole local launch
const subcommand = Deno.args[0]?.startsWith("--") ? undefined : Deno.args[0];

if (subcommand) {
    try {
        if (subcommand === "tunnel") {
            await tunnelUp();
        } else if (subcommand === "tunnel-stop") {
            await tunnelStop();
        } else if (subcommand === "webhook") {
            await runSetWebhook();
        } else {
            throw new Error(`Unknown command "${subcommand}". Expected: tunnel, tunnel-stop, webhook`);
        }
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        Deno.exit(1);
    }
    Deno.exit(0);
}

try {
    // A fresh clone has no supabase/functions/.env: report it before the tunnel is started
    if ((await readIfExists(ENV_FILE)) === null) {
        throw new Error(
            `Config file is missing: ${ENV_FILE}\nCopy supabase/functions/.env.example to supabase/functions/.env and fill in the development bot values.`,
        );
    }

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
