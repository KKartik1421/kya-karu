/**
 * The bot's small HTTP API for KYA KARU's server (never the browser directly): every request
 * carries the shared secret. Listens on localhost by default.
 */
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import type { Bunty } from './bot';
import type { FakeSent } from './telegram';

const MAX_BODY = 256 * 1024;

function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('too big'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? (JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('bad json'));
      }
    });
    req.on('error', reject);
  });
}

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export interface Dev {
  outbox: FakeSent[];
  toasts: string[];
  push(u: unknown): void;
}

export function startHttp(bunty: Bunty, opts: { port: number; host: string; secret: string; dev?: Dev }): Server {
  const server = createServer(async (req, res) => {
    const send = (status: number, json: unknown) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(json));
    };
    try {
      const url = new URL(req.url ?? '/', 'http://bot');
      if (url.pathname === '/health') return send(200, { ok: true, username: bunty.tg.username, test: !!opts.dev });
      const given = String(req.headers['x-kk-secret'] ?? '');
      if (!opts.secret || !same(given, opts.secret)) return send(401, { error: 'secret' });
      if (req.method !== 'POST') return send(405, { error: 'method' });
      const b = await body(req);
      switch (url.pathname) {
        case '/link':
          return send(200, bunty.link());
        case '/sync': {
          const r = bunty.sync(b.token, b.feed, b.prefs);
          return r ? send(200, r) : send(404, { error: 'unknown' });
        }
        case '/ack':
          return send(bunty.ack(b.token, b.ids) ? 200 : 404, {});
        case '/unlink':
          return send(bunty.unlink(b.token) ? 200 : 404, {});
        case '/test':
          return send((await bunty.test(b.token, b.kind)) ? 200 : 409, {});
        // Test mode only: pretend to be Telegram.
        case '/dev/update':
          if (!opts.dev) return send(404, {});
          opts.dev.push(b);
          return send(200, {});
        case '/dev/outbox':
          if (!opts.dev) return send(404, {});
          return send(200, { outbox: opts.dev.outbox, toasts: opts.dev.toasts });
        case '/dev/tick':
          if (!opts.dev) return send(404, {});
          return send(200, { sent: await bunty.tick() });
        default:
          return send(404, { error: 'route' });
      }
    } catch (e) {
      send(400, { error: (e as Error).message });
    }
  });
  server.listen(opts.port, opts.host);
  return server;
}
