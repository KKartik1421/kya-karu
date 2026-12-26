/** What KYA KARU can ask the bot, the same on a computer (http.ts) and on Cloudflare (worker.ts). */
import type { Bunty } from './bot';

export type Reply = readonly [status: number, json: unknown];

export async function appRoute(bunty: Bunty, path: string, b: Record<string, unknown>): Promise<Reply | null> {
  switch (path) {
    case '/link':
      return [200, bunty.link()];
    case '/sync': {
      const r = bunty.sync(b.token, b.feed, b.prefs);
      return r ? [200, r] : [404, { error: 'unknown' }];
    }
    case '/ack':
      return [bunty.ack(b.token, b.ids) ? 200 : 404, {}];
    case '/unlink':
      return [bunty.unlink(b.token) ? 200 : 404, {}];
    case '/test':
      return [(await bunty.test(b.token, b.kind)) ? 200 : 409, {}];
    default:
      return null;
  }
}
