/*
 * Palco — cifras (leitura e transposição), letra sincronizada (LRC),
 * ficha pelo link do YouTube e busca de letras na LRCLIB.
 * A leitura de cifras vem do Cantai ao Senhor.
 */

/* ---------------- acordes ---------------- */
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const IDX = { C: 0, 'B#': 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4, F: 5, 'E#': 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11 };
const FLAT_MAJOR = new Set([5, 10, 3, 8, 1, 6]);
const FLAT_MINOR = new Set([2, 7, 0, 5, 10, 3]);
const CHORD_RE = /^[A-G][#b]?(?:maj|min|m|M|dim|aug|sus|add|º|°|\+)?[0-9]{0,2}(?:M|maj|sus|add|dim)?[0-9]{0,2}(?:\([^)\s]{1,8}\))?(?:\/[A-G][#b]?)?$/;

function shiftNote(n, st, flat) {
  const i = IDX[n];
  if (i == null) return n;
  return (flat ? FLAT : SHARP)[((i + st) % 12 + 12) % 12];
}
export function usaBemol(tom, st) {
  const m = String(tom || '').match(/^([A-G][#b]?)(m(?!aj))?/);
  if (!m) return false;
  const i = ((IDX[m[1]] + st) % 12 + 12) % 12;
  return m[2] ? FLAT_MINOR.has(i) : FLAT_MAJOR.has(i);
}
export function transporAcorde(ch, st, flat) {
  if (!st) return ch;
  return ch.replace(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/, (_, r, q, b) =>
    shiftNote(r, st, flat) + q + (b ? '/' + shiftNote(b, st, flat) : ''));
}
export function transporTom(tom, st) {
  if (!tom) return '';
  const m = tom.match(/^([A-G][#b]?)(.*)$/);
  if (!m) return tom;
  return shiftNote(m[1], st, usaBemol(tom, st)) + m[2];
}

/* ------------- cifra colada no formato "acorde acima da letra" ------------- */
const stripInvisible = s => String(s || '').replace(/[​-‍⁠﻿­]/g, '');
const unwrap = t => /^\(.*\)$/.test(t) ? t.slice(1, -1) : t;
function isChordLine(line) {
  const toks = line.trim().split(/\s+/).filter(t => t && !/^[|\-–%]+$/.test(t) && !/^\(?\d+x\)?$/i.test(t));
  if (!toks.length) return false;
  return toks.every(t => CHORD_RE.test(unwrap(t)));
}
function inlineChords(chordLine) {
  return chordLine.trim().split(/\s+/).map(t => CHORD_RE.test(unwrap(t)) ? `[${unwrap(t)}]` : t).join(' ');
}
function mergeChordLine(chordLine, lyric) {
  const marks = [];
  chordLine.replace(/\S+/g, (tok, pos) => { marks.push({ tok, pos }); return tok; });
  let out = lyric.replace(/\s+$/, '');
  const endLen = out.length;
  const tail = marks.filter(m => m.pos >= endLen).map(m => unwrap(m.tok)).filter(c => CHORD_RE.test(c));
  marks.splice(0, marks.length, ...marks.filter(m => m.pos < endLen));
  if (tail.length) out += ' ' + tail.map(c => `[${c}]`).join(' ');
  for (let k = marks.length - 1; k >= 0; k--) {
    const { tok } = marks[k];
    let { pos } = marks[k];
    const c = unwrap(tok);
    if (!CHORD_RE.test(c)) continue;
    if (out[pos] === ' ') {
      const nx = out.slice(pos).search(/\S/);
      const leading = !out.slice(0, pos).trim();
      if (nx > 0 && (leading || (out[pos - 1] !== ' ' && nx <= 2))) pos += nx;
    }
    out = out.slice(0, pos) + `[${c}]` + out.slice(pos);
  }
  return out.replace(/\s+$/, '').replace(/^\s+/, '');
}
const LABEL_RE = /^\[?\s*((?:refr[aã]o|estrofe|verso|coro|ponte|final|intro(?:du[cç][aã]o)?|solo|pr[eé]-?refr[aã]o|parte)(?:\s*\d+)?)\s*\]?\s*:?\s*(.*)$/i;

/** Converte cifra colada (acordes na linha de cima) para o formato com [acordes]. Devolve {texto, tom}. */
export function lerCifra(raw) {
  let tom = '';
  const lines = stripInvisible(raw).replace(/\r\n?/g, '\n').replace(/ /g, ' ').replace(/\t/g, '    ').split('\n');
  const limpo = [];
  for (const line of lines) {
    const t = line.trim();
    const m = t.match(/^tom:\s*([A-G][#b]?m?)/i);
    if (m) { tom = m[1].charAt(0).toUpperCase() + m[1].slice(1); continue; }
    if (/^[eEBGDA]\s?[|:][-\d|hpbr/\\~xX\s.()]*$/.test(t)) continue;
    if (/^(parte \d+ de \d+|afina[cç][aã]o|capotraste|composi[cç][aã]o|colabora[cç][aã]o|revis(ã|a)o|cifra club|cifras\.com|exibir cifra|simplificar cifra|auto rolagem|imprimir)\b/i.test(t)) continue;
    limpo.push(line.replace(/\s+$/, ''));
  }
  const out = [];
  for (let i = 0; i < limpo.length; i++) {
    const l = limpo[i], t = l.trim();
    if (/\[[A-G][^\]]*\]/.test(l)) { out.push(l); continue; }
    if (t && isChordLine(l)) {
      const next = limpo[i + 1];
      if (next != null && next.trim() && !isChordLine(next) && !LABEL_RE.test(next.trim())) { out.push(mergeChordLine(l, next)); i++; }
      else out.push(inlineChords(l));
      continue;
    }
    out.push(l);
  }
  const texto = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!tom) { const f = texto.match(/\[([A-G][#b]?m?)(?![a-z])/); if (f) tom = f[1]; }
  return { texto, tom };
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** HTML da cifra transposta: acordes sobre as sílabas */
export function cifraHtml(texto, st, tomOriginal) {
  const flat = usaBemol(tomOriginal || 'C', st);
  const linhas = String(texto || '').split('\n');
  return linhas.map(l => {
    const t = l.trim();
    if (!t) return '<div class="c-vazio"></div>';
    const lab = t.match(/^\[([^\]]{2,30})\]$/);
    if ((lab && !CHORD_RE.test(lab[1])) || /^@/.test(t) || (LABEL_RE.test(t) && !/\[[A-G]/.test(t) && t.length < 30)) {
      return `<div class="c-rotulo">${esc(t.replace(/^[@[]|\]$/g, ''))}</div>`;
    }
    if (!/\[[A-G][^\]]*\]/.test(l)) return `<div class="c-linha c-texto">${esc(l)}</div>`;
    const partes = l.split(/\[([^\]]+)\]/);
    let html = '';
    if (partes[0]) html += `<span class="c-seg"><i>&nbsp;</i><span>${esc(partes[0])}</span></span>`;
    for (let k = 1; k < partes.length; k += 2) {
      const ac = transporAcorde(partes[k], st, flat);
      const txt = partes[k + 1] || '';
      const so = !txt.trim();
      html += `<span class="c-seg${so ? ' c-so' : ''}"><i>${esc(ac)}</i><span>${so ? '&nbsp;' : esc(txt)}</span></span>`;
    }
    return `<div class="c-linha">${html}</div>`;
  }).join('');
}

/** acordes usados na cifra (para a faixa de acordes) */
export function acordesDaCifra(texto, st, tomOriginal) {
  const flat = usaBemol(tomOriginal || 'C', st);
  const vistos = [];
  String(texto || '').replace(/\[([^\]]+)\]/g, (_, c) => {
    if (!CHORD_RE.test(c)) return _;
    const t = transporAcorde(c, st, flat);
    if (!vistos.includes(t)) vistos.push(t);
    return _;
  });
  return vistos;
}

/* ---------------- letra sincronizada (LRC) ---------------- */
/** "[01:23.45] texto" -> [{t: segundos, txt}] ordenado */
export function lerLRC(lrc) {
  const out = [];
  for (const linha of String(lrc || '').split(/\r?\n/)) {
    const marcas = [...linha.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.,]\d{1,3})?)\]/g)];
    if (!marcas.length) continue;
    const txt = linha.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of marcas) out.push({ t: +m[1] * 60 + parseFloat(m[2].replace(',', '.')), txt });
  }
  return out.sort((a, b) => a.t - b.t);
}
export function escreverLRC(linhas) {
  const f = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`; };
  return linhas.map(l => `[${f(Math.max(0, l.t))}] ${l.txt}`).join('\n');
}
export const temSync = lrc => lerLRC(lrc).length > 1;

/* ---------------- YouTube ---------------- */
/** sem pistas guardadas, a música com vídeo toca pelo player do YouTube */
export const tocaYouTube = m => !!(m && m.youtube && !(m.pistas || []).length);
export const semSom = m => !(m.pistas || []).length && !m.youtube;
/** meios-tons em uso: no YouTube só a cifra muda, o som não */
export const semisDe = m => (m.ajustes && (tocaYouTube(m) ? m.ajustes.semisCifra : m.ajustes.semis)) || 0;
export const buscaYouTube = (m, extra = '') => 'https://www.youtube.com/results?search_query=' + encodeURIComponent([m.titulo, m.artista, extra].filter(Boolean).join(' '));
export function idYouTube(url) {
  const s = String(url || '').trim();
  const m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(s) ? s : '';
}

/** título e canal do vídeo (oEmbed oficial do YouTube) e um palpite de cantor/música */
export async function fichaYouTube(id) {
  const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`);
  if (!r.ok) throw new Error('Vídeo não encontrado (HTTP ' + r.status + ')');
  const j = await r.json();
  return { ...separarTitulo(j.title, j.author_name), video: j.title, canal: j.author_name, capa: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
}

export function separarTitulo(titulo, canal = '') {
  // "Karaokê Música - Cantor": nos canais de karaokê o nome da música costuma vir antes do cantor
  const musicaAntes = /^\s*(?:karaok[eê]+)\s+(?![-:|]|–|—)\S/i.test(String(titulo || ''));
  let t = String(titulo || '')
    .replace(/\s*[([]\s*(?:official|oficial|clipe|clip|video|vídeo|lyric|letra|audio|áudio|ao vivo|live|hd|4k|remaster|visualizer|playback|vers(?:ã|a)o karaok|karaok|instrumental|legendad|com letra|cover)[^)\]]*[)\]]/gi, '')
    .replace(/\s*\|.*$/, '')
    .replace(/\s+(?:-|–|—)?\s*(?:playback|karaok[eê]|instrumental)\b.*$/i, '')
    .replace(/\s+(?:-|–|—)\s+(?:clipe|vídeo|video) oficial.*$/i, '')
    .replace(/^(?:playback|karaok[eê]|instrumental)\s*[-–—:]\s*/i, '')
    .replace(/^(?:playback|karaok\S*)\s+(?=\S)/i, '')
    .replace(/^\d{1,3}\s*[-–—.]\s+(?=\S)/, '').replace(/\s*[-–—]\s*$/, '')
    .replace(/\s{2,}/g, ' ').trim();
  let artista = '', musica = t;
  const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (m) { artista = m[1].trim(); musica = m[2].trim(); if (musicaAntes) [artista, musica] = [musica, artista]; }
  else artista = String(canal || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').replace(/\s*oficial$/i, '').trim();
  musica = musica.replace(/\s*(?:ft\.?|feat\.?|part\.?)\s.*$/i, '').replace(/["“”]/g, '').trim();
  return { titulo: musica, artista };
}

/* ---------------- letras (LRCLIB — lrclib.net, base aberta) ---------------- */
const LRCLIB = 'https://lrclib.net/api';
/** a base é gratuita e recusa muitos pedidos seguidos: espera e tenta de novo; se continuar, avisa (não é “não achei”) */
async function pedirLetras(q) {
  for (let i = 0; ; i++) {
    const r = await fetch(`${LRCLIB}/search?${q}`);
    if (r.ok) return r.json();
    if (r.status !== 429 && r.status < 500) return [];
    if (i >= 3) throw new Error('A base de letras está ocupada. Tente de novo daqui a pouco.');
    await new Promise(f => setTimeout(f, 1500 * (i + 1)));
  }
}
export async function buscarLetras(titulo, artista) {
  const q = new URLSearchParams();
  if (artista) { q.set('track_name', titulo); q.set('artist_name', artista); }
  else q.set('q', titulo);
  let l = await pedirLetras(q);
  if (!l.length && artista) l = await pedirLetras(new URLSearchParams({ q: titulo + ' ' + artista }));
  return l.filter(x => !x.instrumental && (x.syncedLyrics || x.plainLyrics))
    .sort((a, b) => (b.syncedLyrics ? 1 : 0) - (a.syncedLyrics ? 1 : 0))
    .slice(0, 12)
    .map(x => ({ id: x.id, titulo: x.trackName, artista: x.artistName, album: x.albumName, duracao: x.duration, lrc: x.syncedLyrics || '', texto: x.plainLyrics || '' }));
}

/* ---------------- nomes das pistas ---------------- */
const TIPOS = [
  ['voz', /voz|vocal|vox|lead|guia(?!r)|cantor/i, 'Voz guia'],
  ['coro', /coro|backing|\bbvs?\b|choir|\bback\b/i, 'Coro'],
  ['bateria', /bateria|drum|bat\b|kick|snare|perc/i, 'Bateria'],
  ['baixo', /baixo|bass/i, 'Baixo'],
  ['violao', /viol[aã]o|acoustic|ac\.? ?gtr|nylon/i, 'Violão'],
  ['guitarra', /guitarra|guitar|gtr|eg\b/i, 'Guitarra'],
  ['teclado', /teclado|keys?\b|piano|synth|pad|org[aã]o|organ/i, 'Teclado'],
  ['sanfona', /sanfona|acorde[oã]o|accordion/i, 'Sanfona'],
  ['metais', /metais|sopro|horn|brass|sax|trompete/i, 'Metais'],
  ['cordas', /cordas|strings|violino/i, 'Cordas'],
  ['click', /click|metr[oô]nomo|clique/i, 'Click'],
  ['guia', /cue|contagem|count/i, 'Guia'],
];
export function tipoDaPista(nomeArquivo) {
  const n = String(nomeArquivo || '').replace(/\.[^.]+$/, '');
  for (const [tipo, re, nome] of TIPOS) if (re.test(n)) return { tipo, nome };
  return { tipo: 'outro', nome: n.replace(/[_-]+/g, ' ').trim().slice(0, 24) || 'Pista' };
}
const ORDEM_PISTAS = ['voz', 'coro', 'bateria', 'baixo', 'violao', 'guitarra', 'teclado', 'sanfona', 'metais', 'cordas', 'outro', 'guia', 'click'];
export const ordemPista = tipo => { const i = ORDEM_PISTAS.indexOf(tipo); return i < 0 ? 10 : i; };

/* ---------------- biblioteca: reconhecer cada arquivo pelo nome ---------------- */
export const EXT_AUDIO = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|webm|weba|mp4|aif|aiff)$/i;
const PARADAS = new Set(('de da do das dos e o a os as um uma no na em pra para com que the of and feat ft part ' +
  'vs multitrack multitracks multipista multipistas stems stem playback pb instrumental karaoke ao vivo live oficial official ' +
  'audio video clipe clip lyric lyrics letra hd hq mp3 wav m4a flac tom key bpm versao version original').split(' '));
const semExt = n => String(n || '').replace(/\.[a-z0-9]{2,4}$/i, '');
const semNumero = n => n.replace(/^\s*\d{1,3}\s*[-._)]+\s*|^\s*\d{1,3}\s+(?=\D)/, '');
/** palavras que contam para comparar nomes (sem acento, sem palavras vazias) */
export function palavras(s) {
  return semAcento(semNumero(semExt(s))).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(t => t && !PARADAS.has(t));
}
/** nome do arquivo arrumado para virar título */
export function limparNome(n) {
  return semNumero(semExt(n).normalize('NFC'))
    .replace(/\.(?:wmv|avi|mp4|mid|kar)$/i, '')
    .replace(/_+/g, ' ')
    .replace(/\s*(?:[=•♪♫]|🎵|🎶)+\s*/gu, ' - ').replace(/\p{Extended_Pictographic}\uFE0F?/gu, ' ')
    .replace(/[([][^)\]]*(?:karaok|play ?back|legendad|back(?:ing)? ?track|instrumental)[^)\]]*[)\]]/gi, ' ')
    .replace(/(?:^|[\s.–—-]+)(?:karaok[eê]|play ?back|back(?:ing)? ?track(?:ing)?|instrumental)(?:\s+(?:e\s+)?(?:legendad[oa]|version|vers[aã]o|com letra|lyrics))*(?:\s*-\s*karafun)?\s*$/i, '')
    .replace(/\s+-\s+kar\s*$/i, '')
    .replace(/^[\s–—-]*(?:karaok[eê]|play ?back)\s*[-–—:]?\s+/i, '')
    .replace(/\s+karaok[eê]\s+\([A-G][#b]?m?\)\s*$/i, '').replace(/\s+karaok[eê]\s+(?=\S)/i, ' - ').replace(/(?:\s+-)+\s+-\s+/g, ' - ')
    .replace(/[([](?:vs|multi ?tracks?|multipistas?|stems?|playback|pb|instrumental|karaok[eê]|ao vivo|live|oficial|official|[aá]udio|lyrics?|letra|hd|tom [^)\]]*)[)\]]/gi, '')
    .replace(/[_]+/g, ' ').replace(/\s{2,}/g, ' ').replace(/^[\s\-–—]+|[\s\-–—]+$/g, '').trim();
}
const ehPista = seg => seg && seg.trim().split(/\s+/).length <= 3 && tipoDaPista(seg).tipo !== 'outro';
const segmentos = n => semExt(n).split(/\s*(?:\s[-–—]\s|[_|()[\]]|\s-|-\s)\s*/).map(s => s.trim()).filter(Boolean);

/**
 * Junta os arquivos em músicas: pasta com várias pistas (bateria, baixo…) é um VS;
 * “Música - Bateria.wav” + “Música - Baixo.wav” também; o resto é um áudio por música.
 * arquivos: [{nome, caminho, blob}] → [{nome, arquivos:[{nome, blob, tipo, nomePista}], modo}]
 */
export function agruparArquivos(arquivos) {
  const grupos = [];
  const soltos = [];
  const porPasta = new Map();
  for (const a of arquivos) {
    const p = (a.caminho || a.nome).split('/'); p.pop();
    const dir = p.join('/');
    if (!porPasta.has(dir)) porPasta.set(dir, []);
    porPasta.get(dir).push(a);
  }
  for (const [dir, lista] of porPasta) {
    const pistas = lista.filter(a => tipoDaPista(a.nome).tipo !== 'outro').length;
    if (dir && lista.length > 1 && pistas >= lista.length / 2) grupos.push({ nome: dir.split('/').pop(), arquivos: lista });
    else soltos.push(...lista);
  }
  const porNome = new Map();
  for (const a of soltos) {
    const seg = segmentos(a.nome);
    let iT = -1;
    for (let i = seg.length - 1; i > 0; i--) if (ehPista(seg[i])) { iT = i; break; }
    if (iT > 0) {
      const nome = seg.filter((_, i) => i !== iT).join(' - ');
      const k = 'n:' + palavras(nome).join(' ');
      if (!porNome.has(k)) porNome.set(k, { nome, arquivos: [] });
      porNome.get(k).arquivos.push(Object.assign({}, a, { pista: seg[iT] }));
    } else grupos.push({ nome: semExt(a.nome), arquivos: [a] });
  }
  for (const g of porNome.values()) {
    if (g.arquivos.length > 1) grupos.push(g);
    else grupos.push({ nome: semExt(g.arquivos[0].nome), arquivos: g.arquivos });
  }
  return grupos.map(g => {
    const arqs = g.arquivos.map(a => { const tp = tipoDaPista(a.pista || a.nome); return { nome: a.nome, blob: a.blob, tipo: tp.tipo, nomePista: tp.nome }; });
    // dois arquivos do mesmo instrumento: o nome do arquivo diferencia (Teclado 1, Piano…)
    const conta = {}; for (const a of arqs) conta[a.tipo] = (conta[a.tipo] || 0) + 1;
    for (const a of arqs) if (conta[a.tipo] > 1) a.nomePista = (limparNome(a.nome).replace(new RegExp('^' + limparNome(g.nome).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[-–—]?\\s*', 'i'), '') || a.nomePista).slice(0, 24);
    arqs.sort((a, b) => ordemPista(a.tipo) - ordemPista(b.tipo) || a.nome.localeCompare(b.nome));
    const nome = limparNome(g.nome) || semExt(g.arquivos[0].nome);
    const modo = arqs.length > 1 ? 'vs' : /playback|instrumental|karaok|\bpb\b/i.test(g.nome) ? 'unico' : 'ia';
    return { nome, arquivos: arqs, modo };
  });
}

/** quanto o nome de um arquivo combina com a música (0 = não combina) */
export function semelhanca(nome, m) {
  // “Oceanos (Onde Meus Pés Podem Falhar)” também vale só como “Oceanos”
  const curto = String(m.titulo || '').replace(/\s*[([][^)\]]*[)\]]/g, '').trim();
  if (curto && curto !== m.titulo) return Math.max(comparar(nome, m, m.titulo), comparar(nome, m, curto));
  return comparar(nome, m, m.titulo);
}
function comparar(nome, m, titulo) {
  const a = new Set(palavras(nome));
  const t = palavras(titulo);
  if (!t.length || !a.size) return 0;
  const ar = palavras(m.artista || '');
  const nt = t.filter(x => a.has(x)).length / t.length;
  const na = ar.length ? ar.filter(x => a.has(x)).length / ar.length : 0;
  const extra = [...a].filter(x => !t.includes(x) && !ar.includes(x)).length / a.size;
  if (nt < 1 && !(nt >= 0.75 && t.length >= 4)) return 0;
  if (!na && extra >= 0.5) return 0;
  return nt * 0.7 + na * 0.3 - extra * 0.2 + (m.pistas && m.pistas.length ? 0 : 0.05);
}

/** liga cada grupo à música que mais combina; cada música recebe um grupo só */
export function ligarGrupos(grupos, lista) {
  const pares = [];
  grupos.forEach((g, i) => lista.forEach(m => { const s = semelhanca(g.nome, m); if (s > 0) pares.push([s, i, m.id]); }));
  pares.sort((a, b) => b[0] - a[0]);
  const usadaG = new Set(), usadaM = new Set();
  for (const g of grupos) g.alvo = 'nova';
  for (const [, i, id] of pares) {
    if (usadaG.has(i) || usadaM.has(id)) continue;
    grupos[i].alvo = id; usadaG.add(i); usadaM.add(id);
  }
  return grupos;
}

export const ICONES = { midi: '🎹', voz: '🎤', coro: '👥', bateria: '🥁', baixo: '🎸', violao: '🪕', guitarra: '🎸', teclado: '🎹', sanfona: '🪗', metais: '🎺', cordas: '🎻', click: '⏱', guia: '📣', outro: '🎵', mix: '🎶', resto: '🎼' };

export const ESTILOS = ['Gospel', 'Católica', 'Sertanejo', 'Pagode', 'Samba', 'MPB / Pop Rock', 'Forró', 'Arrocha', 'Piseiro', 'Seresta', 'Axé', 'Internacional', 'São João', 'Brega', 'Romântico', 'Modão', 'Rock', 'Pop', 'Blues / Soul', 'Instrumental', 'Eletrônica', 'Reggae', 'Bossa Nova', 'Infantil', 'Natal', 'Festas', 'Hinos', 'Clássica', 'Filmes e séries', 'Outros'];

export const formatarTempo = s => { s = Math.max(0, s || 0); const m = Math.floor(s / 60); return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
export const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export { esc };
