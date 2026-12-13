#!/usr/bin/env node
// GameSir G8+ (Galileo) Bluetooth: LED brightness mod builder.
// Usage: node build.js <official g8-bluetooth-firmware-2.20.zip | ota.bin> [output.zip]
// Needs only Node.js (no packages). Firmware format and CRC/crypto logic ported from
// jun182/controller-mod-tool (g8fw.py, MIT License) - see README "Credits".
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');

const POLY = 0x1021, KEY = 0xA80F, BLK = 32;
const STOCK_SHA256 = '8e5d2d0c49eecbc9e9bad78adf11e9e43a501c088693c9fdd4eea46978768160'; // official ota.bin v2.20
const PATCH = path.join(__dirname, 'patch', 'edits_led_dim.txt');

// Jieli SFC scrambling: XOR with an LFSR keystream, reset every 32-byte block.
function crypt(data) {
  const out = Buffer.from(data);
  for (let off = 0; off < out.length; off += BLK) {
    let s = (KEY ^ (off >> 2)) & 0xFFFF;
    for (let i = off; i < Math.min(off + BLK, out.length); i++) {
      out[i] ^= s & 0xFF;
      s = ((s << 1) & 0xFFFF) ^ (s & 0x8000 ? POLY : 0);
    }
  }
  return out;
}
function crc16(b) { // CRC-16/XMODEM
  let c = 0;
  for (const x of b) { c ^= x << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ POLY) & 0xFFFF : (c << 1) & 0xFFFF; }
  return c;
}
function entries(p) {
  return [0, 1, 2].map(i => ({ i, hc: p.readUInt16LE(i * 32), dc: p.readUInt16LE(i * 32 + 2),
    addr: p.readUInt32LE(i * 32 + 4), len: p.readUInt32LE(i * 32 + 8),
    name: p.subarray(i * 32 + 16, i * 32 + 32).toString('latin1').split('\0')[0] }));
}
const range = e => (e.i === 0 ? [0x20, e.len] : [e.addr, e.addr + e.len]);
function crcsOk(p) {
  return entries(p).every(e => { const [s, t] = range(e);
    return crc16(p.subarray(e.i * 32 + 2, e.i * 32 + 32)) === e.hc && crc16(p.subarray(s, t)) === e.dc; });
}
function fixCrcs(p) {
  for (const i of [2, 1, 0]) { // inner entries first: entry 0 covers 1 and 2
    const e = entries(p)[i], [s, t] = range(e);
    p.writeUInt16LE(crc16(p.subarray(s, t)), i * 32 + 2);
    p.writeUInt16LE(crc16(p.subarray(i * 32 + 2, i * 32 + 32)), i * 32);
  }
}
function readEdits(file) {
  const edits = [];
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.split('#')[0].trim();
    if (!line) continue;
    const [off, hex] = line.split(':');
    edits.push({ off: parseInt(off, 16), data: Buffer.from(hex.trim(), 'hex') });
  }
  return edits;
}

// Minimal ZIP: read one entry (stored/deflate), write one stored entry.
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = b => { let c = 0xFFFFFFFF; for (const x of b) c = crcTable[(c ^ x) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function readOtaFromZip(z) {
  let eocd = z.length - 22;
  while (eocd >= 0 && z.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('not a zip file');
  let p = z.readUInt32LE(eocd + 16);
  for (let n = z.readUInt16LE(eocd + 10); n > 0; n--) {
    const method = z.readUInt16LE(p + 10), csize = z.readUInt32LE(p + 20);
    const nl = z.readUInt16LE(p + 28), xl = z.readUInt16LE(p + 30), cl = z.readUInt16LE(p + 32);
    const name = z.subarray(p + 46, p + 46 + nl).toString(), lho = z.readUInt32LE(p + 42);
    if (path.basename(name) === 'ota.bin') {
      const d0 = lho + 30 + z.readUInt16LE(lho + 26) + z.readUInt16LE(lho + 28), raw = z.subarray(d0, d0 + csize);
      if (method === 0) return Buffer.from(raw);
      if (method === 8) return zlib.inflateRawSync(raw);
      throw new Error('unsupported zip compression ' + method);
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('ota.bin not found in the zip');
}
function writeZip(name, data) {
  const n = Buffer.from(name), crc = crc32(data);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(10, 4); lh.writeUInt32LE(crc, 14);
  lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(n.length, 26);
  const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(10, 6);
  ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(n.length, 28);
  const cdOff = lh.length + n.length + data.length, cd = Buffer.concat([ch, n]);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(cdOff, 16);
  return Buffer.concat([lh, n, data, cd, end]);
}

function main() {
  const [src, outArg] = process.argv.slice(2);
  if (!src) { console.log('Usage: node build.js <g8-bluetooth-firmware-2.20.zip | ota.bin> [output.zip]'); process.exit(1); }
  const input = fs.readFileSync(src);
  const enc = input.readUInt32LE(0) === 0x04034b50 ? readOtaFromZip(input) : input;
  const sha = crypto.createHash('sha256').update(enc).digest('hex');
  if (sha !== STOCK_SHA256) throw new Error(`this is not the official G8+ Bluetooth firmware 2.20 (sha256 ${sha})`);

  const plain = crypt(enc), p = Buffer.from(plain);
  if (!crcsOk(plain)) throw new Error('stock image failed its own CRC check');
  const app = entries(plain)[1], [a0, a1] = range(app);
  const edits = readEdits(PATCH);
  for (const { off, data } of edits) {
    if (off < a0 || off + data.length > a1) throw new Error(`edit 0x${off.toString(16)} is outside app.bin`);
    data.copy(p, off);
  }
  fixCrcs(p);
  const out = crypt(p);
  // Self-checks: round trip, CRCs, and no byte changed outside the edits and the two CRC fields.
  if (!crypt(out).equals(p) || !crcsOk(p)) throw new Error('self-check failed');
  const allowed = new Set([0, 1, 2, 3, 0x20, 0x21, 0x22, 0x23]);
  for (const { off, data } of edits) for (let i = 0; i < data.length; i++) allowed.add(off + i);
  for (let i = 0; i < p.length; i++) if (p[i] !== plain[i] && !allowed.has(i)) throw new Error(`unexpected change at 0x${i.toString(16)}`);

  const outPath = outArg || 'g8-bluetooth-firmware-2.30.zip';
  fs.writeFileSync(outPath, writeZip('ota.bin', out));
  console.log(`OK: ${outPath}\n  ota.bin sha256 ${crypto.createHash('sha256').update(out).digest('hex')}`);
}

try { main(); } catch (e) { console.error('ERROR: ' + e.message); process.exit(1); }
