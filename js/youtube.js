/*
 * Palco — música que toca pelo player oficial do YouTube (IFrame Player API).
 * O vídeo fica sempre visível na tela; o app só lê a posição para acompanhar com a letra
 * e manda tocar, pausar, ir a um ponto e mudar a velocidade. Nenhum áudio é copiado.
 */
import { motor } from './motor.js';

export const VELOCIDADES = [0.5, 0.75, 1, 1.25, 1.5];
const ERROS = {
  2: 'O link deste vídeo não é válido.',
  5: 'O YouTube não conseguiu tocar este vídeo aqui.',
  100: 'Este vídeo foi apagado ou é particular.',
  101: 'O dono deste vídeo não deixa tocar fora do YouTube.',
  150: 'O dono deste vídeo não deixa tocar fora do YouTube.',
  153: 'O YouTube recusou tocar o vídeo aqui.',
};

let api = null;
function carregarApi() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (api) return api;
  api = new Promise((ok, erro) => {
    const s = document.createElement('script');
    const falhou = () => { clearTimeout(t); api = null; s.remove(); erro(new Error('O YouTube não abriu. Esta música precisa de internet.')); };
    const t = setTimeout(falhou, 20000);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(t); ok(); };
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = falhou;
    document.head.append(s);
  });
  return api;
}

const Y = { id: '', player: null, caixa: null, pronto: false, vez: 0, relogio: 0, est: -1, alvo: null, querTocar: false, tempo: 1, cru: -1, em: 0, silencio: 0, saltoT: 0, travou: 0, opc: {} };

/** posição atual: a do player, completada pelo relógio entre uma leitura e outra */
function ler() {
  const p = Y.player, e = motor.estado;
  if (!p || !Y.pronto || !p.getCurrentTime) return;
  const agora = performance.now(), tocando = Y.est === 1 || (Y.est === 3 && Y.querTocar);
  const cru = p.getCurrentTime() || 0, dur = p.getDuration() || 0;
  if (cru !== Y.cru) { Y.cru = cru; Y.em = agora; }
  if (Y.alvo == null && agora > Y.silencio) {
    let pos = cru + (Y.est === 1 ? Math.min(1, (agora - Y.em) / 1000 * Y.tempo) : 0);
    if (Y.est === 1 && pos < e.pos && e.pos - pos < 0.6) pos = e.pos; // não deixa a letra piscar para trás
    e.pos = dur ? Math.min(pos, dur) : pos;
  }
  if (dur && dur !== e.dur) { e.dur = dur; if (Y.opc.aoDurar) Y.opc.aoDurar(dur); }
  e.tocando = tocando;
  motor.avisar({ type: 'pos' });
}

function mudou(est) {
  Y.est = est;
  if (est === 1) {
    clearTimeout(Y.travou);
    Y.querTocar = true;
    if (Y.alvo != null) { Y.player.seekTo(Y.alvo, true); Y.silencio = performance.now() + 500; Y.alvo = null; }
    Y.player.setPlaybackRate(Y.tempo);
    if (Y.opc.aoTocar) Y.opc.aoTocar();
  } else if (est === 2) Y.querTocar = false;
  else if (est === 0) { Y.querTocar = false; motor.estado.tocando = false; motor.avisar({ type: 'ended' }); return; }
  ler();
}

function mandarTocar() {
  Y.player.playVideo();
  // no celular o navegador pode exigir o toque no próprio vídeo
  clearTimeout(Y.travou);
  const vez = Y.vez;
  Y.travou = setTimeout(() => { if (vez === Y.vez && Y.est !== 1 && Y.est !== 3 && Y.querTocar && Y.opc.aoTravar) Y.opc.aoTravar(); }, 4000);
}

/** o que o motor chama enquanto a música é do YouTube */
const controle = {
  tocar() { Y.querTocar = true; if (Y.pronto) mandarTocar(); },
  pausar() { Y.querTocar = false; clearTimeout(Y.travou); if (Y.pronto && (Y.est === 1 || Y.est === 3)) Y.player.pauseVideo(); },
  ir(seg) {
    const t = Math.max(0, seg);
    motor.estado.pos = t;
    if (!Y.pronto || Y.est === -1 || Y.est === 5) { Y.alvo = t; return; } // antes de começar, ir a um ponto faria o vídeo tocar sozinho
    Y.silencio = performance.now() + 900;
    clearTimeout(Y.saltoT);
    Y.saltoT = setTimeout(() => { if (Y.pronto) { Y.player.seekTo(t, true); Y.cru = -1; } }, 120);
  },
  parametros(p) { if (p.tempo) { Y.tempo = p.tempo; if (Y.pronto) Y.player.setPlaybackRate(p.tempo); } },
};

/** abre o vídeo dentro da caixa; se ela já tem o player, só troca o vídeo */
export async function abrirYouTube(caixa, id, opc = {}) {
  const vez = ++Y.vez;
  clearTimeout(Y.travou); clearTimeout(Y.saltoT);
  const reusar = Y.player && Y.pronto && Y.caixa === caixa && caixa.querySelector('iframe');
  if (!reusar) desmontar();
  Object.assign(Y, { id, caixa, opc, est: -1, alvo: opc.inicio || null, querTocar: !!opc.tocar, tempo: opc.tempo || 1, cru: -1, silencio: 0 });
  Object.assign(motor.estado, { pos: opc.inicio || 0, dur: 0, tocando: false, contagem: 0 });
  motor.usar(controle);
  if (reusar) { Y.player.cueVideoById(id); if (Y.querTocar) mandarTocar(); return; }
  caixa.innerHTML = '<p class="yt-espera">Abrindo o YouTube…</p>';
  try { await carregarApi(); }
  catch (e) { if (vez === Y.vez && opc.aoErro) opc.aoErro(e.message); return; }
  if (vez !== Y.vez) return;
  const alvo = document.createElement('div');
  caixa.replaceChildren(alvo);
  Y.player = new window.YT.Player(alvo, {
    width: '100%', height: '100%', videoId: id,
    playerVars: { playsinline: 1, rel: 0, iv_load_policy: 3, origin: location.origin },
    events: {
      onReady: () => { if (Y.caixa !== caixa) return; Y.pronto = true; if (Y.querTocar) mandarTocar(); ler(); },
      onStateChange: ev => { if (Y.caixa === caixa) mudou(ev.data); },
      onError: ev => { if (Y.caixa === caixa) { clearTimeout(Y.travou); Y.querTocar = false; if (Y.opc.aoErro) Y.opc.aoErro(ERROS[ev.data] || 'O YouTube não conseguiu tocar este vídeo.'); } },
    },
  });
  Y.relogio = setInterval(ler, 100);
}

function desmontar() {
  clearInterval(Y.relogio);
  const p = Y.player, c = Y.caixa;
  Object.assign(Y, { player: null, caixa: null, pronto: false, est: -1 });
  try { if (p && p.destroy) p.destroy(); } catch { }
  if (c) c.replaceChildren();
}
export function fecharYouTube() {
  if (!Y.caixa) return;
  Y.vez++;
  clearTimeout(Y.travou); clearTimeout(Y.saltoT);
  desmontar();
  motor.usar(null);
  Object.assign(motor.estado, { pos: 0, dur: 0, tocando: false, contagem: 0 });
}
/** mostra um aviso no lugar do vídeo (o player sai) */
export function avisoNoVideo(html) {
  const c = Y.caixa; if (!c) return;
  desmontar();
  Y.caixa = c;
  c.innerHTML = html;
}
