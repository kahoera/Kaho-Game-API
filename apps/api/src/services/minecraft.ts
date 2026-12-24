import net from 'node:net';
import { lookup, resolveSrv } from 'node:dns/promises';
import ipaddr from 'ipaddr.js';

export class MinecraftQueryError extends Error {
  constructor(message: string, public readonly code = 'MINECRAFT_QUERY_FAILED', public readonly statusCode = 502) {
    super(message);
  }
}

type ResolvedTarget = { address: string; family: number; host: string; handshakeHost: string; port: number };
type JavaStatus = {
  edition: 'java'; online: true; host: string; port: number;
  version: { name: string; protocol: number | null };
  players: { online: number; max: number };
  motd: string; latency: number;
};

function isPublicAddress(address: string) {
  try {
    const parsed = ipaddr.process(address);
    return parsed.range() === 'unicast';
  } catch {
    return false;
  }
}

async function resolvePublicTarget(hostInput: string, portInput?: number): Promise<ResolvedTarget> {
  const host = hostInput.trim().replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (!host || host.length > 253 || /[\s/\\?#@]/.test(host)) {
    throw new MinecraftQueryError('A valid public hostname or IP address is required.', 'INVALID_HOST', 400);
  }

  let targetHost = host;
  let targetPort = portInput;
  if (!targetPort && net.isIP(host) === 0) {
    try {
      const srv = await resolveSrv(`_minecraft._tcp.${host}`);
      const preferred = srv.sort((a, b) => a.priority - b.priority)[0];
      if (preferred) {
        targetHost = preferred.name.replace(/\.$/, '');
        targetPort = preferred.port;
      }
    } catch {
      // No SRV record is normal; use the default port.
    }
  }
  targetPort ??= 25565;
  if (!Number.isInteger(targetPort) || targetPort < 1 || targetPort > 65535) {
    throw new MinecraftQueryError('Port must be between 1 and 65535.', 'INVALID_PORT', 400);
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await lookup(targetHost, { all: true, verbatim: true }) as Array<{ address: string; family: number }>;
  } catch {
    throw new MinecraftQueryError('The server hostname could not be resolved.', 'HOST_NOT_FOUND', 404);
  }
  const publicAddress = addresses.find((item) => isPublicAddress(item.address));
  if (!publicAddress) {
    throw new MinecraftQueryError('Private, local and reserved network addresses are not allowed.', 'BLOCKED_HOST', 400);
  }
  return { address: publicAddress.address, family: publicAddress.family, host: targetHost, handshakeHost: host, port: targetPort };
}

function encodeVarInt(value: number): Buffer {
  const output: number[] = [];
  let remaining = value >>> 0;
  do {
    let byte = remaining & 0x7f;
    remaining >>>= 7;
    if (remaining !== 0) byte |= 0x80;
    output.push(byte);
  } while (remaining !== 0);
  return Buffer.from(output);
}

function readVarInt(buffer: Buffer, offset: number): { value: number; size: number } | null {
  let result = 0;
  let shift = 0;
  for (let index = 0; index < 5; index += 1) {
    if (offset + index >= buffer.length) return null;
    const byte = buffer[offset + index]!;
    result |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) return { value: result, size: index + 1 };
    shift += 7;
  }
  throw new MinecraftQueryError('The Minecraft server returned an invalid packet.', 'INVALID_PACKET');
}

function encodeString(value: string) {
  const content = Buffer.from(value, 'utf8');
  return Buffer.concat([encodeVarInt(content.length), content]);
}

function makeHandshake(host: string, port: number) {
  const packet = Buffer.concat([
    encodeVarInt(0),
    encodeVarInt(765),
    encodeString(host),
    Buffer.from([(port >> 8) & 0xff, port & 0xff]),
    encodeVarInt(1)
  ]);
  return Buffer.concat([encodeVarInt(packet.length), packet, Buffer.from([1, 0])]);
}

export async function queryJavaServer(host: string, requestedPort?: number): Promise<JavaStatus> {
  const target = await resolvePublicTarget(host, requestedPort);
  const startedAt = Date.now();
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: target.address, port: target.port, family: target.family });
    let received = Buffer.alloc(0);
    let finished = false;
    const finish = (error?: Error, result?: JavaStatus) => {
      if (finished) return;
      finished = true;
      socket.destroy();
      if (error) reject(error);
      else resolve(result!);
    };

    socket.setTimeout(5000, () => finish(new MinecraftQueryError('Minecraft server query timed out.', 'QUERY_TIMEOUT', 504)));
    socket.once('error', () => finish(new MinecraftQueryError('Could not connect to the Minecraft server.', 'SERVER_UNREACHABLE', 502)));
    socket.once('connect', () => socket.write(makeHandshake(target.handshakeHost, target.port)));
    socket.on('data', (chunk) => {
      received = Buffer.concat([received, chunk]);
      try {
        const frame = readVarInt(received, 0);
        if (!frame) return;
        if (received.length < frame.size + frame.value) return;
        const packetId = readVarInt(received, frame.size);
        if (!packetId || packetId.value !== 0) throw new MinecraftQueryError('Unexpected Minecraft status response.', 'INVALID_RESPONSE');
        const stringLength = readVarInt(received, frame.size + packetId.size);
        if (!stringLength) return;
        const jsonStart = frame.size + packetId.size + stringLength.size;
        const jsonEnd = jsonStart + stringLength.value;
        if (received.length < jsonEnd) return;
        const parsed = JSON.parse(received.subarray(jsonStart, jsonEnd).toString('utf8')) as {
          version?: { name?: string; protocol?: number };
          players?: { online?: number; max?: number };
          description?: unknown;
        };
        const motd = typeof parsed.description === 'string'
          ? parsed.description
          : flattenDescription(parsed.description);
        finish(undefined, {
          edition: 'java', online: true, host, port: target.port,
          version: { name: parsed.version?.name ?? 'Unknown', protocol: parsed.version?.protocol ?? null },
          players: { online: parsed.players?.online ?? 0, max: parsed.players?.max ?? 0 },
          motd, latency: Date.now() - startedAt
        });
      } catch (error) {
        finish(error instanceof Error ? error : new MinecraftQueryError('Could not parse server response.'));
      }
    });
  });
}

function flattenDescription(input: unknown): string {
  if (typeof input === 'string') return input;
  if (!input || typeof input !== 'object') return '';
  const item = input as { text?: unknown; extra?: unknown };
  const own = typeof item.text === 'string' ? item.text : '';
  const extra = Array.isArray(item.extra) ? item.extra.map(flattenDescription).join('') : '';
  return `${own}${extra}`.replace(/§[0-9a-fk-or]/gi, '').slice(0, 500);
}
