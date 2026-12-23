/*
 * Palco — guarda pistas geradas no aparelho (separação por IA, demonstração)
 * num formato compacto: Ogg Opus (WebCodecs) quando o navegador tem o codificador,
 * senão WAV 16 bits. Os dois voltam a tocar com decodeAudioData.
 */

/* ---------- WAV ---------- */
export function wav(L, R, sr) {
  const n = L.length, ch = R ? 2 : 1;
  const buf = new ArrayBuffer(44 + n * ch * 2);
  const v = new DataView(buf);
  const s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); s(8, 'WAVE');
  s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
  s(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const out = new Int16Array(buf, 44);
  const q = x => (x = x < -1 ? -1 : x > 1 ? 1 : x, x < 0 ? x * 32768 : x * 32767);
  if (ch === 2) for (let i = 0; i < n; i++) { out[2 * i] = q(L[i]); out[2 * i + 1] = q(R[i]); }
  else for (let i = 0; i < n; i++) out[i] = q(L[i]);
  return new Blob([buf], { type: 'audio/wav' });
}

/* ---------- Ogg ---------- */
const CRC = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let r = i << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  CRC[i] = r >>> 0;
}
function crc(bytes) {
  let c = 0;
  for (let i = 0; i < bytes.length; i++) c = ((c << 8) ^ CRC[((c >>> 24) ^ bytes[i]) & 0xff]) >>> 0;
  return c;
}

function paginaOgg(pacotes, granulo, serial, seq, tipo) {
  const lacing = [];
  for (const p of pacotes) {
    let n = p.length;
    while (n >= 255) { lacing.push(255); n -= 255; }
    lacing.push(n);
  }
  const corpo = pacotes.reduce((a, p) => a + p.length, 0);
  const pg = new Uint8Array(27 + lacing.length + corpo);
  const v = new DataView(pg.buffer);
  pg.set([0x4f, 0x67, 0x67, 0x53], 0); // OggS
  pg[4] = 0; pg[5] = tipo;
  v.setUint32(6, granulo % 0x100000000, true);
  v.setUint32(10, Math.floor(granulo / 0x100000000), true);
  v.setUint32(14, serial, true);
  v.setUint32(18, seq, true);
  v.setUint32(22, 0, true);
  pg[26] = lacing.length;
  pg.set(lacing, 27);
  let o = 27 + lacing.length;
  for (const p of pacotes) { pg.set(p, o); o += p.length; }
  v.setUint32(22, crc(pg), true);
  return pg;
}

function opusHead(canais, srOriginal, preSkip) {
  const h = new Uint8Array(19), v = new DataView(h.buffer);
  h.set([...'OpusHead'].map(c => c.charCodeAt(0)), 0);
  h[8] = 1; h[9] = canais;
  v.setUint16(10, preSkip, true);
  v.setUint32(12, srOriginal, true);
  v.setInt16(16, 0, true); h[18] = 0;
  return h;
}
function opusTags() {
  const vendor = 'Palco';
  const t = new Uint8Array(8 + 4 + vendor.length + 4), v = new DataView(t.buffer);
  t.set([...'OpusTags'].map(c => c.charCodeAt(0)), 0);
  v.setUint32(8, vendor.length, true);
  t.set([...vendor].map(c => c.charCodeAt(0)), 12);
  v.setUint32(12 + vendor.length, 0, true);
  return t;
}

const cfg = taxa => ({ codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: taxa });
let suporte = null;
export async function temOpus() {
  if (suporte != null) return suporte;
  try { suporte = typeof AudioEncoder !== 'undefined' && !!(await AudioEncoder.isConfigSupported(cfg(160000))).supported; }
  catch { suporte = false; }
  return suporte;
}

/* reamostra para 48 kHz com o reamostrador do próprio navegador */
async function para48k(L, R, sr) {
  if (sr === 48000) return [L, R];
  const n = Math.ceil(L.length * 48000 / sr);
  const ctx = new OfflineAudioContext(2, n, 48000);
  const b = ctx.createBuffer(2, L.length, sr);
  b.copyToChannel(L, 0); b.copyToChannel(R, 1);
  const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start();
  const r = await ctx.startRendering();
  return [r.getChannelData(0), r.getChannelData(1)];
}

async function opus(L, R, sr, taxa) {
  [L, R] = await para48k(L, R || L, sr);
  const pacotes = [];
  let erro = null;
  const enc = new AudioEncoder({
    output: chunk => { const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); pacotes.push({ d, dur: chunk.duration }); },
    error: e => { erro = e; },
  });
  enc.configure(cfg(taxa));
  const BLOCO = 48000;
  for (let i = 0; i < L.length; i += BLOCO) {
    const n = Math.min(BLOCO, L.length - i);
    const plano = new Float32Array(n * 2);
    plano.set(L.subarray(i, i + n), 0); plano.set(R.subarray(i, i + n), n);
    const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / 48 * 1000), data: plano });
    enc.encode(ad); ad.close();
    if (enc.encodeQueueSize > 20) await new Promise(r => setTimeout(r, 0));
  }
  await enc.flush(); enc.close();
  if (erro) throw erro;

  const preSkip = 312;
  const serial = (Math.random() * 0xffffffff) >>> 0;
  const paginas = [paginaOgg([opusHead(2, sr, preSkip)], 0, serial, 0, 2), paginaOgg([opusTags()], 0, serial, 1, 0)];
  let seq = 2, gran = 0, grupo = [], segs = 0;
  const total = L.length + preSkip;
  for (let i = 0; i < pacotes.length; i++) {
    const p = pacotes[i];
    const s = Math.floor(p.d.length / 255) + 1;
    if (segs + s > 255) {
      paginas.push(paginaOgg(grupo, Math.min(gran, total), serial, seq++, 0));
      grupo = []; segs = 0;
    }
    grupo.push(p.d); segs += s;
    gran += Math.round((p.dur || 20000) * 48000 / 1e6);
  }
  if (grupo.length) paginas.push(paginaOgg(grupo, total, serial, seq++, 4));
  return new Blob(paginas, { type: 'audio/ogg; codecs=opus' });
}

/** Codifica uma pista estéreo para guardar. */
export async function codificar(L, R, sr, taxa = 160000) {
  if (await temOpus()) {
    try { return await opus(L, R, sr, taxa); } catch (e) { console.warn('Opus falhou, usando WAV', e); }
  }
  return wav(L, R, sr);
}
