import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import { chmodSync, lstatSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { connect, createServer, type Socket } from "node:net";
import { join } from "node:path";
import type { Readable } from "node:stream";
import { agentTimeoutCode, isReservedAgentCall } from "../protocol";
import type { agentToolResult } from "../tool-result";

const MAX_FRAME = 1024 * 1024;
const CALL_TIMEOUT = 40_000;
const MARKER = /^native-([0-9a-f]{24})\.ipc$/;
type Message = Record<string, unknown>;
type Reply = ReturnType<typeof agentToolResult> & { isError?: boolean };

function object(value: unknown): value is Message {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Both native messaging and the local pipe use a host-endian uint32 UTF-8
// byte count. Never accumulate an unbounded stream or allocate a claimed size
// until checking the header.
function frame(message: Message) {
  const text = JSON.stringify(message);
  const length = Buffer.byteLength(text);
  if (length > MAX_FRAME) throw new Error("INVALID_ARGUMENT: A native message cannot exceed 1 MiB.");
  return Buffer.concat([Buffer.from(new Uint32Array([length]).buffer), Buffer.from(text)]);
}

function parseMessage(decoder: TextDecoder, bytes: Buffer) {
  // JSON parse errors can include snippets of the application payload.
  try { return JSON.parse(decoder.decode(bytes)) as unknown; } catch { return undefined; }
}

async function* frames(stream: Readable) {
  const size = new Uint32Array(1);
  const header = Buffer.from(size.buffer);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let current = header;
  let used = 0;
  for await (const chunk of stream) {
    for (let offset = 0; offset < chunk.length;) {
      const count = chunk.copy(current, used, offset);
      offset += count;
      used += count;
      if (used < current.length) continue;
      used = 0;
      if (current === header) {
        if (!size[0] || size[0] > MAX_FRAME) throw new Error("Invalid native message size.");
        current = Buffer.alloc(size[0]);
      } else {
        const message = parseMessage(decoder, current);
        if (!object(message)) throw new Error("Invalid native message.");
        current = header;
        yield message;
      }
    }
  }
}

function privateDirectory(directory: string) {
  const stat = lstatSync(directory, { throwIfNoEntry: false });
  if (!stat?.isDirectory() || (process.getuid && (stat.uid !== process.getuid() || stat.mode & 0o077))) {
    throw new Error("ACCESS_REVOKED: Run Workbench setup with a private user directory.");
  }
}

function endpoint(directory: string, id: string) {
  if (process.platform === "win32") return `\\\\.\\pipe\\lightstreamer-workbench-${id}`;
  const path = join(directory, id);
  // Darwin limits UNIX socket names to 103 bytes. The fallback also requires
  // the private registry key and uses a random, owner-only socket.
  return Buffer.byteLength(path) <= 103 ? path : `/tmp/lsew-${id}.sock`;
}

function remove(path: string) {
  try { unlinkSync(path); } catch { /* Another process can reap stale records. */ }
}

// Pipe names can be enumerated on Windows. Authenticate BOTH peers before
// sending a request. Each peer supplies a fresh nonce, never the private key.
function proof(secret: string, role: string, id: string, nonce: string) {
  return createHmac("sha256", secret).update(JSON.stringify([role, id, nonce])).digest("hex");
}
function authentic(actual: unknown, expected: string) {
  return typeof actual === "string" && /^[a-f0-9]{64}$/.test(actual) && timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

/** One native host per browser connection. Each authenticated pipe carries
 * exactly one call. Closing it cancels that call without touching siblings. */
export async function runNative(directory: string, validateCaller: () => void = () => {}): Promise<void> {
  privateDirectory(directory);
  const instance = randomBytes(12).toString("hex");
  const secret = randomBytes(32).toString("hex");
  const path = endpoint(directory, instance);
  const marker = join(directory, `native-${instance}.ipc`);
  const sockets = new Set<Socket>();
  const pending = new Map<string, Socket>();
  const stop = () => process.stdin.destroy();
  let retired = false;

  // Uninstalling or changing the registered extension must also retire an
  // existing host. Check at discovery and after waiting for the actual call.
  function registered() {
    if (retired) return false;
    try {
      validateCaller();
      return true;
    } catch {
      retired = true;
      stop();
      return false;
    }
  }

  async function relay(socket: Socket) {
    const id = randomUUID();
    socket.setTimeout(5000, () => socket.destroy());
    const incoming = frames(socket);
    socket.write(frame({ id }));
    const hello = (await incoming.next()).value;
    if (!hello || typeof hello.nonce !== "string" || !authentic(hello.proof, proof(secret, "client", id, hello.nonce))) return;
    if (!registered()) return;
    socket.write(frame({ proof: proof(secret, "host", id, hello.nonce) }));
    const call = (await incoming.next()).value;
    if (!call || call.type !== "call" || call.id !== id || typeof call.name !== "string" || !object(call.args)) return;
    const packet = frame({ type: "call", id, name: call.name, args: call.args });
    if (process.stdout.writableLength > 4 * MAX_FRAME || !registered()) return;
    socket.setTimeout(CALL_TIMEOUT);
    pending.set(id, socket);
    try {
      process.stdout.write(packet);
      await incoming.next();
    } finally {
      if (pending.delete(id)) process.stdout.write(frame({ type: "cancel", id }));
    }
  }

  const server = createServer(socket => {
    sockets.add(socket);
    socket.on("error", () => socket.destroy());
    void relay(socket).catch(() => { /* Discard this malformed or disconnected peer only. */ }).finally(() => {
      sockets.delete(socket);
      socket.destroy();
    });
  });
  server.maxConnections = 80;
  server.listen(path);
  await once(server, "listening");
  process.stdout.on("error", stop);
  server.on("error", stop);
  process.once("SIGTERM", stop);
  try {
    if (process.platform !== "win32") chmodSync(path, 0o600);
    writeFileSync(marker + ".tmp", secret, { mode: 0o600, flag: "wx" });
    renameSync(marker + ".tmp", marker);
    process.stdout.write(frame({ type: "ready" }));
    for await (const message of frames(process.stdin)) {
      if (typeof message.id !== "string") continue;
      const socket = pending.get(message.id);
      if (!socket) continue; // late reply to a cancelled call
      pending.delete(message.id);
      socket.end(frame(message));
    }
  } catch (error) {
    if (!retired) throw error;
  } finally {
    remove(marker);
    server.close();
    pending.clear();
    for (const socket of sockets) socket.destroy();
    process.off("SIGTERM", stop);
  }
}

async function selectHost(directory: string, signal: AbortSignal, sockets: Set<Socket>, pruneStale: boolean) {
  privateDirectory(directory);
  let selected;
  for (const entry of readdirSync(directory)) {
    signal.throwIfAborted();
    const instance = MARKER.exec(entry)?.[1];
    if (!instance) continue;
    const marker = join(directory, entry);
    const stat = lstatSync(marker, { throwIfNoEntry: false });
    if (!stat) continue;
    if (!stat.isFile() || stat.nlink !== 1 || stat.size !== 64 ||
        (process.getuid && (stat.uid !== process.getuid() || stat.mode & 0o077))) {
      throw new Error("Invalid host registration.");
    }
    const path = endpoint(directory, instance);
    const socket = connect({ path });
    sockets.add(socket);
    const abort = () => socket.destroy();
    signal.addEventListener("abort", abort, { once: true });
    socket.once("close", () => signal.removeEventListener("abort", abort));
    socket.on("error", abort);
    try {
      await once(socket, "connect", { signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]) });
    } catch (error) {
      if (!["ENOENT", "ECONNREFUSED"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
      if (!pruneStale) continue;
      remove(marker);
      if (process.getuid) {
        const stale = lstatSync(path, { throwIfNoEntry: false });
        if (stale?.isSocket() && stale.uid === process.getuid()) remove(path);
      }
      continue;
    }
    socket.setTimeout(3000, abort);
    const incoming = frames(socket);
    const id = (await incoming.next()).value?.id;
    const nonce = randomUUID();
    const secret = readFileSync(marker, "utf8");
    if (typeof id !== "string" || !/^[0-9a-f]{64}$/.test(secret)) throw new Error("Invalid host.");
    socket.write(frame({ nonce, proof: proof(secret, "client", id, nonce) }));
    const response = (await incoming.next()).value;
    if (!authentic(response?.proof, proof(secret, "host", id, nonce))) throw new Error("Invalid host.");
    if (selected) throw new Error("ACCESS_REVOKED: Multiple Workbench profiles are connected. Leave only the intended profile connected.");
    selected = { instance, id, socket, incoming };
  }
  if (!selected) throw new Error("ACCESS_REVOKED: No connected Workbench host. Check setup and open the extension icon in the intended browser.");
  return selected;
}

/** An MCP client cannot silently move tab IDs between browser profiles. */
export function createTransport(directory: string, { pruneStale = true } = {}) {
  const regular = new Set<AbortController>();
  const urgent = new Set<AbortController>();
  let pinned: string | undefined;
  let closed = false;
  async function call(name: string, args: Message, signal: AbortSignal): Promise<Reply> {
    if (closed) throw new Error("ACCESS_REVOKED: Workbench transport closed.");
    const reserved = isReservedAgentCall(name, args) || name === "stop_session";
    const active = reserved ? urgent : regular;
    if (active.size >= (reserved ? 8 : 64)) throw new Error("REQUEST_CAPACITY: Too many pending Workbench calls.");
    const controller = new AbortController();
    const cancelled = AbortSignal.any([signal, controller.signal, AbortSignal.timeout(CALL_TIMEOUT)]);
    active.add(controller);
    const sockets = new Set<Socket>();
    let dispatched = false;
    try {
      cancelled.throwIfAborted();
      const host = await selectHost(directory, cancelled, sockets, pruneStale);
      cancelled.throwIfAborted();
      if (pinned && host.instance !== pinned && name !== "list_authorized_tabs") {
        throw new Error("ACCESS_REVOKED: Browser connection changed. Reconnect with list_authorized_tabs and verify the tab and origin again.");
      }
      const packet = frame({ type: "call", id: host.id, name, args });
      pinned ??= host.instance;
      host.socket.setTimeout(CALL_TIMEOUT);
      dispatched = true;
      host.socket.write(packet);
      const result = (await host.incoming.next()).value;
      const reply = result?.reply;
      if (result?.id !== host.id || result.type !== "result" || !object(reply) ||
          !Array.isArray(reply.content) || !object(reply.structuredContent)) throw new Error("Invalid reply.");
      if (name === "list_authorized_tabs" && !reply.isError && !reply.structuredContent.error) pinned = host.instance;
      return reply as Reply;
    } catch (error) {
      if (dispatched) {
        const code = agentTimeoutCode(name, args);
        const cancel = signal.aborted && code === "QUERY_FAILED";
        throw new Error(`${cancel ? "QUERY_CANCELLED" : code}: Workbench call ${signal.aborted ? "cancelled" : "lost its reply"}. Outcome unknown. Inspect the existing requestId before any further execution. Do not retry automatically.`, { cause: error });
      }
      if (cancelled.aborted) throw new Error("QUERY_CANCELLED: Workbench call cancelled before dispatch.", { cause: error });
      if (error instanceof Error && /^(ACCESS_REVOKED|INVALID_ARGUMENT):/.test(error.message)) throw error;
      throw new Error("ACCESS_REVOKED: Could not verify the Workbench host. Check setup and reconnect.", { cause: error });
    } finally {
      active.delete(controller);
      for (const socket of sockets) socket.destroy();
    }
  }
  return {
    call,
    close() {
      closed = true;
      for (const controller of [...urgent, ...regular]) controller.abort();
    }
  };
}
