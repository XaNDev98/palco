/* Palco — MIDI (processo à parte): lê o arquivo, tira a letra de karaokê e grava cada instrumento numa pista. */
const LIB = '../vendor/spessasynth-4.4.16/index.js';
/* banco de sons FluidR3 Mono (Frank Wen, Michael Cowgill), licença MIT, 14 MB: baixado uma vez e guardado no aparelho */
const BANCOS = [
  'https://cdn.jsdelivr.net/gh/musescore/MuseScore@2.3.2/share/sound/FluidR3Mono_GM.sf3',
  'https://raw.githubusercontent.com/musescore/MuseScore/2.3.2/share/sound/FluidR3Mono_GM.sf3',
];
const SR = 44100, BLOCO = 128, GANHO = 2; // o sintetizador sai baixo
let lib = null, banco = null;
const carregarLib = async () => lib || (lib = await import(LIB));

async function carregarBanco() {
  if (banco) return banco;
  const { SoundBankLoader } = await carregarLib();
  const c = await caches.open('palco-midi');
  let res = await c.match(BANCOS[0]);
  if (!res) {
    let erro = null;
    for (const url of BANCOS) {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error('o site respondeu ' + r.status);
        const total = 14563174, partes = []; // tamanho aberto: o content-length vem do arquivo comprimido
        let feito = 0;
        for (const leitor = r.body.getReader(); ;) {
          const { done, value } = await leitor.read(); if (done) break;
          partes.push(value); feito += value.length;
          postMessage({ type: 'download', feito, total: Math.max(total, feito) });
        }
        res = new Response(new Blob(partes));
        await c.put(BANCOS[0], res.clone());
        break;
      } catch (e) { erro = e; res = null; }
    }
    if (!res) throw new Error('Não deu para baixar os sons dos instrumentos (14 MB). Confira a internet e tente de novo. ' + (erro ? `(${erro.message})` : ''));
  }
  banco = SoundBankLoader.fromArrayBuffer(await res.arrayBuffer());
  return banco;
}

/* ---------- leitura ---------- */
const texto = u8 => { try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return new TextDecoder('windows-1252').decode(u8); } };

/** letra de karaokê (.kar ou eventos de letra) em linhas {t, txt} */
function letraDe(midi) {
  let ev = (midi.lyrics || []).map(e => ({ t: midi.midiTicksToSeconds(e.ticks), s: texto(e.data).replace(/\0/g, '') })).filter(e => e.s && !/^@/.test(e.s));
  if (ev.length < 8) return [];
  const hifens = ev.filter(e => /\S-$/.test(e.s)).length;
  if (hifens > ev.length * 0.15) { // sílabas "ale- lu- ia": o hífen junta, o resto separa
    const espacos = ev.some(e => /\s/.test(e.s));
    ev = ev.map(e => ({ t: e.t, s: /-$/.test(e.s) ? e.s.slice(0, -1) : espacos ? e.s : e.s + ' ' }));
  }
  const quebra = /[\\/\r\n]/;
  const temQuebra = ev.filter(e => quebra.test(e.s)).length >= 3;
  const linhas = []; let atual = null, ultimo = 0;
  const nova = () => { if (atual && atual.txt.trim()) linhas.push({ t: atual.t, txt: atual.txt.replace(/\s+/g, ' ').trim() }); atual = null; };
  for (const e of ev) {
    if (!temQuebra && atual && (e.t - ultimo > 1.5 || (atual.txt.length > 34 && /\s$/.test(atual.txt)))) nova();
    const partes = temQuebra ? e.s.split(/[\\/\r\n]+/) : [e.s];
    partes.forEach((p, i) => {
      if (i) nova();
      if (!p) return;
      if (!atual) atual = { t: e.t, txt: '' };
      atual.txt += p;
    });
    ultimo = e.t;
  }
  nova();
  // quem fez o arquivo põe o site, o e-mail e enfeites no meio da letra
  const canta = linhas.filter(l => /[\p{L}\d]/u.test(l.txt) && !/www\.|https?:|\.com(?:\.br)?\b|\S@\S/i.test(l.txt));
  return canta.length > 1 ? canta : [];
}

const FAMILIAS = [
  [0, 7, 'Piano', 'teclado'], [8, 15, 'Sinos e vibrafone', 'outro'], [16, 20, 'Órgão', 'teclado'], [21, 23, 'Sanfona', 'sanfona'],
  [24, 25, 'Violão', 'violao'], [26, 31, 'Guitarra', 'guitarra'], [32, 39, 'Baixo', 'baixo'], [40, 51, 'Cordas', 'cordas'], [52, 54, 'Coro', 'coro'],
  [55, 55, 'Efeitos', 'outro'], [56, 71, 'Metais', 'metais'], [72, 79, 'Flauta', 'metais'], [80, 103, 'Sintetizador', 'teclado'],
  [104, 111, 'Outros', 'outro'], [112, 118, 'Percussão', 'bateria'], [119, 127, 'Efeitos', 'outro'],
];
const familia = prog => FAMILIAS.find(f => prog >= f[0] && prog <= f[1]) || FAMILIAS[0];
const canalDe = (trilha, e) => (trilha.port || 0) * 16 + (e.statusByte & 15);
const ehNota = e => (e.statusByte & 0xf0) === 0x90 && e.statusByte < 0xf0 && e.data[1] > 0;

/** canais usados: notas, instrumento mais tocado e nome da trilha */
function canaisDe(midi) {
  const todos = [];
  midi.tracks.forEach((tr, ordem) => tr.events.forEach((e, k) => { if (e.statusByte >= 0x80 && e.statusByte < 0xf0) todos.push({ e, tr, ordem, k }); }));
  todos.sort((a, b) => a.e.ticks - b.e.ticks || a.ordem - b.ordem || a.k - b.k);
  const canais = new Map(), prog = {};
  for (const { e, tr } of todos) {
    const c = canalDe(tr, e);
    if ((e.statusByte & 0xf0) === 0xc0) prog[c] = e.data[0];
    else if (ehNota(e)) {
      if (!canais.has(c)) canais.set(c, { canal: c, notas: [], progs: {}, nome: '' });
      const x = canais.get(c), p = prog[c] || 0;
      x.notas.push(e.ticks); x.progs[p] = (x.progs[p] || 0) + 1;
      if (!x.nome) x.nome = tr.name || '';
    }
  }
  return [...canais.values()];
}

/** o canal que toca a melodia cantada: pelo nome da trilha ou por bater com as sílabas da letra */
function melodiaDe(midi, canais) {
  const ehBaixo = c => { const [p] = Object.entries(c.progs).sort((a, b) => b[1] - a[1])[0]; return p >= 32 && p <= 39; };
  const cands = canais.filter(c => c.canal % 16 !== 9 && !ehBaixo(c));
  const pelaTrilha = midi.tracks.length > 2 && cands.find(c => /melod|\bvoz\b|vocal|\bvoice\b|\bcanto\b|cantor|singer/i.test(c.nome) && !/back|coro|choir/i.test(c.nome));
  if (pelaTrilha) return pelaTrilha.canal;
  const silabas = (midi.lyrics || []).map(l => l.ticks);
  if (silabas.length < 20) return -1;
  const folga = midi.timeDivision / 8;
  let melhor = -1, nota = 0.5;
  for (const c of cands) {
    const n = c.notas; let i = 0, bate = 0;
    for (const s of silabas) { while (i < n.length && n[i] < s - folga) i++; if (i < n.length && n[i] <= s + folga) bate++; }
    const v = bate / silabas.length * Math.min(1, bate / n.length); // sílabas com nota × notas com sílaba
    if (v > nota) { nota = v; melhor = c.canal; }
  }
  return melhor;
}

/** junta os canais em pistas do mixer (no máximo `max`) */
function pistasDe(midi, max) {
  const canais = canaisDe(midi), mel = melodiaDe(midi, canais);
  const g = new Map();
  for (const c of canais) {
    const p = +Object.entries(c.progs).sort((a, b) => b[1] - a[1])[0][0];
    const [nome, tipo] = c.canal === mel ? ['Melodia (voz guia)', 'voz'] : c.canal % 16 === 9 ? ['Bateria', 'bateria'] : familia(p).slice(2);
    if (!g.has(nome)) g.set(nome, { nome, tipo, canais: new Set(), notas: 0 });
    const x = g.get(nome); x.canais.add(c.canal); x.notas += c.notas.length;
  }
  let l = [...g.values()];
  if (l.length > max) { // as que menos tocam viram uma pista só
    const fixas = l.filter(x => /^(voz|bateria|baixo)$/.test(x.tipo));
    const resto = l.filter(x => !fixas.includes(x)).sort((a, b) => b.notas - a.notas);
    const fica = resto.slice(0, Math.max(1, max - fixas.length - 1)), junta = resto.slice(fica.length);
    l = [...fixas, ...fica, { nome: 'Outros', tipo: 'outro', canais: new Set(junta.flatMap(x => [...x.canais])), notas: 0 }];
  }
  return l;
}

/* ---------- gravação ---------- */
async function gravar(dados, max) {
  const { BasicMIDI, SpessaSynthProcessor, SpessaSynthSequencer } = await carregarLib();
  postMessage({ type: 'status', texto: 'Carregando os sons…' });
  const sons = await carregarBanco();
  const ler = () => BasicMIDI.fromArrayBuffer(dados.slice(0));
  const base = ler(), pistas = pistasDe(base, max);
  if (!pistas.length) throw new Error('Este MIDI não tem notas.');
  const total = Math.ceil(SR * (base.duration + 2.5));
  const somaL = new Float32Array(total), somaR = new Float32Array(total);
  for (const [i, p] of pistas.entries()) {
    const midi = ler();
    for (const tr of midi.tracks) {
      const fica = tr.events.filter(e => !ehNota(e) || p.canais.has(canalDe(tr, e)));
      if (fica.length !== tr.events.length) tr.events.splice(0, tr.events.length, ...[]), fica.forEach(e => tr.events.push(e));
    }
    midi.flush(false);
    const synth = new SpessaSynthProcessor(SR, { eventsEnabled: false });
    synth.soundBankManager.addSoundBank(sons, 'main');
    await synth.ready;
    synth.setSystemParameter('autoAllocateVoices', true);
    const seq = new SpessaSynthSequencer(synth);
    seq.skipToFirstNoteOn = false; // todas as pistas começam do zero do arquivo, juntas
    seq.loopCount = 0;
    seq.loadNewSongList([midi]);
    seq.play();
    const L = new Float32Array(total), R = new Float32Array(total);
    let aviso = 0;
    for (let k = 0; k < total; k += BLOCO) {
      seq.processTick();
      synth.process(L, R, k, Math.min(BLOCO, total - k));
      if (k - aviso > SR * 10) { aviso = k; postMessage({ type: 'progresso', feito: i + k / total, total: pistas.length, nome: p.nome }); }
    }
    let pico = 0;
    for (let k = 0; k < total; k++) { L[k] *= GANHO; R[k] *= GANHO; somaL[k] += L[k]; somaR[k] += R[k]; const a = Math.abs(L[k]); if (a > pico) pico = a; }
    if (pico > 0.0005) postMessage({ type: 'pista', nome: p.nome, tipo: p.tipo, L, R }, [L.buffer, R.buffer]);
    postMessage({ type: 'progresso', feito: i + 1, total: pistas.length, nome: p.nome });
  }
  let pico = 0;
  for (let k = 0; k < total; k++) pico = Math.max(pico, Math.abs(somaL[k]), Math.abs(somaR[k]));
  postMessage({ type: 'pronto', pico });
}

let vez = Promise.resolve();
onmessage = e => {
  const m = e.data;
  vez = vez.then(async () => {
    try {
      if (m.type === 'ler') {
        const { BasicMIDI } = await carregarLib();
        const midi = BasicMIDI.fromArrayBuffer(m.dados);
        const canais = canaisDe(midi);
        if (!canais.length) throw new Error('sem notas');
        const t0 = midi.tempoChanges.filter(x => x.ticks <= midi.firstNoteOn).sort((a, b) => b.ticks - a.ticks)[0];
        postMessage({ type: 'lido', n: m.n, dur: midi.duration, bpm: Math.round(t0 ? t0.tempo : 120), linhas: letraDe(midi) });
      } else if (m.type === 'gravar') await gravar(m.dados, m.max || 8);
      else if (m.type === 'baixar') { await carregarBanco(); postMessage({ type: 'baixado' }); }
    } catch (x) { postMessage({ type: 'erro', n: m.n, texto: x.message || String(x) }); }
  });
};
