// Original precision scale-dial icon for Secret Scale (pure Node zlib PNG).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mixColor(base, top, alpha) {
  const a = clamp01(alpha);
  return [
    Math.round(base[0] * (1 - a) + top[0] * a),
    Math.round(base[1] * (1 - a) + top[1] * a),
    Math.round(base[2] * (1 - a) + top[2] * a)
  ];
}

function distSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const len2 = vx * vx + vy * vy || 1;
  const t = clamp01((wx * vx + wy * vy) / len2);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

const BG = [0x1f, 0x5b, 0x4c];      // Forest instrument green
const BG_DEEP = [0x17, 0x46, 0x3a]; // Subtle radial depth
const IVORY = [0xf3, 0xef, 0xe6];   // Crisp matte ivory ticks
const AMBER = [0xd6, 0x95, 0x40];   // Brass needle accent
const RING = [0xdf, 0xd8, 0xc8];    // Outer instrument bezel

mkdirSync('icons', { recursive: true });

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n * 0.5;
  const cy = n * 0.53;
  const rOuter = n * 0.36;
  const rTickOut = n * 0.305;
  const rTickMajor = n * 0.235;
  const rTickMinor = n * 0.268;
  const needleAngle = -Math.PI * 0.24; // ~68 on the 1..100 scale
  const aa = Math.max(0.85, n * 0.004);

  const ticks = [];
  for (let i = 0; i <= 12; i++) {
    const angle = Math.PI * 0.78 + (i / 12) * Math.PI * 1.44;
    const major = i % 3 === 0;
    const inner = major ? rTickMajor : rTickMinor;
    ticks.push({
      ax: cx + Math.cos(angle) * inner,
      ay: cy + Math.sin(angle) * inner,
      bx: cx + Math.cos(angle) * rTickOut,
      by: cy + Math.sin(angle) * rTickOut,
      half: major ? n * 0.0155 : n * 0.0095
    });
  }

  // Horizontal base caliper bar at bottom (clear of the lowest arc ticks)
  const barY = cy + n * 0.275;
  const barHalfW = n * 0.18;
  const barHalfH = n * 0.012;

  // Needle endpoints
  const nx1 = cx - Math.cos(needleAngle) * n * 0.045;
  const ny1 = cy - Math.sin(needleAngle) * n * 0.045;
  const nx2 = cx + Math.cos(needleAngle) * n * 0.255;
  const ny2 = cy + Math.sin(needleAngle) * n * 0.255;

  for (let y = 0; y < n; y++) {
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0;
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dCenter = Math.hypot(px - cx, py - cy);
      const radial = clamp01(dCenter / (n * 0.68));
      let rgb = mixColor(BG, BG_DEEP, radial);

      // Subtle bezel arc
      const angle = Math.atan2(py - cy, px - cx);
      const normAngle = angle < Math.PI * 0.5 ? angle + Math.PI * 2 : angle;
      const inArc = normAngle >= Math.PI * 0.78 && normAngle <= Math.PI * 2.22;
      if (inArc) {
        const dRing = Math.abs(dCenter - rOuter);
        const ringAlpha = clamp01((n * 0.014 - dRing) / aa);
        if (ringAlpha > 0) rgb = mixColor(rgb, RING, ringAlpha * 0.85);
      }

      // Scale ticks
      let tickAlpha = 0;
      for (let t = 0; t < ticks.length; t++) {
        const tk = ticks[t];
        const d = distSegment(px, py, tk.ax, tk.ay, tk.bx, tk.by);
        const a = clamp01((tk.half - d) / aa);
        if (a > tickAlpha) tickAlpha = a;
      }
      if (tickAlpha > 0) rgb = mixColor(rgb, IVORY, tickAlpha);

      // Caliper base bar + end stops
      const dBar = distSegment(px, py, cx - barHalfW, barY, cx + barHalfW, barY);
      const dLeft = distSegment(px, py, cx - barHalfW, barY - n * 0.028, cx - barHalfW, barY + n * 0.028);
      const dRight = distSegment(px, py, cx + barHalfW, barY - n * 0.028, cx + barHalfW, barY + n * 0.028);
      const barAlpha = clamp01((barHalfH - Math.min(dBar, dLeft, dRight)) / aa);
      if (barAlpha > 0) rgb = mixColor(rgb, IVORY, barAlpha * 0.92);

      // Brass needle
      const dNeedle = distSegment(px, py, nx1, ny1, nx2, ny2);
      const needleAlpha = clamp01((n * 0.021 - dNeedle) / aa);
      if (needleAlpha > 0) rgb = mixColor(rgb, AMBER, needleAlpha);

      // Hub cap
      const dHubOuter = clamp01((n * 0.056 - dCenter) / aa);
      if (dHubOuter > 0) rgb = mixColor(rgb, IVORY, dHubOuter);
      const dHubInner = clamp01((n * 0.028 - dCenter) / aa);
      if (dHubInner > 0) rgb = mixColor(rgb, AMBER, dHubInner);

      const off = rowOff + 1 + x * 3;
      data[off] = rgb[0];
      data[off + 1] = rgb[1];
      data[off + 2] = rgb[2];
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
