/* Palco — acha a letra certa na internet (LRCLIB, base aberta) para as músicas que estão sem letra */
import { buscarLetras, semAcento } from './musica.js';
import { acharArtista } from './artistas.js';

const norma = s => semAcento(s).replace(/&/g, ' e ').replace(/[^a-z0-9]+/g, ' ').trim();
const semParenteses = s => String(s || '').replace(/\s*[([][^)\]]*[)\]]/g, ' ').replace(/\s+(?:ft\.?|feat\.?|part\.?)\s.*$/i, '')
  .replace(/^\s*(?:karaok[eê]|play ?back)\s+(?=\S)/i, '').replace(/(\S\s+\S.*)\s+\d$/, '$1') /* “Inventor De Amores 2”: segunda cópia do arquivo */
  .replace(/\s*[-–]\s*[a-z]{0,3}\d{4,}\s*$/i, '') /* código no fim do nome: “Começo Meio e Fim - PL065305” */
  .replace(/\s{2,}/g, ' ').trim();
const VAZIAS = new Set(['the', 'and', 'dos', 'das', 'banda', 'grupo', 'padre', 'com', 'los', 'las']);
const doCantor = s => norma(s).split(' ').filter(p => p.length > 2 && !VAZIAS.has(p));

/** quantas letras é preciso mudar para um texto virar o outro */
function distancia(a, b) {
  let l = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const n = [i];
    for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    l = n;
  }
  return l[b.length];
}
function mesmoTitulo(a, b) {
  const x = norma(semParenteses(a)) || norma(a), y = norma(semParenteses(b)) || norma(b);
  if (!x || !y) return 0;
  if (x === y || x.replace(/ /g, '') === y.replace(/ /g, '')) return 4;
  const [m, M] = x.length < y.length ? [x, y] : [y, x];
  if (m.split(' ').length > 1 && (' ' + M + ' ').includes(' ' + m + ' ')) return 2;
  return m.length > 9 && M.length < 80 && distancia(x, y) <= Math.max(1, Math.floor(m.length * .12)) ? 1 : 0; // “Aonde você mora” e “Onde você mora”: só vale com o mesmo cantor
}

/** a melhor letra entre as respostas, ou null se nenhuma é com certeza desta música */
function escolher(lista, titulo, artista, dur) {
  const cantor = new Set(doCantor(artista)), palavras = norma(titulo).split(' ').length;
  const l = lista.map(x => {
    const t = mesmoTitulo(titulo, x.titulo), a = doCantor(x.artista).some(p => cantor.has(p)) ? 4 : 0;
    const d = dur && x.duracao ? Math.abs(dur - x.duracao) : 99;
    return { x, t, a, d, n: t + a + (x.lrc ? 2 : 0) + (d < 4 ? 3 : d < 12 ? 1 : 0) };
  }).filter(y => y.t).sort((p, q) => q.n - p.n);
  if (cantor.size) { const certa = l.find(y => y.a); if (certa) return certa.x; }
  // sem o cantor, só vale título igual e pouco comum, ou quando só existe um cantor com essa música
  const iguais = l.filter(y => y.t === 4);
  if (!iguais.length) return null;
  if (palavras >= 3) return iguais[0].x;
  return !cantor.size && new Set(iguais.map(y => doCantor(y.x.artista)[0])).size === 1 ? iguais[0].x : null;
}

/** procura a letra de várias formas: título e cantor, trocados, e só o título */
export async function acharLetra({ titulo, artista = '', dur = 0 }) {
  let t = semParenteses(titulo) || titulo, a = semParenteses(artista);
  if (!a) { const x = acharArtista(t); if (x && x.titulo !== t) { t = x.titulo; a = x.artista; } }
  const um = async (tt, aa, soTitulo) => { const x = escolher(await buscarLetras(tt, soTitulo ? '' : aa), tt, aa, dur); return x && { ...x, cantor: aa || x.artista }; };
  let x = await um(t, a);
  if (!x && a) { x = await um(a, t); if (x && doCantor(x.artista).some(p => doCantor(t).includes(p))) x = { ...x, titulo: a, trocado: true }; else x = null; }
  if (!x && a) x = await um(t, a, true);
  // título escrito um pouco diferente: procura sem a primeira e sem a última palavra
  const p = t.split(/\s+/);
  for (const resto of a && p.length > 2 ? [p.slice(1), p.slice(0, -1)] : []) if (!x) {
    const c = new Set(doCantor(a)), l = (await buscarLetras(`${resto.join(' ')} ${a}`, '')).filter(y => doCantor(y.artista).some(z => c.has(z)));
    const y = escolher(l, t, a, dur); if (y) x = { ...y, cantor: a };
  }
  return x;
}
export const buscaGoogle = m => 'https://www.google.com/search?' + new URLSearchParams({ q: `letra ${m.titulo} ${m.artista || ''}`.trim() });
