'use client';

/** A QR code drawn as one SVG path (uqr, MIT). Used to open a Telegram link on the phone. */
import { useMemo } from 'react';
import { encode } from 'uqr';

export function QrCode({ text, size = 168, label }: { text: string; size?: number; label: string }) {
  const { d, n } = useMemo(() => {
    const qr = encode(text, { ecc: 'M', border: 2 });
    let path = '';
    qr.data.forEach((row, y) => row.forEach((on, x) => { if (on) path += `M${x} ${y}h1v1h-1z`; }));
    return { d: path, n: qr.size };
  }, [text]);
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${n} ${n}`} width={size} height={size} shapeRendering="crispEdges" className="rounded-2xl bg-white">
      <path d={d} fill="#0b0b0b" />
    </svg>
  );
}
