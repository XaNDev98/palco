/*
 * Palco — busca dentro do app pela YouTube Data API, com a chave gratuita da própria pessoa.
 * A chave fica só no aparelho e só é enviada ao Google. Cota padrão: umas 100 buscas por dia.
 */
import { separarTitulo } from './musica.js';

const API = 'https://www.googleapis.com/youtube/v3/';
const feitas = new Map(); // repetir a mesma busca não gasta a cota

export const chaveYouTube = {
  get() { try { return localStorage.getItem('palco.chaveYouTube') || ''; } catch { return ''; } },
  set(v) { if (v) localStorage.setItem('palco.chaveYouTube', v); else localStorage.removeItem('palco.chaveYouTube'); feitas.clear(); },
};

async function pedir(caminho, q, chave) {
  let r;
  try { r = await fetch(API + caminho + '?' + new URLSearchParams({ ...q, key: chave })); }
  catch { throw new Error('Sem conexão com o YouTube.'); }
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  const er = j.error || {}, motivos = [(er.errors || []).map(e => e.reason), (er.details || []).map(d => d.reason), er.message].flat().join(' ');
  if (/quota|rateLimit/i.test(motivos)) throw new Error('As buscas de hoje acabaram. O limite do Google volta de madrugada; até lá, use “Abrir no YouTube”.');
  if (/API_KEY_INVALID|keyInvalid|API key not valid/i.test(motivos)) throw new Error('O Google não reconheceu a chave. Confira se copiou inteira.');
  if (/referer|HTTP_REFERRER/i.test(motivos)) throw new Error(`A chave não aceita este endereço. No Google, libere o site ${location.origin}/*`);
  if (/accessNotConfigured|SERVICE_DISABLED|has not been used|API_KEY_SERVICE_BLOCKED/i.test(motivos)) throw new Error('Falta ativar a “YouTube Data API v3” no projeto da chave.');
  throw new Error('O YouTube não respondeu à busca (erro ' + r.status + ').');
}

/** confere a chave com um pedido que quase não gasta a cota */
export const testarChave = chave => pedir('videos', { part: 'id', id: 'dQw4w9WgXcQ' }, chave);

const semHtml = s => new DOMParser().parseFromString(String(s || ''), 'text/html').documentElement.textContent;

export async function buscarNoYouTube(texto) {
  const q = texto.trim().toLowerCase();
  if (feitas.has(q)) return feitas.get(q);
  const j = await pedir('search', { part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '12', regionCode: 'BR', relevanceLanguage: 'pt', q }, chaveYouTube.get());
  const l = (j.items || []).filter(x => x.id && x.id.videoId).map(x => {
    const video = semHtml(x.snippet.title), canal = semHtml(x.snippet.channelTitle), id = x.id.videoId;
    return { ...separarTitulo(video, canal), video, canal, youtube: id, capa: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
  });
  feitas.set(q, l);
  return l;
}
