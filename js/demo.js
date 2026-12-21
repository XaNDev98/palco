/*
 * Palco — música de demonstração gerada no próprio aparelho (sintetizada,
 * letra original do app). Serve para testar mixer, tom, velocidade, letra
 * sincronizada e cifra sem precisar de nenhum arquivo.
 */
import { codificar } from './codificar.js';
import { audios, musicas, uid } from './db.js';
import { escreverLRC } from './musica.js';

const SR = 44100, BPM = 92, BEAT = 60 / BPM, BAR = BEAT * 4;
const NOTA = { G: [55, 59, 62], D: [50, 54, 57], Em: [52, 55, 59], C: [48, 52, 55] };
const RAIZ = { G: 43, D: 38, Em: 40, C: 36 };
// acordes por compasso (meio compasso quando há dois)
const COMPASSOS = [['G'], ['D'], ['G'], ['D'], ['Em'], ['C'], ['G'], ['D'], ['Em'], ['C'],
  ['G'], ['D'], ['Em'], ['C'], ['G'], ['D'], ['C', 'D'], ['G'], ['G']];
const LETRA = [
  ['Quando a banda entra comigo', '[G]Quando a banda en[D]tra comigo'],
  ['todo o palco ganha cor', '[Em]todo o palco [C]ganha cor'],
  ['sigo o tom da minha voz', '[G]sigo o tom da [D]minha voz'],
  ['canto inteiro, sem temor', '[Em]canto inteiro, [C]sem temor'],
  ['Toca, banda, toca agora', '[G]Toca, banda, [D]toca agora'],
  ['que a canção vai começar', '[Em]que a canção [C]vai começar'],
  ['sobe o tom e acelera', '[G]sobe o tom e a[D]celera'],
  ['todo mundo vai cantar', '[C]todo mundo [D]vai can[G]tar'],
];
// melodia por linha: [batida, duração, midi]
const MELODIA = [
  [[0, 1, 71], [1, 1, 71], [2, 1, 72], [3, 1, 74], [4, 2, 74], [6, 1, 72], [7, 1, 71]],
  [[0, 1, 71], [1, 1, 69], [2, 2, 67], [4, 1, 64], [5, 1, 67], [6, 2, 69]],
  [[0, 1, 67], [1, 1, 71], [2, 1, 74], [3, 1, 76], [4, 2, 74], [6, 2, 72]],
  [[0, 1, 71], [1, 1, 71], [2, 1, 69], [3, 1, 67], [4, 4, 67]],
  [[0, 2, 74], [2, 1, 74], [3, 1, 76], [4, 2, 78], [6, 2, 74]],
  [[0, 1, 76], [1, 1, 74], [2, 2, 71], [4, 2, 72], [6, 2, 71]],
  [[0, 1, 74], [1, 1, 74], [2, 1, 76], [3, 1, 78], [4, 2, 78], [6, 2, 74]],
  [[0, 1, 76], [1, 1, 74], [2, 1, 72], [3, 1, 74], [4, 4, 71]],
];
const DUR = COMPASSOS.length * BAR + 1.5;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

function acordesNoTempo() {
  const l = [];
  COMPASSOS.forEach((cs, b) => cs.forEach((c, k) => l.push({ t: b * BAR + k * BAR / cs.length, d: BAR / cs.length, c })));
  return l;
}

function ruido(ctx) {
  const b = ctx.createBuffer(1, SR, SR), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

async function render(fn) {
  const ctx = new OfflineAudioContext(2, Math.ceil(DUR * SR), SR);
  const saida = ctx.createGain(); saida.connect(ctx.destination);
  fn(ctx, saida);
  const b = await ctx.startRendering();
  return [b.getChannelData(0), b.getChannelData(1)];
}

const bateria = () => render((ctx, out) => {
  const nb = ruido(ctx);
  const bars = COMPASSOS.length - 1;
  for (let b = 0; b < bars; b++) {
    const t0 = b * BAR;
    // virada antes do refrão
    const virada = b === 9;
    for (let k = 0; k < 8; k++) {
      const t = t0 + k * BEAT / 2;
      // chimbal
      if (!(virada && k >= 4)) {
        const s = ctx.createBufferSource(); s.buffer = nb;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
        const g = ctx.createGain(); g.gain.setValueAtTime(k % 2 ? 0.12 : 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, 0.08);
      }
    }
    // bumbo: 1, "e" do 2, 3
    for (const bt of [0, 1.5, 2]) {
      const t = t0 + bt * BEAT;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.4);
    }
    // caixa: 2 e 4 (na virada, colcheias)
    const caixas = virada ? [1, 2, 2.5, 3, 3.25, 3.5, 3.75] : [1, 3];
    for (const bt of caixas) {
      const t = t0 + bt * BEAT;
      const s = ctx.createBufferSource(); s.buffer = nb;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, 0.2);
      const o = ctx.createOscillator(), go = ctx.createGain(); o.frequency.value = 190;
      go.gain.setValueAtTime(0.25, t); go.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(go).connect(out); o.start(t); o.stop(t + 0.1);
    }
  }
  // prato no início do refrão e no fim
  for (const t of [10 * BAR, (COMPASSOS.length - 1) * BAR]) {
    const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 1.7);
  }
});

const baixo = () => render((ctx, out) => {
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.connect(out);
  for (const a of acordesNoTempo()) {
    const passos = Math.round(a.d / (BEAT / 2));
    for (let k = 0; k < passos; k++) {
      const t = a.t + k * BEAT / 2;
      const final = a.t >= (COMPASSOS.length - 1) * BAR;
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.value = hz(RAIZ[a.c] + (k === passos - 1 && !final ? 7 : 0));
      const g = ctx.createGain(); const d = final ? BAR : BEAT / 2 * 0.9;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.01);
      g.gain.setTargetAtTime(0.2, t + 0.02, 0.08); g.gain.setTargetAtTime(0, t + d - 0.03, 0.02);
      o.connect(g).connect(f); o.start(t); o.stop(t + d + 0.1);
      if (final) break;
    }
  }
});

const teclado = () => render((ctx, out) => {
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; f.connect(out);
  const esq = ctx.createStereoPanner(); esq.pan.value = -0.35; esq.connect(f);
  const dir = ctx.createStereoPanner(); dir.pan.value = 0.35; dir.connect(f);
  for (const a of acordesNoTempo()) {
    NOTA[a.c].forEach((m, i) => {
      for (const [det, lado] of [[-6, esq], [6, dir]]) {
        const o = ctx.createOscillator(); o.type = i === 0 ? 'triangle' : 'sawtooth';
        o.frequency.value = hz(m + 12); o.detune.value = det;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, a.t); g.gain.linearRampToValueAtTime(0.045, a.t + 0.08);
        g.gain.setTargetAtTime(0.03, a.t + 0.1, 0.4); g.gain.setTargetAtTime(0, a.t + a.d - 0.05, 0.05);
        o.connect(g).connect(lado); o.start(a.t); o.stop(a.t + a.d + 0.3);
      }
    });
  }
});

const voz = () => render((ctx, out) => {
  const form = ctx.createBiquadFilter(); form.type = 'peaking'; form.frequency.value = 1100; form.Q.value = 1.2; form.gain.value = 6;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3500;
  form.connect(lp).connect(out);
  MELODIA.forEach((linha, li) => {
    const t0 = (2 + li * 2) * BAR;
    for (const [b, d, m] of linha) {
      const t = t0 + b * BEAT, dd = d * BEAT * 0.92;
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(m);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = hz(m) * 2;
      const vib = ctx.createOscillator(); vib.frequency.value = 5.2;
      const vg = ctx.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(hz(m) * 0.012, t + Math.min(0.4, dd));
      vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.04);
      g.gain.setTargetAtTime(0.24, t + 0.06, 0.2); g.gain.setTargetAtTime(0, t + dd - 0.04, 0.03);
      const g2 = ctx.createGain(); g2.gain.value = 0.25;
      o.connect(g); o2.connect(g2).connect(g); g.connect(form);
      for (const x of [o, o2, vib]) { x.start(t); x.stop(t + dd + 0.2); }
    }
  });
});

export async function criarDemo(aoStatus) {
  const geradores = [['Voz guia', 'voz', voz], ['Bateria', 'bateria', bateria], ['Baixo', 'baixo', baixo], ['Teclado', 'teclado', teclado]];
  const pistas = [];
  for (const [nome, tipo, g] of geradores) {
    aoStatus && aoStatus(`Gravando ${nome.toLowerCase()}…`);
    const [L, R] = await g();
    const audio = await audios.salvar(await codificar(L, R, SR));
    pistas.push({ id: 'p' + tipo, nome, tipo, audio });
  }
  const lrc = escreverLRC(LETRA.map(([txt], i) => ({ t: (2 + i * 2) * BAR - 0.15, txt })));
  const cifra = ['[Intro]', '[G] [D]', '', '[Estrofe]', ...LETRA.slice(0, 4).map(l => l[1]), '', '[Refrão]', ...LETRA.slice(4).map(l => l[1]), '', '[Final]', '[G]'].join('\n');
  const m = {
    id: uid('m-'), titulo: 'Toca, Banda (demonstração)', artista: 'Palco', estilo: 'Outros',
    tom: 'G', bpm: BPM, lrc, letra: LETRA.map(l => l[0]).join('\n'), cifra,
    pistas, ajustes: {}, demo: true, criado: Date.now(),
  };
  await musicas.salvar(m);
  return m;
}
