/*
 * Palco — peças visuais usadas por todos os layouts: ícones, cor de cada
 * instrumento, capas (imagem do vídeo ou cor gerada pelo título) e onda do som.
 */
import { esc } from './musica.js';

const SVG = {
  inicio: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  lista: '<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>',
  mais: '<path d="M12 5.5v13M5.5 12h13"/>',
  estante: '<path d="M4 20V5h4v15zM8 20V8h4v12zM13.2 8.3l3.8-1.1 3.4 12-3.8 1.1zM3 20h18"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  layout: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16M11 10v10"/>',
  tocar: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  feito: '<path d="m5.5 12.5 4.2 4.2 8.8-9.2"/>',
  alca: '<path d="M5 9h14M5 15h14"/>',
  proxima: '<path d="M6 6v12l9-6zM18 6v12" fill="currentColor"/>',
  anterior: '<path d="M18 6v12l-9-6zM6 6v12" fill="currentColor"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  voltar: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  baixar: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  marcar: '<path d="M6 20V4.5h11l-2.5 4 2.5 4H6"/>',
  nuvem: '<path d="M7 18.5a4.2 4.2 0 0 1-.4-8.4 5.6 5.6 0 0 1 10.8 1.3 3.6 3.6 0 0 1-.4 7.1z"/>',
  lixo: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>',
  microfone: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
  vozes: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M15.5 5.8a3 3 0 0 1 0 5.4M17 14.2a5.5 5.5 0 0 1 3.5 4.8"/>',
  tambor: '<ellipse cx="12" cy="9.5" rx="8" ry="3.2"/><path d="M4 9.5v6.3C4 17.6 7.6 19 12 19s8-1.4 8-3.2V9.5M15 9l4.5-5.5M9 9 4.5 3.5"/>',
  violao: '<path d="m14 10 5.5-5.5M18 3l3 3M13.2 9.2c-1.3-1.3-3.3-1.2-4.4-.1-.8.8-.7 1.700-1.700 2.100-1.100.5-2.200.4-3 1.300-1.500 1.500-1.300 4.200.5 6s4.500 2 6 .5c.9-.8.8-1.900 1.300-3 .4-1 1.300-.9 2.100-1.700 1.100-1.100 1.200-3.100-.8-5.100z"/><circle cx="10.300" cy="13.700" r="1.300"/>',
  teclas: '<rect x="3.500" y="5.500" width="17" height="13" rx="2"/><path d="M9.200 18.500v-5M14.800 18.500v-5M8 5.500v8h2.400v-8M13.600 5.500v8H16v-8"/>',
  sopro: '<path d="M4 10.500h8c3 0 5-1.500 7.500-4v11c-2.500-2.500-4.500-4-7.500-4H4zM8 13.500V17h4v-3.500"/>',
  metronomo: '<path d="M9 4h6l3.500 16h-13zM12 16l5.500-9M7 15.500h10"/>',
  nota: '<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.500" cy="17.500" r="2.500"/><circle cx="16.500" cy="15.500" r="2.500"/>',
};
/** cartão que leva aos VS grátis */
export const conviteVS = () => `<a class="vs-convite" href="#/gratis"><span class="vs-ico">${ico('baixar')}</span><span class="vs-txt"><b>Baixar VS grátis</b><small>Rock, pop, blues, gospel e outros</small></span><i>›</i></a>`;
export const ico = (nome, classe = '') => `<svg class="ico ${classe}" viewBox="0 0 24 24" aria-hidden="true">${SVG[nome] || SVG.nota}</svg>`;

const ICO_PISTA = { voz: 'microfone', coro: 'vozes', bateria: 'tambor', baixo: 'violao', violao: 'violao', guitarra: 'violao', teclado: 'teclas', sanfona: 'teclas', metais: 'sopro', click: 'metronomo', guia: 'marcar' };
export const icoPista = tipo => ico(ICO_PISTA[tipo] || 'nota');

const CORES = {
  voz: '#ff6b5e', coro: '#f06fae', bateria: '#ffb23f', baixo: '#43c38a', violao: '#d69250', guitarra: '#f5813f',
  teclado: '#5b9dff', sanfona: '#b58cff', metais: '#dfbd3c', cordas: '#9d86f7', click: '#969db2', guia: '#969db2',
  outro: '#3fbfd1', resto: '#5b9dff', mix: '#ffb23f',
};
export const corPista = tipo => CORES[tipo] || CORES.outro;

/* capas: imagem do vídeo ou, sem ela, uma cor tirada do título (sempre a mesma) */
const CAPAS = [['#6a4fc4', '#3a2a7d'], ['#c44f6b', '#7a2743'], ['#1f8f84', '#10504b'], ['#3a76c9', '#1f4078'], ['#c9772f', '#7c4212'], ['#8a4fb8', '#4c2570'], ['#4c8f3c', '#27521d'], ['#b8453a', '#6e211b']];
export function capaHtml(m, classe = '') {
  let h = 0; for (const c of String(m.titulo || '') + (m.artista || '')) h = (h * 31 + c.codePointAt(0)) >>> 0;
  const [a, b] = CAPAS[h % CAPAS.length];
  const letra = [...String(m.titulo || '?').trim()][0] || '?';
  return `<span class="capa ${classe}" style="--c1:${a};--c2:${b}"><i>${esc(letra.toUpperCase())}</i>${m.capa ? `<img src="${esc(m.capa)}" alt="" loading="lazy">` : ''}</span>`;
}
// sem internet e sem a imagem guardada: fica a capa colorida que está por baixo
document.addEventListener('error', e => { if (e.target.matches && e.target.matches('.capa img')) e.target.remove(); }, true);

/* ---- medida do áudio (duração e onda), guardada na música ---- */
export const chaveAudio = m => (m.pistas || []).map(p => p.audio).join() || (m.youtube ? 'yt:' + m.youtube : '');
export const medidaDe = m => (m.medida && m.medida.de === chaveAudio(m) ? m.medida : null);
export const duracaoDe = m => { const x = medidaDe(m); return x ? x.dur : 0; };

/** duração sem decodificar o arquivo inteiro (0 quando o navegador não souber) */
export function duracaoDoBlob(blob) {
  return new Promise(ok => {
    const a = new Audio(), url = URL.createObjectURL(blob);
    const fim = d => { clearTimeout(t); URL.revokeObjectURL(url); a.removeAttribute('src'); ok(Number.isFinite(d) ? d : 0); };
    const t = setTimeout(() => fim(0), 8000);
    a.preload = 'metadata';
    a.onloadedmetadata = () => fim(a.duration);
    a.onerror = () => fim(0);
    a.src = url;
  });
}

/** altura de cada barra (0 a 1) somando só o que está tocando no mixer */
export function barrasDaOnda(m, aj) {
  const x = medidaDe(m); if (!x || !x.ondas || !x.ondas.length) return [];
  const solo = m.pistas.some(p => aj.solo[p.id]);
  const n = x.ondas[0].length;
  const soma = ganho => Array.from({ length: n }, (_, i) => Math.sqrt(x.ondas.reduce((s, o, k) => s + (o[i] * ganho(m.pistas[k])) ** 2, 0)));
  const topo = Math.max(...soma(() => 1), 0.0001);
  return soma(p => {
    if (!p || aj.mudo[p.id] || (solo && !aj.solo[p.id])) return 0;
    const v = aj.vol[p.id] != null ? aj.vol[p.id] : 1;
    return v * v;
  }).map(v => Math.min(1, v / topo));
}
export const caminhoDaOnda = b => b.map((v, i) => { const h = Math.max(2, v * 46); return `M${i * 4 + 2} ${(24 - h / 2).toFixed(1)}v${h.toFixed(1)}`; }).join('');
export function ondaHtml(barras) {
  if (!barras.length) return '';
  const svg = c => `<svg class="${c}" viewBox="0 0 ${barras.length * 4} 48" preserveAspectRatio="none" aria-hidden="true"><path d="${caminhoDaOnda(barras)}"/></svg>`;
  return svg('o-base') + svg('o-feito');
}

/* ---- data do repertório ("2026-12-27T19:00") ---- */
export function quandoTxt(q, curto = false) {
  const d = q ? new Date(q) : null;
  if (!d || isNaN(d)) return '';
  const dia = d.toLocaleDateString('pt-BR', curto ? { day: '2-digit', month: '2-digit' } : { weekday: 'long', day: 'numeric', month: 'long' });
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return dia[0].toUpperCase() + dia.slice(1) + ', ' + hora;
}
export function duracaoTxt(seg) {
  const min = Math.round(seg / 60);
  if (!seg) return '';
  return min < 1 ? 'menos de 1 min' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}
/** o repertório da vez: o próximo pela data (vale até o fim do dia) ou o mexido por último */
export function repertorioDaVez(reps) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const futuros = reps.filter(r => r.quando && new Date(r.quando) >= hoje).sort((a, b) => new Date(a.quando) - new Date(b.quando));
  return futuros[0] || reps[0] || null;
}
