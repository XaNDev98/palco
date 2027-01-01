/* Palco — controle do motor de áudio (lado da página). */
import { audios } from './db.js';

let ctx = null, node = null, pronto = null;
const BARRAS = 96; // colunas da onda do som
const ouvintes = new Set();
const estado = { pos: 0, dur: 0, tocando: false, contagem: 0 };
let externo = null; // quem toca no lugar das pistas (o player do YouTube)

/** carrega o tocador; se a internet falhar, tenta mais algumas vezes */
async function carregarTocador() {
  const url = new URL('./motor-worklet.js', import.meta.url);
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url); if (!r.ok) throw new Error('erro ' + r.status);
      const local = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' }));
      try { await ctx.audioWorklet.addModule(local); } finally { URL.revokeObjectURL(local); }
      return;
    } catch {
      if (i >= 4) throw new Error('A internet falhou ao abrir o tocador. Toque em Tentar de novo.');
      await new Promise(f => setTimeout(f, 400 * (i + 1)));
    }
  }
}
async function iniciar() {
  if (pronto) return pronto;
  pronto = (async () => {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    await carregarTocador();
    node = new AudioWorkletNode(ctx, 'palco-motor', { numberOfInputs: 0, outputChannelCount: [2] });
    node.connect(ctx.destination);
    node.port.onmessage = e => {
      const m = e.data;
      if (externo) return;
      if (m.type === 'pos') { estado.pos = m.pos; estado.dur = m.dur; estado.tocando = m.playing; }
      else if (m.type === 'ended') { estado.tocando = false; }
      else if (m.type === 'count') { estado.contagem = m.beat; }
      for (const f of ouvintes) f(m, estado);
    };
  })();
  pronto.catch(() => { pronto = null; }); // falhou: a próxima música tenta de novo
  return pronto;
}

/** volume médio (RMS) da pista em cada coluna da onda; olha 1 a cada 8 pontos */
function ondaDe(L, R, total) {
  const passo = total / BARRAS;
  return Array.from({ length: BARRAS }, (_, i) => {
    let s = 0, n = 0;
    for (let k = Math.floor(i * passo), f = Math.min(L.length, (i + 1) * passo); k < f; k += 8) { s += L[k] * L[k] + R[k] * R[k]; n += 2; }
    return n ? Math.round(Math.sqrt(s / n) * 1000) / 1000 : 0;
  });
}

/** decodifica um Blob de áudio na taxa do motor */
export async function decodificar(blob) {
  await iniciar();
  const ab = await blob.arrayBuffer();
  return await new Promise((ok, erro) => ctx.decodeAudioData(ab, ok, erro));
}

export const motor = {
  estado,
  /** troca quem toca: um controle {tocar, pausar, ir, parametros} ou null para as pistas */
  usar(c) {
    if (c && !externo && node) { node.port.postMessage({ type: 'pause' }); node.port.postMessage({ type: 'load', tracks: [] }); }
    externo = c;
  },
  get externo() { return !!externo; },
  avisar(m) { for (const f of ouvintes) f(m, estado); },
  ouvir(f) { ouvintes.add(f); return () => ouvintes.delete(f); },
  get sampleRate() { return ctx ? ctx.sampleRate : 44100; },
  iniciar,

  /** libera o som; precisa ser chamado dentro do toque da pessoa (iPhone) */
  acordar() { iniciar().catch(() => { }); if (ctx && ctx.state !== 'running') ctx.resume().catch(() => { }); },

  /** carrega as pistas de uma música; aoProgresso(i, total). Devolve a onda de cada pista. */
  async carregar(musica, aoProgresso) {
    externo = null;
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
    const total = tracks.reduce((a, t) => Math.max(a, t.L.length), 0);
    const ondas = tracks.map(t => ondaDe(t.L, t.R, total));
    const trans = tracks.flatMap(t => [t.L.buffer, t.R.buffer]);
    node.port.postMessage({ type: 'load', tracks }, trans);
    estado.pos = 0; estado.tocando = false;
    estado.dur = total / ctx.sampleRate;
    return ondas;
  },

  async tocar(opc = {}) {
    if (externo) { externo.tocar(); return; }
    await iniciar();
    if (ctx.state !== 'running') await ctx.resume();
    node.port.postMessage({ type: 'play', countIn: opc.contagem || 0, beatSec: opc.batida || 0, som: !!opc.som });
    estado.tocando = true;
  },
  pausar() {
    if (externo) externo.pausar();
    else node && node.port.postMessage({ type: 'pause' });
    estado.tocando = false; estado.contagem = 0;
    for (const f of ouvintes) f({ type: 'count', beat: 0 }, estado); // tira o número da contagem da tela
  },
  ir(seg) { if (externo) { externo.ir(seg); return; } node && node.port.postMessage({ type: 'seek', pos: seg }); estado.pos = seg; },
  parametros(p) { if (externo) { externo.parametros(p); return; } node && node.port.postMessage({ type: 'params', ...p }); },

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
