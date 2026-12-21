/* Palco — controle do motor de áudio (lado da página). */
import { audios } from './db.js';

let ctx = null, node = null, pronto = null;
const ouvintes = new Set();
const estado = { pos: 0, dur: 0, tocando: false, contagem: 0 };

async function iniciar() {
  if (pronto) return pronto;
  pronto = (async () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    await ctx.audioWorklet.addModule(new URL('./motor-worklet.js', import.meta.url));
    node = new AudioWorkletNode(ctx, 'palco-motor', { numberOfInputs: 0, outputChannelCount: [2] });
    node.connect(ctx.destination);
    node.port.onmessage = e => {
      const m = e.data;
      if (m.type === 'pos') { estado.pos = m.pos; estado.dur = m.dur; estado.tocando = m.playing; }
      else if (m.type === 'ended') { estado.tocando = false; }
      else if (m.type === 'count') { estado.contagem = m.beat; }
      for (const f of ouvintes) f(m, estado);
    };
  })();
  return pronto;
}

/** decodifica um Blob de áudio na taxa do motor */
export async function decodificar(blob) {
  await iniciar();
  const ab = await blob.arrayBuffer();
  return await new Promise((ok, erro) => ctx.decodeAudioData(ab, ok, erro));
}

export const motor = {
  estado,
  ouvir(f) { ouvintes.add(f); return () => ouvintes.delete(f); },
  get sampleRate() { return ctx ? ctx.sampleRate : 44100; },
  iniciar,

  /** carrega as pistas de uma música; aoProgresso(i, total) */
  async carregar(musica, aoProgresso) {
    await iniciar();
    const tracks = [];
    const pistas = musica.pistas || [];
    for (let i = 0; i < pistas.length; i++) {
      aoProgresso && aoProgresso(i, pistas.length);
      const blob = await audios.pegar(pistas[i].audio);
      if (!blob) throw new Error(`Áudio da pista “${pistas[i].nome}” não encontrado.`);
      const b = await decodificar(blob);
      const L = b.getChannelData(0).slice();
      const R = b.numberOfChannels > 1 ? b.getChannelData(1).slice() : L.slice();
      tracks.push({ L, R, gain: 0 });
    }
    const trans = tracks.flatMap(t => [t.L.buffer, t.R.buffer]);
    node.port.postMessage({ type: 'load', tracks }, trans);
    estado.pos = 0; estado.tocando = false;
    estado.dur = tracks.reduce((a, t) => Math.max(a, t.L.length), 0) / ctx.sampleRate;
  },

  async tocar(opc = {}) {
    await iniciar();
    if (ctx.state !== 'running') await ctx.resume();
    node.port.postMessage({ type: 'play', countIn: opc.contagem || 0, beatSec: opc.batida || 0 });
    estado.tocando = true;
  },
  pausar() { node && node.port.postMessage({ type: 'pause' }); estado.tocando = false; },
  ir(seg) { node && node.port.postMessage({ type: 'seek', pos: seg }); estado.pos = seg; },
  parametros(p) { node && node.port.postMessage({ type: 'params', ...p }); },

  /** volumes efetivos a partir do mixer {vol, mudo, solo} */
  mixer(pistas, aj) {
    const algumSolo = pistas.some(p => aj.solo && aj.solo[p.id]);
    const gains = pistas.map(p => {
      if (aj.mudo && aj.mudo[p.id]) return 0;
      if (algumSolo && !(aj.solo && aj.solo[p.id])) return 0;
      const v = aj.vol && aj.vol[p.id] != null ? aj.vol[p.id] : 1;
      return v * v; // curva mais natural no controle
    });
    node && node.port.postMessage({ type: 'gains', gains });
  },
};
