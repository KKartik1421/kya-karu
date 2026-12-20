/**
 * "Share to KYA KARU" lands here only if the service worker isn't running yet (ADR 0034);
 * normally the worker catches the POST first. Nothing can be kept without it, so the share
 * screen explains and offers the normal upload.
 */
export function POST(req: Request) {
  return Response.redirect(new URL('/share?got=none', req.url), 303);
}

export function GET(req: Request) {
  return Response.redirect(new URL('/share', req.url), 303);
}
