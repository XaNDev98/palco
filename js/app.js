/* Palco — telas e navegação. */
import { musicas, audios, repertorios, uid, pedirPersistencia, espaco } from './db.js';
import { motor } from './motor.js';
import {
  lerCifra, cifraHtml, acordesDaCifra, transporTom, lerLRC, escreverLRC, temSync,
  idYouTube, fichaYouTube, buscarLetras, tipoDaPista, ICONES, ESTILOS, formatarTempo, semAcento, esc,
  EXT_AUDIO, palavras, agruparArquivos, ligarGrupos, ordemPista, tocaYouTube, semSom, semisDe, buscaYouTube,
} from './musica.js';
import {
  ico, icoPista, corPista, capaHtml, chaveAudio, medidaDe, duracaoDe, duracaoDoBlob,
  barrasDaOnda, caminhoDaOnda, ondaHtml, quandoTxt, duracaoTxt, repertorioDaVez,
  conviteVS,
} from './visual.js';
import { telaGratis, baixandoVS } from './gratis.js';
import { EXT_MIDI, preparandoMidi, ehMidi, lerMidi, fecharLeitor, porMidi, prepararMidi } from './midi.js';
import { abrirYouTube, fecharYouTube, avisoNoVideo, VELOCIDADES } from './youtube.js';
import { chaveYouTube, testarChave, buscarNoYouTube } from './busca-youtube.js';
import { LAYOUTS, escolhaLayoutHtml, linhaMusica, aberturaHtml, inicioHtml, listaCompacta } from './inicio.js';
import { fila, quemTxt, inicial, arrastavel } from './fila.js';
import { acharLetra, buscaGoogle } from './letras.js';
import { telaNuvem, conviteNuvem, itemNuvem, linhaArtista, artistasNaNuvem, buscarNaNuvem, gruposDaNuvem, baixarGrupo, garantirAcesso, separarNome, prepararNuvem, atualizarSePreciso, baixandoNuvem } from './nuvem.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const tela = $('#tela');
const prefs = {
  get(k, d) { try { const v = localStorage.getItem('palco.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { localStorage.setItem('palco.' + k, JSON.stringify(v)); },
};

/* ---------------- tema: escuro (padrão), claro ou automático ---------------- */
const temaClaroNoAparelho = matchMedia('(prefers-color-scheme: light)');
function aplicarTema() {
  const p = prefs.get('tema', 'escuro');
  const claro = p === 'claro' || (p === 'auto' && temaClaroNoAparelho.matches);
  document.documentElement.dataset.tema = claro ? 'claro' : 'escuro';
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = claro ? '#f5f3ee' : '#0c0d12';
}
temaClaroNoAparelho.addEventListener('change', aplicarTema);
aplicarTema();

/* ---------------- avisos e janelas ---------------- */
let avisoT = 0;
function aviso(txt, ms = 2600) {
  const a = $('#aviso');
  a.textContent = txt; a.classList.add('on');
  clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('on'), ms);
}
function janela(html, { fechavel = true, classe = '' } = {}) {
  const c = $('#camada');
  c.innerHTML = `<div class="janela ${classe}" role="dialog" aria-modal="true">${html}</div>`;
  c.hidden = false;
  const fechar = () => { c.hidden = true; c.innerHTML = ''; c.onclick = null; };
  c.onclick = e => { if (fechavel && (e.target === c || e.target.closest('[data-fechar]'))) fechar(); };
  return { el: c.firstElementChild, fechar };
}
function confirmar(txt, sim = 'Confirmar') {
  return new Promise(ok => {
    const j = janela(`<p class="j-txt">${esc(txt)}</p><div class="j-bts"><button class="bt" data-fechar>Cancelar</button><button class="bt bt-perigo" data-sim>${esc(sim)}</button></div>`);
    j.el.querySelector('[data-sim]').onclick = () => { j.fechar(); ok(true); };
    const c = $('#camada'); const old = c.onclick;
    c.onclick = e => { if (e.target === c || e.target.closest('[data-fechar]')) { old(e); ok(false); } };
  });
}
function perguntar(titulo, valor = '', rot = 'Salvar') {
  return new Promise(ok => {
    const j = janela(`<h3>${esc(titulo)}</h3><input class="campo" value="${esc(valor)}"><div class="j-bts"><button class="bt" data-fechar>Cancelar</button><button class="bt bt-pri" data-sim>${esc(rot)}</button></div>`);
    const inp = j.el.querySelector('input'); inp.focus(); inp.select();
    const vai = () => { const v = inp.value.trim(); j.fechar(); ok(v || null); };
    j.el.querySelector('[data-sim]').onclick = vai;
    inp.onkeydown = e => { if (e.key === 'Enter') vai(); };
  });
}

/* ---------------- estado do player ---------------- */
const P = {
  musica: null,       // música carregada no motor
  aj: null,           // ajustes da música (tom, velocidade, mixer)
  carregando: false,
  aba: prefs.get('aba', 'letra'),
  linhas: [],         // letra sincronizada
  linhaAtual: -1,
  sync: null,         // modo de sincronizar a letra
  rep: null,          // repertório em execução {id, musicas, i}
};
const VERSAO_APP = 24; // igual ao número em sw.js
const ajPadrao = () => ({ semis: 0, tempo: 1, vol: {}, mudo: {}, solo: {}, atraso: 0, fonte: 1, semisCifra: 0 });

let salvarAjT = 0;
function salvarAjustes() {
  clearTimeout(salvarAjT);
  salvarAjT = setTimeout(guardarAjustes, 600);
}
function guardarAjustes() {
  clearTimeout(salvarAjT); salvarAjT = 0;
  if (P.musica) { P.musica.ajustes = P.aj; musicas.salvar(P.musica); }
}

/* ---------------- música que toca pelo YouTube ---------------- */
let ytVolta = null; // onde o vídeo parou, para continuar ao trocar de layout ou voltar da edição
function abrirVideo(m) {
  const cx = $('#yt'); if (!cx) return;
  cx.hidden = false;
  cx.parentElement.classList.add('com-yt');
  if (P.musica && P.musica.id === m.id && motor.externo && cx.querySelector('iframe')) return;
  if (!motor.externo) motor.pausar();
  P.musica = m;
  P.aj = Object.assign(ajPadrao(), m.ajustes || {});
  P.linhas = lerLRC(m.lrc);
  P.linhaAtual = -1;
  P.sync = null;
  const tempo = VELOCIDADES.reduce((a, b) => (Math.abs(b - P.aj.tempo) < Math.abs(a - P.aj.tempo) ? b : a));
  P.aj.tempo = tempo;
  const v = ytVolta && ytVolta.id === m.id && ytVolta.video === m.youtube && Date.now() - ytVolta.quando < 600000 && !$('.palco') && !P.doInicio ? ytVolta : null; // no modo palco e na fila começa sempre do início
  ytVolta = null;
  if ('mediaSession' in navigator) { // quem cuida dos botões do aparelho agora é o próprio YouTube
    navigator.mediaSession.metadata = null;
    for (const a of ['play', 'pause', 'seekbackward', 'seekforward', 'nexttrack', 'previoustrack']) try { navigator.mediaSession.setActionHandler(a, null); } catch { }
  }
  abrirYouTube(cx, m.youtube, {
    tempo, inicio: v ? v.pos : 0, tocar: !!(v && v.tocando && Date.now() - v.quando < 4000),
    aoTocar: () => { $('#yt')?.classList.remove('chamar'); manterTelaAcesa(true); },
    aoTravar: () => { $('#yt')?.classList.add('chamar'); aviso('Toque no ▶ do próprio vídeo para começar.', 5000); },
    aoDurar: dur => { if (P.musica === m && Math.abs(duracaoDe(m) - dur) > 1) { m.medida = { de: chaveAudio(m), dur }; musicas.salvar(m); } },
    aoErro: txt => {
      avisoNoVideo(`<div class="yt-erro"><p>${esc(txt)}</p><div class="linha-bts"><button class="bt bt-pri bt-peq" data-acao="yt-trocar">Pôr outro vídeo</button><a class="bt bt-peq" href="https://youtu.be/${esc(m.youtube)}" target="_blank" rel="noopener">Abrir no YouTube ↗</a></div></div>`);
      atualizarTransporte();
    },
  });
}
/** o vídeo precisa ficar à vista: ao sair da tela, ele para */
function largarVideo() {
  if (!motor.externo) return;
  if (P.musica) {
    ytVolta = { id: P.musica.id, video: P.musica.youtube, pos: motor.estado.pos, tocando: motor.estado.tocando, quando: Date.now() };
    if (salvarAjT) guardarAjustes();
  }
  fecharYouTube();
  P.musica = null;
  manterTelaAcesa(false);
}
/** chave gratuita do Google, criada pela pessoa, para ver os resultados do YouTube dentro do app */
function janelaChave(aoGuardar) {
  const j = janela(`<h3>Busca do YouTube dentro do Palco</h3>
    <p class="j-txt">O Google pede uma chave gratuita, que você cria uma vez na sua conta (é mais fácil no computador):</p>
    <ol class="passos">
      <li>Abra a <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">YouTube Data API v3 ↗</a>, crie um projeto se ele pedir e toque em <b>Ativar</b>.</li>
      <li>Em <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Credenciais ↗</a>, toque em <b>Criar credenciais › Chave de API</b>.</li>
      <li>Na chave, em <b>Restrições de aplicativo › Sites</b>, ponha <b class="copiavel">${esc(location.origin)}/*</b>. Assim ela só funciona no Palco.</li>
      <li>Copie a chave e cole aqui.</li>
    </ol>
    <input class="campo" id="ytchave" type="password" autocomplete="off" placeholder="Chave de API" aria-label="Chave de API do YouTube" value="${esc(chaveYouTube.get())}">
    <p class="ajuda" id="ytchave-st">Ela fica só neste aparelho e só é enviada ao Google. O limite gratuito é de umas 100 buscas por dia.</p>
    <div class="j-bts">${chaveYouTube.get() ? '<button class="bt" data-tirar>Tirar a chave</button>' : ''}<button class="bt" data-fechar>Cancelar</button><button class="bt bt-pri" data-ok>Conferir e guardar</button></div>`);
  j.el.onclick = async e => {
    if (e.target.closest('[data-tirar]')) { chaveYouTube.set(''); j.fechar(); aviso('Chave retirada.'); aoGuardar(); return; }
    const ok = e.target.closest('[data-ok]'); if (!ok) return;
    const v = $('#ytchave').value.trim(), st = $('#ytchave-st');
    if (!v) { $('#ytchave').focus(); return; }
    ok.disabled = true; st.textContent = 'Conferindo com o Google…';
    try { await testarChave(v); chaveYouTube.set(v); j.fechar(); aviso('Pronto: a busca do YouTube agora aparece dentro do Palco.', 4000); aoGuardar(); }
    catch (err) { ok.disabled = false; st.innerHTML = `<span class="sem">${esc(err.message)}</span>`; }
  };
}
/** de volta do YouTube com o link copiado: usa sozinho, se a pessoa já deixou o Palco colar antes */
async function voltarDoYouTube() {
  const para = prefs.get('ytPara', null);
  if (!para || document.visibilityState !== 'visible' || !document.hasFocus() || Date.now() - para.quando > 20 * 60000 || Date.now() - para.quando < 1500) return;
  try {
    if ((await navigator.permissions.query({ name: 'clipboard-read' })).state !== 'granted') return;
    const vid = idYouTube((await navigator.clipboard.readText()).trim());
    if (!vid || vid === prefs.get('ytUltimo', '')) return;
    prefs.set('ytUltimo', vid); prefs.set('ytPara', null);
    if (para.id) { $('#camada').click(); await usarVideo(para.id, vid); return; }
    const q = $('#q'); if (q) { q.value = 'https://youtu.be/' + vid; q.oninput(); }
  } catch { }
}
window.addEventListener('focus', voltarDoYouTube);

/** pôr (ou trocar) o vídeo de uma música: procurar no YouTube e colar o link */
function janelaVideo(m) {
  const comChave = !!chaveYouTube.get();
  const j = janela(`<h3>${m.youtube ? 'Pôr outro vídeo' : 'Tocar pelo YouTube'}</h3>
    ${comChave ? '<p class="j-txt">Escolha a versão:</p>' : '<p class="j-txt"><b>1.</b> Procure no YouTube a versão que você quer e copie o link (Compartilhar › Copiar link).</p>'}
    <div class="yt-procurar">${[['playback', 'Playback'], ['karaokê', 'Karaokê'], ['', 'Original']].map(([x, n]) => comChave ? `<button class="chip" data-ver="${x}">${n}</button>` : `<a class="bt bt-peq" data-procurar href="${esc(buscaYouTube(m, x))}" target="_blank" rel="noopener">${n} ↗</a>`).join('')}</div>
    <div id="ytver"></div>
    <p class="j-txt">${comChave ? 'Ou cole um link:' : '<b>2.</b> Volte aqui e cole o link.'}</p>
    <div class="linha-in"><input class="campo" id="ytlink" placeholder="https://youtu.be/…" autocomplete="off" aria-label="Link do YouTube"><button class="bt" data-colar>Colar</button></div>
    <p class="ajuda">Precisa de internet. Pelo YouTube não dá para mudar o tom do som nem tirar instrumentos: procure uma versão no seu tom.</p>
    <div class="j-bts"><button class="bt" data-fechar>Cancelar</button><button class="bt bt-pri" data-ok>Usar este vídeo</button></div>`);
  const inp = $('#ytlink');
  const usar = async () => {
    const vid = idYouTube(inp.value);
    if (!vid) { aviso('Cole um link do YouTube.'); inp.focus(); return; }
    j.fechar();
    prefs.set('ytPara', null);
    await usarVideo(m.id, vid);
  };
  const ver = async x => {
    for (const b of $$('[data-ver]', j.el)) b.classList.toggle('on', b.dataset.ver === x);
    const el = $('#ytver'); el.dataset.x = x; el.innerHTML = '<p class="ajuda">Procurando no YouTube…</p>';
    let html;
    try { html = `<ul class="lista yt-versoes">${(await buscarNoYouTube([m.titulo, m.artista, x].filter(Boolean).join(' '))).map(v => `<li><button class="item" data-versao="${v.youtube}">${capaHtml(v)}<span class="item-txt"><b class="duas-linhas">${esc(v.video)}</b><small>${esc(v.canal)}</small></span></button></li>`).join('') || '<li class="vazio-li">Nenhum vídeo encontrado.</li>'}</ul>`; }
    catch (err) { html = `<p class="ajuda">${esc(err.message)}</p>`; }
    if (el.isConnected && el.dataset.x === x) el.innerHTML = html;
  };
  if (comChave) ver('playback');
  j.el.onclick = async e => {
    const vb = e.target.closest('[data-ver]'), vs = e.target.closest('[data-versao]');
    if (vb) ver(vb.dataset.ver);
    else if (vs) { inp.value = 'https://youtu.be/' + vs.dataset.versao; usar(); }
    else if (e.target.closest('[data-procurar]')) prefs.set('ytPara', { id: m.id, quando: Date.now() }); // se a pessoa compartilhar o vídeo com o Palco, ele vem para esta música
    else if (e.target.closest('[data-colar]')) {
      try { inp.value = (await navigator.clipboard.readText()).trim(); } catch { inp.focus(); aviso('Toque e segure no campo e escolha “Colar”.', 3500); return; }
      if (idYouTube(inp.value)) usar(); else aviso('O que você copiou não é um link do YouTube.', 3500);
    } else if (e.target.closest('[data-ok]')) usar();
  };
  inp.onkeydown = e => { if (e.key === 'Enter') usar(); };
}
async function guardarVideo(id, vid) {
  if (P.musica && P.musica.id === id && salvarAjT) guardarAjustes();
  const m = await musicas.pegar(id); if (!m) return false;
  if (m.youtube !== vid) {
    m.youtube = vid;
    m.capa = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
    if (m.ajustes) { m.ajustes.atraso = 0; m.ajustes.acertada = false; } // outra gravação: a letra precisa ser acertada de novo
    await musicas.salvar(m);
  }
  return true;
}
async function usarVideo(id, vid) {
  if (!await guardarVideo(id, vid)) return;
  if (P.musica && P.musica.id === id && !motor.externo) { motor.pausar(); P.musica = null; }
  P.tocarAoAbrir = id;
  const h = '#/m/' + encodeURIComponent(id);
  if (location.hash === h || location.hash.startsWith('#/palco/')) rotear(); else location.hash = h;
}

/** devolve false se a pessoa já abriu outra música enquanto esta era preparada */
let abrindo = 0;
async function abrirNoMotor(m) {
  const vez = ++abrindo;
  if (tocaYouTube(m)) { abrirVideo(m); return; }
  if (motor.externo) { fecharYouTube(); P.musica = null; }
  const cx = $('#yt'); if (cx) { cx.hidden = true; cx.parentElement.classList.remove('com-yt'); }
  if (ehMidi(m)) {
    motor.pausar();
    const pronta = await prepararMidi(m.id, (texto, f) => {
      const el = vez === abrindo && $('#carregando');
      if (el) el.innerHTML = `<p>${esc(texto)}</p><div class="progresso"><i style="width:${(f * 100).toFixed(0)}%"></i></div><p class="sub">Só na primeira vez que este MIDI abre.</p>`;
    });
    if (vez !== abrindo) return false;
    if (!pronta) throw new Error('Esta música foi apagada.');
    Object.assign(m, pronta);
    if (pronta.medida === undefined) delete m.medida;
  }
  if (P.musica && P.musica.id === m.id) {
    if (chaveAudio(P.musica) === chaveAudio(m)) { P.musica = m; P.linhas = lerLRC(m.lrc); P.linhaAtual = -1; return; }
    if (motor.estado.tocando || motor.estado.contagem) return; // o áudio mudou (IA terminou): termina de tocar o que já estava
  }
  motor.pausar();
  P.carregando = true;
  P.musica = m;
  P.aj = Object.assign(ajPadrao(), m.ajustes || {});
  P.linhas = lerLRC(m.lrc);
  P.linhaAtual = -1;
  P.sync = null;
  const barra = $('#carregando');
  try {
    const ondas = await motor.carregar(m, (i, n) => { if (barra) barra.textContent = `Abrindo pista ${i + 1} de ${n}…`; });
    const med = medidaDe(m);
    if (m.pistas.length && (!med || !med.ondas)) { m.medida = { de: chaveAudio(m), dur: motor.estado.dur, ondas }; musicas.salvar(m); }
    motor.parametros({ semis: P.aj.semis, tempo: P.aj.tempo });
    motor.mixer(m.pistas, P.aj);
  } catch (e) {
    P.musica = null;
    throw e;
  } finally { P.carregando = false; }
  sessaoMidia();
}

function tomAtual() {
  const m = P.musica; if (!m) return '';
  return m.tom ? transporTom(m.tom, tocaYouTube(m) ? P.aj.semisCifra : P.aj.semis) : '';
}
function batidaSeg() {
  const bpm = P.musica && P.musica.bpm;
  return (bpm ? 60 / bpm : 0.7) / (P.aj ? P.aj.tempo : 1);
}
async function tocarPausar() {
  if (!P.musica || P.carregando) return;
  if (semSom(P.musica)) { aviso('Esta música ainda não tem áudio. Escolha um arquivo ou um vídeo do YouTube.', 3500); return; }
  if (motor.estado.tocando || motor.estado.contagem) { motor.pausar(); motor.estado.contagem = 0; atualizarTransporte(); return; }
  const cont = !motor.externo && prefs.get('contagem', true) && motor.estado.pos < 0.3 ? prefs.get('batidas', 4) : 0;
  await motor.tocar({ contagem: cont, batida: batidaSeg(), som: prefs.get('contagemSom', false) });
  manterTelaAcesa(true);
  atualizarTransporte();
}

/* tela acesa enquanto toca */
let wake = null;
async function manterTelaAcesa(on) {
  try {
    if (on && !wake && 'wakeLock' in navigator) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
    else if (!on && wake) { await wake.release(); wake = null; }
  } catch { }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && motor.estado.tocando) manterTelaAcesa(true); });

function sessaoMidia() {
  if (!('mediaSession' in navigator) || !P.musica) return;
  const m = P.musica;
  navigator.mediaSession.metadata = new MediaMetadata({ title: m.titulo, artist: m.artista || '', album: 'Palco', artwork: m.capa ? [{ src: m.capa, sizes: '480x360', type: 'image/jpeg' }] : [] });
  navigator.mediaSession.setActionHandler('play', () => { if (!motor.estado.tocando) tocarPausar(); });
  navigator.mediaSession.setActionHandler('pause', () => { if (motor.estado.tocando) tocarPausar(); });
  navigator.mediaSession.setActionHandler('seekbackward', () => motor.ir(Math.max(0, motor.estado.pos - 10)));
  navigator.mediaSession.setActionHandler('seekforward', () => motor.ir(motor.estado.pos + 10));
  try { navigator.mediaSession.setActionHandler('nexttrack', P.rep ? () => passoRepertorio(1) : null); } catch { }
  try { navigator.mediaSession.setActionHandler('previoustrack', P.rep ? () => passoRepertorio(-1) : null); } catch { }
}

/* ---------------- eventos do motor ---------------- */
let rafPedido = false;
motor.ouvir(m => {
  if (m.type === 'count') mostrarContagem(m.beat, m.of);
  if (m.type === 'ended') { manterTelaAcesa(false); aoTerminar(); }
  if (!rafPedido) { rafPedido = true; requestAnimationFrame(() => { rafPedido = false; atualizarTransporte(); }); }
});

function mostrarContagem(beat, of) {
  let el = $('#contagem');
  if (!beat) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'contagem'; document.body.appendChild(el); }
  el.innerHTML = `<b>${beat}</b><small>de ${of}</small>`;
  el.classList.remove('pulso'); void el.offsetWidth; el.classList.add('pulso');
}

function aoTerminar() {
  atualizarTransporte();
  marcarTocada();
  if (P.rep && P.rep.itens) { chamarProximo(); return; }
  if (P.rep && P.rep.i < P.rep.musicas.length - 1) {
    if (prefs.get('seguir', false)) passoRepertorio(1, true);
    else aviso('Fim da música. Toque em “Próxima” para seguir o repertório.', 4000);
  }
}

function preencherBarra(el, pct) {
  el.style.setProperty('--p', pct);
  if (el.parentElement.classList.contains('onda')) el.parentElement.style.setProperty('--p', pct);
}
/** acende a parte da música que está tocando */
function destacarParte() {
  const f = $('#faixa'); if (!f || !P.musica || !(P.musica.partes || []).length) return;
  let i = -1;
  partesDe(P.musica).forEach((p, k) => { if (p.t <= motor.estado.pos + 0.05) i = k; });
  if (f.dataset.parte === String(i)) return;
  f.dataset.parte = i;
  for (const b of $$('button[data-parte]', f)) {
    const on = +b.dataset.parte === i;
    b.classList.toggle('on', on);
    if (on) b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' });
  }
}
function atualizarTransporte() {
  const e = motor.estado;
  for (const el of $$('[data-pos]')) el.textContent = formatarTempo(e.pos);
  for (const el of $$('[data-dur]')) el.textContent = formatarTempo(e.dur);
  for (const el of $$('input[data-barra]')) if (!el.matches(':active')) { el.max = e.dur || 1; el.value = e.pos; preencherBarra(el, (e.dur ? e.pos / e.dur * 100 : 0) + '%'); }
  destacarParte();
  const tocando = e.tocando || !!e.contagem;
  for (const el of $$('[data-acao="tocar"]')) { el.classList.toggle('tocando', tocando); el.setAttribute('aria-label', tocando ? 'Pausar' : 'Tocar'); }
  const mini = $('#mini');
  if (mini && !mini.hidden) mini.classList.toggle('tocando', tocando);
  atualizarLetra();
  encherLinha();
  rolarCifra();
}

/* ---------------- letra sincronizada ---------------- */
function atualizarLetra() {
  if (!P.linhas.length) return;
  const t = motor.estado.pos + (P.aj ? P.aj.atraso : 0);
  let i = -1;
  for (let k = 0; k < P.linhas.length; k++) { if (P.linhas[k].t <= t + 0.05) i = k; else break; }
  if (i === P.linhaAtual) return;
  P.linhaAtual = i;
  for (const el of $$('[data-linha-atual]')) el.textContent = i >= 0 ? P.linhas[i].txt || '♪' : '';
  const ka = $('[data-kar-agora]');
  if (ka) {
    ka.textContent = i >= 0 ? P.linhas[i].txt || '♪' : '♪'; ka.style.transition = 'none'; ka.style.setProperty('--c', '0%'); void ka.offsetWidth; ka.style.transition = ''; // a linha nova começa apagada, sem esvaziar aos poucos
    $('[data-kar-depois]').textContent = (P.linhas.slice(i + 1).find(l => l.txt.trim()) || { txt: '' }).txt;
  }
  for (const box of $$('.letra-sync')) {
    const els = box.children;
    for (let k = 0; k < els.length; k++) els[k].className = k === i ? 'l-atual' : k < i ? 'l-passou' : '';
    const el = els[Math.max(0, i)];
    if (el && !box.dataset.mexendo) {
      const alvo = el.offsetTop - box.offsetTop - box.clientHeight * 0.35;
      box.scrollTo({ top: alvo, behavior: 'smooth' });
    }
  }
}
/** Karaokê: a linha acende aos poucos. A letra só traz o começo de cada linha; o avanço dentro dela é estimado. */
function encherLinha() {
  const el = $('[data-kar-agora]'), l = P.linhas[P.linhaAtual]; if (!el || !l) return;
  const prox = P.linhas[P.linhaAtual + 1], vao = prox ? prox.t - l.t : 99;
  const dura = vao < 8 ? vao * 0.9 : Math.max(3, l.txt.length * 0.13);
  const f = (motor.estado.pos + P.aj.atraso - l.t) / Math.max(0.3, dura);
  el.style.setProperty('--c', Math.round(Math.min(1, Math.max(0, f)) * 1000) / 10 + '%');
}
function rolarCifra() {
  if (!prefs.get('rolarCifra', true)) return;
  for (const box of $$('.cifra-auto')) {
    if (box.dataset.mexendo || !motor.estado.tocando) continue;
    const e = motor.estado;
    const f = e.dur ? Math.min(1, Math.max(0, (e.pos - 4) / (e.dur - 8))) : 0;
    box.scrollTop = f * (box.scrollHeight - box.clientHeight);
  }
}
// enquanto a pessoa rola com o dedo, a rolagem automática espera
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.letra-sync, .cifra-auto'); if (!b) return;
  b.dataset.mexendo = 1; clearTimeout(b._t);
}, true);
document.addEventListener('pointerup', e => {
  const b = e.target.closest('.letra-sync, .cifra-auto'); if (!b) return;
  clearTimeout(b._t); b._t = setTimeout(() => delete b.dataset.mexendo, 2500);
}, true);
document.addEventListener('wheel', e => {
  const b = e.target.closest && e.target.closest('.letra-sync, .cifra-auto'); if (!b) return;
  b.dataset.mexendo = 1; clearTimeout(b._t); b._t = setTimeout(() => delete b.dataset.mexendo, 2500);
}, { passive: true });

/* ---------------- layout (a lista está em inicio.js) ---------------- */
const layoutAtual = () => { const l = prefs.get('layout', 'estudio'); return LAYOUTS[l] ? l : 'estudio'; };
function aplicarLayout() { document.body.dataset.layout = layoutAtual(); }
aplicarLayout();
// ícones desenhados na barra de baixo
for (const [aba, i] of Object.entries({ musicas: 'inicio', repertorios: 'lista', nova: 'mais', biblioteca: 'estante', ajustes: 'ajustes' })) $(`#abas [data-aba="${aba}"] .ic`).innerHTML = ico(i);
function usarLayout(l) {
  if (!LAYOUTS[l] || l === layoutAtual()) return;
  // no Karaokê, a busca do YouTube já procura karaokês
  if (l === 'karaoke') prefs.set('tipoYt', 'karaokê'); else if (layoutAtual() === 'karaoke' && prefs.get('tipoYt', '') === 'karaokê') prefs.set('tipoYt', '');
  prefs.set('layout', l); aplicarLayout();
  if (l === 'vitrine') { P.aba = 'capa'; prefs.set('aba', 'capa'); }
}
function janelaLayout() {
  const j = janela(`<h3>Layout do app</h3>${escolhaLayoutHtml(layoutAtual())}<div class="j-bts"><button class="bt" data-fechar>Fechar</button></div>`);
  j.el.onclick = e => {
    const b = e.target.closest('[data-layout-op]'); if (!b) return;
    usarLayout(b.dataset.layoutOp); j.fechar(); rotear();
  };
}

/* músicas já tocadas hoje em cada repertório */
const hojeTxt = () => new Date().toLocaleDateString('sv');
function tocadasHoje(rid) { const t = prefs.get('tocadas', null); return t && t.dia === hojeTxt() ? t.rep[rid] || [] : []; }
function limparTocadas(rid) {
  const t = prefs.get('tocadas', null);
  if (t) { t.rep = Object.fromEntries(Object.entries(t.rep).filter(([k]) => k !== rid)); prefs.set('tocadas', t); }
}
function marcarTocada() {
  if (!P.rep) return;
  if (P.rep.itens) { fila.mudar(P.rep.itens[P.rep.i], { feito: true }); return; }
  const id = P.rep.musicas[P.rep.i], t = prefs.get('tocadas', null), v = t && t.dia === hojeTxt() ? t : { dia: hojeTxt(), rep: {} };
  v.rep[P.rep.id] = [...new Set([...(v.rep[P.rep.id] || []), id])];
  prefs.set('tocadas', v);
}

/** mede, aos poucos, a duração das músicas que ainda não foram abertas */
let medindo = false;
async function medirDuracoes(lista) {
  if (medindo) return false;
  medindo = true;
  let mudou = false;
  try {
    for (const x of lista) {
      if (!(x.pistas || []).length || medidaDe(x)) continue;
      let dur = 0;
      for (const p of x.pistas) { const b = await audios.pegar(p.audio); if (b) dur = Math.max(dur, await duracaoDoBlob(b)); if (dur) break; }
      if (!dur) continue;
      const m = await musicas.pegar(x.id);
      if (!m || medidaDe(m) || chaveAudio(m) !== chaveAudio(x)) continue;
      m.medida = { de: chaveAudio(m), dur };
      await musicas.salvar(m); x.medida = m.medida; mudou = true;
    }
  } finally { medindo = false; }
  return mudou;
}

/* ---------------- rotas ---------------- */
const rotas = [
  [/^#?\/?$/, telaMusicas],
  [/^#\/m\/(.+)$/, telaPlayer],
  [/^#\/nova$/, () => telaForm(null)],
  [/^#\/editar\/(.+)$/, telaForm],
  [/^#\/repertorios$/, telaRepertorios],
  [/^#\/r\/(.+)$/, telaRepertorio],
  [/^#\/palco\/(.+)$/, telaPalco],
  [/^#\/ajustes$/, telaAjustes],
  [/^#\/biblioteca$/, telaBiblioteca],
  [/^#\/nuvem(?:\/.*)?$/, async () => { saindo = await telaNuvem({ tela, aviso, confirmar, trazer: trazerDaNuvem, abrir: abrirDaNuvem }); }],
  [/^#\/gratis$/, async () => { saindo = await telaGratis({ tela, aviso, confirmar }); }],
];
let saindo = null;
async function rotear() {
  if (saindo) { try { saindo(); } catch { } saindo = null; }
  const h = location.hash || '#/';
  document.body.dataset.tela = '';
  tela.onclick = tela.oninput = tela.onchange = null;
  for (const [re, fn] of rotas) {
    const m = h.match(re);
    if (m) {
      try { await fn(...m.slice(1).map(decodeURIComponent)); }
      catch (e) { console.error(e); tela.innerHTML = `<div class="vazio"><p>Algo deu errado: ${esc(e.message)}</p><a class="bt" href="#/">Voltar</a></div>`; }
      break;
    }
  }
  const aba = h.startsWith('#/repertorios') || h.startsWith('#/r/') || h.startsWith('#/gratis') ? 'repertorios' : h.startsWith('#/nova') ? 'nova' : h.startsWith('#/ajustes') ? 'ajustes' : h.startsWith('#/biblioteca') || h.startsWith('#/nuvem') ? 'biblioteca' : 'musicas';
  for (const a of $$('#abas a')) a.classList.toggle('on', a.dataset.aba === aba);
  miniPlayer();
}
window.addEventListener('hashchange', rotear);

function miniPlayer() {
  const mini = $('#mini');
  const naTela = /^#\/(m|palco)\//.test(location.hash);
  if (!P.musica || naTela) { mini.hidden = true; return; }
  mini.hidden = false;
  mini.innerHTML = `<button class="bt-play mini-play" data-acao="tocar" aria-label="Tocar"></button>
    ${capaHtml(P.musica, 'capa-m')}
    <a href="#/m/${encodeURIComponent(P.musica.id)}" class="mini-info"><b>${esc(P.musica.titulo)}</b><span>${esc(P.musica.artista || '')} · <span data-pos></span></span></a>`;
  atualizarTransporte();
}

/* ---------------- Músicas ---------------- */
async function telaMusicas() {
  P.rep = null; // aberta pela lista, a música toca fora do repertório
  const lay = layoutAtual();
  const [lista, reps] = await Promise.all([musicas.todas(), repertorios.todos()]);
  const estilos = [...new Set(lista.map(m => m.estilo).filter(Boolean))];
  if (!estilos.includes(prefs.get('filtroEstilo', ''))) prefs.set('filtroEstilo', '');
  tela.innerHTML = `
    ${aberturaHtml(lay)}
    <div class="busca">
      <input type="search" id="q" placeholder="${lay === 'karaoke' ? 'O que vamos cantar?' : 'Buscar no app e no YouTube, ou colar link'}" aria-label="Buscar no app e no YouTube, ou colar link" autocomplete="off" enterkeyhint="search">
      <button class="bt bt-colar" data-acao="colar" aria-label="Colar link ou texto">Colar</button>
    </div>
    ${lista.length ? `<div id="convite-vs" class="convites">${conviteVS()}${conviteNuvem()}</div>` : ''}
    <div class="alvo" id="alvo" hidden></div>
    <ul class="lista" id="lista" hidden></ul>
    <div id="nuvem"></div>
    <div id="ytb"></div>
    <div id="web"></div>
    <div id="inicio"></div>
    ${lista.length ? '' : `
      <div class="vazio boas-vindas" id="boas">
        <h2>A banda completa no seu celular</h2>
        <p>Cadastre suas músicas com as pistas separadas (VS) ou deixe a IA separar voz, bateria, baixo e harmonia de um áudio. Depois é só tirar o que quiser, mudar o tom e cantar com a letra na tela.</p>
        <div class="bts-col">
          <a class="bt bt-pri" href="#/nova">＋ Adicionar música</a>
          <a class="bt" href="#/gratis">${ico('baixar')} Baixar VS grátis por estilo</a>
          <button class="bt" data-acao="demo">Experimentar com a música de demonstração</button>
        </div>
      </div>`}`;
  // repertório mostrado no início: o que a pessoa escolheu ou o próximo pela data
  const repDaVez = () => reps.find(r => r.id === prefs.get('repInicio', '')) || repertorioDaVez(reps);
  const porId = () => Object.fromEntries(lista.map(m => [m.id, m]));
  const pintarInicio = () => {
    const f = prefs.get('filtroEstilo', ''), rep = repDaVez();
    const chips = estilos.length > 1 ? `<div class="chips">${['', ...estilos].map(e => `<button class="chip${e === f ? ' on' : ''}" data-estilo="${esc(e)}">${e ? esc(e) : 'Todas'}</button>`).join('')}</div>` : '';
    $('#inicio').innerHTML = inicioHtml(lay, {
      lista, reps, rep, chips, por: porId(), ultimas: prefs.get('ultimas', []),
      tocadas: rep ? tocadasHoje(rep.id) : [], filtrada: lista.filter(m => !f || m.estilo === f),
      fila: fila.ler(), botao: m => btIncluir('m:' + m.id, false), aba: prefs.get('focoAba', 'recentes'), tipo: prefs.get('filtroTipo', ''), atual: P.musica && P.musica.id,
    });
    const fl = $('#fila'); if (fl) arrastavel(fl, ids => { fila.ordenar(ids); pintarInicio(); });
  };
  const medirRep = () => {
    if (lay === 'compacto') { medirDuracoes(lista.slice(0, 80)).then(mudou => { if (mudou && $('#inicio')) pintarInicio(); }).catch(() => { }); return; }
    const rep = repDaVez(), por = porId(); if (!rep || lay === 'vitrine') return;
    medirDuracoes(rep.musicas.map(x => por[x]).filter(Boolean)).then(mudou => { if (mudou && $('#inicio')) pintarInicio(); }).catch(() => { });
  };
  const q = $('#q');
  q.value = prefs.get('busca', '');
  let alvo = await repertorioAlvo(false);
  let web = [];            // resultados da internet (ainda não estão no app)
  let pedido = 0, espera = 0;

  const noAlvo = id => alvo && alvo.musicas.includes(id);
  const btIncluir = (chave, dentro) => lay === 'karaoke' ? `<button class="bt-incluir" data-incluir="${esc(chave)}" aria-label="Pôr na fila" title="Pôr na fila">＋</button>` : `<button class="bt-incluir${dentro ? ' dentro' : ''}" data-incluir="${esc(chave)}" aria-label="${dentro ? 'Tirar do repertório' : 'Incluir no repertório'}" title="${dentro ? 'Tirar do repertório' : 'Incluir no repertório'}">${dentro ? '✓' : '＋'}</button>`;
  const pintarAlvo = () => {
    const el = $('#alvo');
    el.hidden = !q.value.trim();
    if (lay === 'karaoke') { el.innerHTML = '<span>Toque em ＋ para pôr na fila, ou na música para cantar agora.</span>'; return; }
    el.innerHTML = `<span>O que você escolher entra em</span><button class="chip on" data-acao="trocar-alvo">${esc(alvo ? alvo.nome : NOME_PESQUISAS)} ▾</button>${alvo ? `<a class="link" href="#/r/${encodeURIComponent(alvo.id)}">ver (${alvo.musicas.length})</a>` : ''}`;
  };
  /* busca direta no YouTube: dentro do app com a chave do Google; sem ela, abre o YouTube com a busca pronta */
  let ytb = { q: '', itens: null, estado: '' };
  const TIPOS_YT = [['', 'Tudo'], ['playback', 'Playback'], ['karaokê', 'Karaokê']];
  const textoYt = () => [q.value.trim(), prefs.get('tipoYt', '')].filter(Boolean).join(' ');
  const pintarYt = () => {
    const el = $('#ytb'), bruto = q.value.trim();
    if (!bruto || idYouTube(bruto)) { el.innerHTML = ''; return; }
    const tem = !!chaveYouTube.get(), url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(textoYt());
    const pronta = ytb.q === textoYt();
    el.innerHTML = `<div class="sec yt-sec">No YouTube</div>
      <div class="chips">${TIPOS_YT.map(([v, n]) => `<button class="chip${prefs.get('tipoYt', '') === v ? ' on' : ''}" data-tipo-yt="${v}">${n}</button>`).join('')}</div>
      ${!tem ? `<a class="bt bt-pri bt-tocar-ja" href="${esc(url)}" target="_blank" rel="noopener" data-abrir-youtube>${ico('tocar')} Procurar no YouTube ↗</a>
          <p class="ajuda yt-dica">Escolha o vídeo lá, copie o link e volte. No Android com o app instalado, também dá por Compartilhar › Palco. <button class="link" data-acao="yt-chave">Ver os resultados aqui dentro</button></p>`
      : pronta && ytb.itens ? `<ul class="lista">${ytb.itens.map((x, i) => {
          const m = lista.find(y => y.youtube === x.youtube), dentro = !!m && !!noAlvo(m.id);
          return `<li class="item-linha"><button class="item" data-abrir-yt="${i}">${capaHtml(x)}<span class="item-txt"><b class="duas-linhas">${esc(x.video)}</b><small>${esc(x.canal)}</small></span></button>${btIncluir('y:' + i, dentro)}</li>`;
        }).join('') || '<li class="vazio-li">Nenhum vídeo encontrado.</li>'}</ul>
          <a class="link yt-mais" href="${esc(url)}" target="_blank" rel="noopener" data-abrir-youtube>Abrir no YouTube ↗</a>`
      : pronta && ytb.estado ? `<p class="ajuda web-st">${esc(ytb.estado)}</p>${ytb.estado === 'Procurando no YouTube…' ? '' : `<div class="linha-bts yt-dica"><button class="bt bt-peq" data-acao="yt-buscar">Tentar de novo</button><a class="bt bt-peq" href="${esc(url)}" target="_blank" rel="noopener" data-abrir-youtube>Abrir no YouTube ↗</a><button class="bt bt-peq" data-acao="yt-chave">Chave</button></div>`}`
      : `<button class="bt bt-pri bt-tocar-ja" data-acao="yt-buscar">${ico('tocar')} Procurar no YouTube</button>`}`;
  };
  const procurarYt = async () => {
    const texto = textoYt();
    if (!q.value.trim() || idYouTube(q.value) || !chaveYouTube.get()) return;
    const minha = ytb = { q: texto, itens: null, estado: 'Procurando no YouTube…' };
    pintarYt();
    try { minha.itens = await buscarNoYouTube(texto); } catch (e) { minha.estado = e.message; }
    if (ytb === minha && $('#ytb')) pintarYt();
  };
  /** toda música escolhida na busca entra no repertório; devolve a posição dela */
  const porNoAlvo = async m => {
    alvo = await repertorioAlvo(true);
    if (!alvo.musicas.includes(m.id)) { alvo.musicas.push(m.id); await repertorios.salvar(alvo); }
    return alvo.musicas.indexOf(m.id);
  };
  const desenhar = () => {
    const bruto = q.value.trim();
    const vid = idYouTube(bruto);
    const t = vid ? '' : semAcento(bruto);
    const ini = $('#inicio'); if (!ini) return;
    ini.hidden = !!bruto; $('#lista').hidden = !bruto;
    const vs = $('#convite-vs'); if (vs) vs.hidden = !!bruto;
    const boas = $('#boas'); if (boas) boas.hidden = !!bruto || lista.length > 0;
    pintarAlvo();
    if (bruto) {
      const itens = lista.filter(m => vid ? m.youtube === vid : semAcento(m.titulo + ' ' + (m.artista || '')).includes(t));
      $('#lista').innerHTML = (itens.length ? '<li class="sec">No app</li>' : '') + itens.map(m => linhaMusica(m, btIncluir('m:' + m.id, noAlvo(m.id)))).join('');
    } else pintarInicio();
    pintarNuvem();
    pintarYt();
    pintarWeb();
  };
  /* músicas da pasta do Google Drive que ainda não estão no aparelho */
  let nuv = [];
  const pintarNuvem = async () => {
    const texto = q.value.trim();
    const achadas = texto && !idYouTube(texto) ? await buscarNaNuvem(texto) : [];
    const el = $('#nuvem'); if (!el || q.value.trim() !== texto) return;
    const tem = new Set(lista.filter(m => m.nuvem && m.pistas.length).map(m => m.nuvem));
    nuv = achadas.filter(g => !tem.has(g.chave));
    const cantores = texto && !idYouTube(texto) ? (await artistasNaNuvem(texto)).slice(0, 3) : [];
    if (q.value.trim() !== texto) return;
    el.innerHTML = nuv.length ? `<ul class="lista"><li class="sec">Na sua nuvem</li>${cantores.map(linhaArtista).join('')}${nuv.slice(0, 12).map((g, i) => itemNuvem(g, `data-abrir-nuvem="${i}"`, btIncluir('n:' + i, false))).join('')}</ul>${nuv.length > 12 ? `<a class="link yt-mais" href="#/nuvem">Ver todas na nuvem (${nuv.length}) ›</a>` : ''}` : '';
  };
  const porNaLista = m => { const k = lista.findIndex(y => y.id === m.id); if (k < 0) lista.push(m); else lista[k] = m; lista.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt')); };
  const pintarWeb = () => {
    const el = $('#web'); if (!el) return; // a pessoa já saiu da busca
    if (!q.value.trim()) { el.innerHTML = ''; return; }
    if (web === 'carregando') { el.innerHTML = '<p class="ajuda web-st">Procurando na internet…</p>'; return; }
    if (typeof web === 'string') { el.innerHTML = `<p class="ajuda web-st">${esc(web)}</p>`; return; }
    if (!web.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<ul class="lista"><li class="sec">${web[0].youtube ? 'Do YouTube' : 'Letras na internet <small>sem som</small>'}</li>${web.map((x, i) => `
      <li class="item-linha"><button class="item" data-abrir-web="${i}">
        ${capaHtml(x)}
        <span class="item-txt"><b>${esc(x.titulo)}</b><small>${esc(x.artista || '')}${x.duracao ? ' · ' + formatarTempo(x.duracao) : ''}</small>
          <small>${x.lrc ? '<span class="ok">✓ letra que acompanha</span>' : x.youtube ? 'vídeo do YouTube' : 'só a letra'}</small></span>
      </button>${btIncluir('w:' + i, false)}</li>`).join('')}</ul>${web[0].youtube ? `<button class="bt bt-pri bt-tocar-ja" data-abrir-web="0">${ico('tocar')} Tocar agora</button>` : ''}`;
  };
  // busca na internet (link do YouTube ou texto), depois de uma pausa na digitação
  const buscarWeb = () => {
    clearTimeout(espera);
    const bruto = q.value.trim();
    const n = ++pedido;
    const vid = idYouTube(bruto);
    if (!bruto || (!vid && bruto.length < 3) || (vid && lista.some(m => m.youtube === vid))) { web = []; pintarWeb(); return; }
    web = 'carregando'; pintarWeb();
    espera = setTimeout(async () => {
      try {
        let r;
        if (vid) {
          const fx = await fichaYouTube(vid);
          r = [{ titulo: fx.titulo, artista: fx.artista, youtube: vid, capa: fx.capa, video: fx.video }];
        } else {
          const nomes = new Set(lista.map(m => semAcento(m.titulo + '|' + (m.artista || ''))));
          const vistos = new Set();
          r = (await buscarLetras(bruto)).filter(x => {
            const k = semAcento(x.titulo + '|' + x.artista);
            if (nomes.has(k) || vistos.has(k)) return false;
            vistos.add(k); return true;
          }).slice(0, 8);
        }
        if (n === pedido) { web = r; pintarWeb(); }
      } catch (err) { if (n === pedido) { web = navigator.onLine ? 'Não deu para buscar: ' + err.message : 'Sem internet: mostrando só as músicas do app.'; pintarWeb(); } }
    }, vid ? 50 : 450);
  };
  q.oninput = () => { prefs.set('busca', q.value); desenhar(); buscarWeb(); };
  q.onkeydown = e => { if (e.key === 'Enter') { q.blur(); procurarYt(); } };
  // Foco no celular: a busca fica embaixo, perto do polegar, e sobe quando a pessoa vai digitar
  const caixa = q.closest('.busca');
  caixa.classList.toggle('aberta', !!q.value.trim());
  q.onfocus = () => { if (lay === 'foco' && !caixa.classList.contains('aberta')) { caixa.classList.add('aberta'); scrollTo(0, 0); } };
  q.onblur = () => setTimeout(() => { if (document.activeElement !== q && !q.value.trim()) caixa.classList.remove('aberta'); }, 400);
  desenhar(); buscarWeb(); medirRep();
  prepararNuvem();
  atualizarSePreciso().then(mudou => { if (mudou && $('#nuvem')) pintarNuvem(); });
  const limparBusca = () => { q.value = ''; prefs.set('busca', ''); web = []; pedido++; clearTimeout(espera); desenhar(); scrollTo(0, 0); };

  tela.onclick = async e => {
    const c = e.target.closest('[data-estilo]');
    if (c) { const x = c.parentElement.scrollLeft; prefs.set('filtroEstilo', c.dataset.estilo); pintarInicio(); const n = $('#inicio .chip[data-estilo]'); if (n) n.parentElement.scrollLeft = x; return; }
    const tm = e.target.closest('[data-tocar-musica]');
    if (tm) {
      e.preventDefault();
      motor.acordar(); // no iPhone o som só é liberado dentro do toque
      P.tocarAoAbrir = tm.dataset.tocarMusica;
      location.hash = '#/m/' + encodeURIComponent(P.tocarAoAbrir);
      return;
    }
    const ri = e.target.closest('[data-rep-i]');
    if (ri) { const rep = repDaVez(), por = porId(); P.rep = { id: rep.id, musicas: rep.musicas.filter(x => por[x]), i: +ri.dataset.repI, volta: '#/' }; return; }
    const rc = e.target.closest('[data-rep-inicio]');
    if (rc) { prefs.set('repInicio', rc.dataset.repInicio); pintarInicio(); medirRep(); return; }
    const fa = e.target.closest('[data-foco-aba]');
    if (fa) { prefs.set('focoAba', fa.dataset.focoAba); pintarInicio(); return; }
    const ft = e.target.closest('[data-tipo]');
    if (ft) { prefs.set('filtroTipo', ft.dataset.tipo); pintarInicio(); return; }
    const fc = e.target.closest('[data-fila-cantar]');
    if (fc) { cantarDaFila(fc.dataset.filaCantar, porId()); return; }
    const fo = e.target.closest('[data-fila-abrir]');
    if (fo) { janelaFila(fo.dataset.filaAbrir, porId(), pintarInicio); return; }
    const inc = e.target.closest('[data-incluir]');
    if (inc && lay === 'karaoke') {
      const tipo = inc.dataset.incluir[0], k = inc.dataset.incluir.slice(2);
      const x = tipo === 'm' ? lista.find(y => y.id === k) : tipo === 'y' ? { ...ytb.itens[+k], busca: q.value.trim() } : tipo === 'n' ? nuv[+k] : web[+k];
      const quem = await perguntarCantor(x.titulo || x.nome); if (quem == null) return;
      inc.disabled = true; inc.textContent = '…';
      try {
        let m = x;
        if (tipo !== 'm') {
          m = tipo === 'n' ? await baixarComJanela(x) : await trazerDaInternet(x);
          if (!m) { inc.disabled = false; inc.textContent = '＋'; return; }
          porNaLista(m);
          await porNoAlvo(m); // o que vem da busca continua entrando também no repertório
        }
        const n = fila.por(m.id, quem);
        if (!$('#inicio')) return; // já saiu desta tela
        limparBusca();
        if (semSom(m)) pedirAudio(m, `“${m.titulo}” entrou na fila (${n}ª)`);
        else aviso(`${quem ? quem + ' entrou' : 'Entrou'} na fila (${n}ª).`, 3000);
      } catch (err) { aviso('Não deu para incluir: ' + err.message, 4000); if ($('#inicio')) desenhar(); }
      return;
    }
    if (inc) {
      inc.disabled = true;
      const [tipo, k] = [inc.dataset.incluir[0], inc.dataset.incluir.slice(2)];
      try {
        let m;
        if (tipo !== 'm') {
          inc.textContent = '…';
          m = tipo === 'n' ? await baixarComJanela(nuv[+k]) : await trazerDaInternet(tipo === 'y' ? { ...ytb.itens[+k], busca: q.value.trim() } : web[+k]);
          if (!m) { inc.disabled = false; inc.textContent = '＋'; return; }
          porNaLista(m);
          if (tipo === 'w') web = web.filter((_, i) => i !== +k);
        } else m = lista.find(x => x.id === k);
        alvo = await repertorioAlvo(true);
        if (alvo.musicas.includes(m.id)) { alvo.musicas = alvo.musicas.filter(x => x !== m.id); aviso(`Tirada de “${alvo.nome}”.`); }
        else {
          alvo.musicas.push(m.id);
          if (!semSom(m)) aviso(`“${m.titulo}” incluída em “${alvo.nome}” (${alvo.musicas.length}ª).`, 3000);
          else pedirAudio(m, `“${m.titulo}” entrou em “${alvo.nome}” (${alvo.musicas.length}ª)`);
        }
        await repertorios.salvar(alvo);
        const pos = reps.findIndex(x => x.id === alvo.id); if (pos >= 0) reps.splice(pos, 1);
        reps.unshift(alvo);
      } catch (err) { aviso('Não deu para incluir: ' + err.message, 4000); }
      desenhar();
      return;
    }
    const tp = e.target.closest('[data-tipo-yt]');
    if (tp) { const buscou = !!ytb.q; prefs.set('tipoYt', tp.dataset.tipoYt); if (buscou) procurarYt(); else pintarYt(); return; }
    if (e.target.closest('[data-abrir-youtube]')) { prefs.set('ytPara', { id: '', quando: Date.now() }); return; }
    const an = e.target.closest('[data-abrir-nuvem]');
    if (an) { abrirDaNuvem(nuv[+an.dataset.abrirNuvem], porNoAlvo); return; }
    const ab = e.target.closest('[data-abrir-web], [data-abrir-yt]');
    if (ab) {
      ab.disabled = true; ab.classList.add('abrindo');
      if (ab.matches('.bt')) ab.textContent = 'Abrindo…';
      motor.acordar();
      try {
        const m = await trazerDaInternet(ab.dataset.abrirYt != null ? { ...ytb.itens[+ab.dataset.abrirYt], busca: q.value.trim() } : web[+ab.dataset.abrirWeb]);
        const i = await porNoAlvo(m);
        P.rep = { id: alvo.id, musicas: alvo.musicas.slice(), i, volta: '#/' };
        if (!semSom(m)) P.tocarAoAbrir = m.id;
        location.hash = '#/m/' + encodeURIComponent(m.id);
      }
      catch (err) { ab.disabled = false; ab.classList.remove('abrindo'); aviso('Não deu para abrir: ' + err.message, 4000); }
      return;
    }
    const b = e.target.closest('[data-acao]'); if (!b) return;
    if (b.dataset.acao === 'layout') janelaLayout();
    else if (b.dataset.acao === 'fila-limpar') { fila.limparFeitos(); pintarInicio(); }
    else if (b.dataset.acao === 'yt-buscar') procurarYt();
    else if (b.dataset.acao === 'yt-chave') janelaChave(() => { pintarYt(); procurarYt(); });
    else if (b.dataset.acao === 'limpar-tocadas') { limparTocadas(repDaVez().id); pintarInicio(); }
    else if (b.dataset.acao === 'novo-rep') {
      const nome = await perguntar('Nome do repertório', '', 'Criar'); if (!nome) return;
      const r = { id: uid('r-'), nome, musicas: [] };
      await repertorios.salvar(r); prefs.set('repInicio', r.id);
      location.hash = '#/r/' + encodeURIComponent(r.id);
    } else if (b.dataset.acao === 'colar') {
      try {
        const txt = (await navigator.clipboard.readText()).trim();
        if (!txt) { aviso('A área de transferência está vazia.'); return; }
        q.value = txt; q.oninput();
      } catch { q.focus(); aviso('Toque e segure no campo de busca e escolha “Colar”.', 3500); }
    } else if (b.dataset.acao === 'trocar-alvo') {
      const todos = await repertorios.todos();
      const j = janela(`<h3>Incluir as músicas em</h3><div class="menu">${todos.map(r => `<button class="mi" data-r="${esc(r.id)}">${alvo && r.id === alvo.id ? '✓' : '☰'} ${esc(r.nome)} <small>${r.musicas.length} músicas</small></button>`).join('')}<button class="mi" data-r="">＋ Novo repertório</button></div><div class="j-bts"><button class="bt" data-fechar>Fechar</button></div>`);
      j.el.onclick = async ev => {
        const x = ev.target.closest('[data-r]'); if (!x) return;
        j.fechar();
        if (x.dataset.r) alvo = await repertorios.pegar(x.dataset.r);
        else {
          const nome = await perguntar('Nome do repertório', '', 'Criar'); if (!nome) return;
          alvo = { id: uid('r-'), nome, musicas: [] }; await repertorios.salvar(alvo);
        }
        prefs.set('repAlvo', alvo.id); desenhar();
      };
    }
  };
}

/* ---------------- fila do Karaokê ---------------- */
/** devolve o nome ('' = sem nome) ou null se a pessoa desistir */
function perguntarCantor(musica, valor = '') {
  return new Promise(ok => {
    const nomes = fila.nomes();
    const j = janela(`<h3>Quem vai cantar?</h3><p class="j-txt">${esc(musica)}</p>
      <input class="campo" id="quem" maxlength="40" autocomplete="off" placeholder="Nome (pode deixar em branco)" aria-label="Nome de quem vai cantar" value="${esc(valor)}">
      ${nomes.length ? `<div class="chips chips-nomes">${nomes.map(n => `<button class="chip" data-nome="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
      <div class="j-bts"><button class="bt" data-fechar>Cancelar</button><button class="bt bt-pri" data-ok>${valor ? 'Guardar' : 'Pôr na fila'}</button></div>`);
    const inp = $('#quem'), vai = v => { j.fechar(); ok(v.trim()); };
    inp.focus();
    inp.onkeydown = e => { if (e.key === 'Enter') vai(inp.value); };
    const c = $('#camada'), fecha = c.onclick;
    c.onclick = e => {
      const n = e.target.closest('[data-nome]');
      if (n) vai(n.dataset.nome);
      else if (e.target.closest('[data-ok]')) vai(inp.value);
      else if (e.target === c || e.target.closest('[data-fechar]')) { fecha(e); ok(null); }
    };
  });
}
function cantarDaFila(id, por) {
  const l = fila.espera().filter(x => por[x.m]), i = Math.max(0, l.findIndex(x => x.id === id));
  if (!l.length) return;
  P.rep = { id: 'fila', itens: l.map(x => x.id), cantores: l.map(x => x.quem), musicas: l.map(x => x.m), i, volta: '#/' };
  P.doInicio = true;
  if (!semSom(por[l[i].m])) { motor.acordar(); P.tocarAoAbrir = l[i].m; }
  location.hash = '#/m/' + encodeURIComponent(l[i].m);
}
function janelaFila(id, por, aoMudar) {
  const x = fila.ler().find(y => y.id === id); if (!x) return;
  const j = janela(`<h3>${esc(quemTxt(x.quem))}</h3><p class="j-txt">${esc(por[x.m].titulo)}</p><div class="menu">
      <button class="mi" data-f="cantar">${ico('microfone')} Cantar agora</button>
      <button class="mi" data-f="nome">✎ Trocar o nome</button>
      <button class="mi mi-perigo" data-f="tirar">${ico('lixo')} Tirar da fila</button></div>
    <div class="j-bts"><button class="bt" data-fechar>Fechar</button></div>`);
  j.el.onclick = async e => {
    const f = e.target.closest('[data-f]'); if (!f) return;
    j.fechar();
    if (f.dataset.f === 'cantar') cantarDaFila(id, por);
    else if (f.dataset.f === 'tirar') { fila.tirar(id); aoMudar(); }
    else { const quem = await perguntarCantor(por[x.m].titulo, x.quem); if (quem != null) { fila.mudar(id, { quem }); aoMudar(); } }
  };
}
/** terminou uma música da fila: chama quem vem depois */
async function chamarProximo() {
  const r = P.rep, i = r.i + 1, atual = r.cantores[r.i];
  const n = r.musicas[i] && await musicas.pegar(r.musicas[i]);
  if (P.rep !== r || r.i !== i - 1 || !$('.player')) return;
  const j = janela(`<div class="chamada"><h3>${atual ? `Palmas para ${esc(atual)}!` : 'Palmas!'}</h3>
    ${n ? `<small>Agora é a vez de</small><span class="cantor">${esc(inicial(r.cantores[i]))}</span><b>${esc(quemTxt(r.cantores[i]))}</b><p>${esc(n.titulo)}</p>` : '<p>A fila acabou. Volte ao início para pôr mais músicas.</p>'}</div>
    <div class="j-bts j-bts-col">${n ? `<button class="bt bt-pri" data-vai>${ico('microfone')} Começar</button>` : ''}<a class="bt" href="#/" data-fechar>Voltar para a fila</a></div>`);
  const b = $('[data-vai]', j.el);
  if (b) b.onclick = () => { j.fechar(); if (!semSom(n)) { motor.acordar(); P.tocarAoAbrir = n.id; } passoRepertorio(1); };
}

/** repertório onde entram as músicas escolhidas na busca: o que a pessoa escolheu ou “Minhas pesquisas”, criado na hora */
const NOME_PESQUISAS = 'Minhas pesquisas';
async function repertorioAlvo(criar) {
  let r = await repertorios.pegar(prefs.get('repAlvo', '') || '__');
  if (!r) r = (await repertorios.todos()).find(x => x.nome === NOME_PESQUISAS);
  if (!r && criar) { r = { id: uid('r-'), nome: NOME_PESQUISAS, musicas: [] }; await repertorios.salvar(r); }
  if (r) prefs.set('repAlvo', r.id);
  return r || null;
}

/** título de vídeo com palavras a mais (“Harpa Cristã 545 … karaokê”): só aceita a letra se a música e o cantor estiverem no título */
async function letraPeloTitulo(x) {
  const v = ' ' + semAcento(x.video + ' ' + x.artista).replace(/[^a-z0-9]+/g, ' ') + ' ';
  const tem = s => { const t = semAcento(s).replace(/[^a-z0-9]+/g, ' ').trim(); return t.length > 1 && v.includes(' ' + t + ' '); };
  const limpo = v.replace(/ (playback|karaoke|com|letra|legendado|versao|nova|oficial|hino|numero|no|n|harpa|crista|cover|ao|vivo|hd|tom|\d+)(?= )/g, '').trim();
  for (const q of [...new Set([limpo, x.titulo, x.artista])].filter(s => s && s.length > 3)) {
    const l = (await buscarLetras(q)).filter(y => tem(y.titulo));
    const certa = l.find(y => y.lrc && tem(y.artista)) || l.find(y => tem(y.artista));
    if (certa) return { ...certa, certeza: true };
  }
  return null;
}

/** cria no app a música achada na internet (ficha do YouTube e/ou letra da LRCLIB); reaproveita se já existir */
async function trazerDaInternet(x) {
  const todas = await musicas.todas();
  const k = semAcento(x.titulo + '|' + (x.artista || ''));
  const ja = todas.find(m => x.youtube && m.youtube === x.youtube) || todas.find(m => semAcento(m.titulo + '|' + (m.artista || '')) === k);
  let lrc = x.lrc || '', texto = x.texto || '', titulo = x.titulo, artista = x.artista || '';
  // “Música - Cantor”: se a pessoa procurou pelo que ficou no lugar do cantor, está trocado
  if (x.busca && artista && semAcento(artista).includes(semAcento(x.busca)) && !semAcento(titulo).includes(semAcento(x.busca))) { [titulo, artista] = [artista, titulo]; x = { ...x, titulo, artista }; }
  if (ja) {
    if (!x.youtube || ja.youtube === x.youtube) return ja;
    if (!ja.youtube) { // a música já estava no app sem vídeo
      ja.youtube = x.youtube; ja.capa = ja.capa || x.capa || '';
      await musicas.salvar(ja);
      return ja;
    }
    // mesma música em outro vídeo (o playback, por exemplo): entra ao lado, sem trocar a que já existe
    titulo += /playback/i.test(x.video) ? ' (playback)' : /karaok/i.test(x.video) ? ' (karaokê)' : ' (outro vídeo)';
    lrc = ja.lrc || ''; texto = ja.letra || '';
  }
  if (!lrc && !texto) {
    try {
      const l = await buscarLetras(x.titulo, x.artista);
      const melhor = l.find(y => y.lrc) || l[0] || (x.video ? await letraPeloTitulo(x) : null);
      if (melhor) {
        lrc = melhor.lrc; texto = melhor.texto;
        // muitos playbacks vêm como “Música - Cantor”: a base de letras diz qual é qual
        if (melhor.certeza) { titulo = melhor.titulo; artista = melhor.artista; }
        else if (artista && semAcento(titulo).includes(semAcento(melhor.artista)) && semAcento(artista).includes(semAcento(melhor.titulo))) [titulo, artista] = [artista[0].toUpperCase() + artista.slice(1), melhor.artista];
      }
    } catch { }
  }
  const m = {
    id: uid('m-'), criado: Date.now(), titulo, artista, estilo: '', tom: '', bpm: 0,
    youtube: x.youtube || '', capa: x.capa || '',
    lrc, letra: lrc ? lerLRC(lrc).map(l => l.txt).join('\n') : texto, cifra: '', pistas: [], ajustes: {},
  };
  await musicas.salvar(m);
  return m;
}

/* ---------------- letras que faltam ---------------- */
const buscandoLetra = new Set();
const semLetra = m => !m.lrc && !m.letra && !!m.titulo;
/** procura a letra da música e guarda; devolve true se achou, false se não existe e null se a base não respondeu */
async function completarLetra(m) {
  if (!semLetra(m) || buscandoLetra.has(m.id)) return false;
  const naTela = () => P.musica && P.musica.id === m.id && location.hash === '#/m/' + encodeURIComponent(m.id) && P.aba === 'letra';
  buscandoLetra.add(m.id); if (naTela()) desenharCorpo();
  let x = null, falhou = false;
  try { x = await acharLetra({ titulo: m.titulo, artista: m.artista, dur: P.musica && P.musica.id === m.id && !motor.externo ? motor.estado.dur : 0 }); } catch { falhou = true; }
  buscandoLetra.delete(m.id);
  const alvo = P.musica && P.musica.id === m.id ? P.musica : await musicas.pegar(m.id); // pode ter mudado enquanto procurava
  if (alvo && semLetra(alvo) && !falhou) {
    alvo.letraEm = Date.now();
    if (x) {
      alvo.lrc = alvo.origem === 'midi' || ehMidi(alvo) ? '' : x.lrc; // no MIDI, o tempo da gravação original não serve: fica a letra sem tempo
      alvo.letra = x.lrc ? lerLRC(x.lrc).map(l => l.txt).join('\n') : x.texto;
      if (x.trocado) { alvo.titulo = x.titulo; alvo.artista = x.artista; } else if (!alvo.artista && x.cantor) alvo.artista = x.cantor;
    }
    await musicas.salvar(alvo);
    if (P.musica === alvo) P.linhas = lerLRC(alvo.lrc);
  }
  if (naTela()) desenharCorpo();
  return falhou ? null : !!x;
}
/** ao abrir uma música sem letra, procura sozinho (e não insiste antes de uma semana) */
const letraAoAbrir = m => { if (semLetra(m) && navigator.onLine && Date.now() - (m.letraEm || 0) > 7 * 864e5) completarLetra(m); };
const LETRAS = { rodando: false, n: 0, de: 0, achou: 0 };
async function completarLetras(aoMudar) {
  if (LETRAS.rodando) return;
  const l = (await musicas.todas()).filter(semLetra);
  Object.assign(LETRAS, { rodando: true, n: 0, de: l.length, achou: 0 });
  for (const m of l) {
    if (!navigator.onLine) break;
    LETRAS.n++; aoMudar();
    const r = await completarLetra(m);
    if (r === null) { LETRAS.rodando = false; aoMudar(true); aviso(`${LETRAS.achou} letras encontradas. A base de letras está ocupada: continue daqui a pouco.`, 6000); return; }
    if (r) LETRAS.achou++;
    await new Promise(f => setTimeout(f, 900)); // sem pressa: a base de letras é gratuita
  }
  LETRAS.rodando = false; aoMudar(true);
  aviso(LETRAS.achou ? `${LETRAS.achou} ${LETRAS.achou === 1 ? 'letra encontrada' : 'letras encontradas'}.` : 'Não achei letras novas.', 4000);
}

async function criarDemonstracao() {
  const j = janela(`<h3>Preparando a demonstração</h3><p class="j-txt" id="dstatus">Gravando…</p><div class="progresso"><i style="width:30%"></i></div>`, { fechavel: false });
  try {
    const { criarDemo } = await import('./demo.js');
    const m = await criarDemo(t => { const s = $('#dstatus'); if (s) s.textContent = t; });
    j.fechar();
    location.hash = '#/m/' + encodeURIComponent(m.id);
  } catch (e) { j.fechar(); aviso('Não foi possível criar a demonstração: ' + e.message, 5000); }
}

/* ---------------- Player ---------------- */
const abasDoPlayer = m => (tocaYouTube(m) ? ['letra', 'cifra'] : layoutAtual() === 'vitrine' ? ['capa', 'letra', 'cifra', 'video'] : ['letra', 'cifra', 'video']);
const NOME_ABA = { capa: 'Capa', letra: 'Letra', cifra: 'Cifra', video: 'Vídeo' };

function lembrarAberta(id) { prefs.set('ultimas', [id, ...prefs.get('ultimas', []).filter(x => x !== id)].slice(0, 12)); }

async function telaPlayer(id) {
  const m = await musicas.pegar(id);
  if (!m) { tela.innerHTML = `<div class="vazio"><p>Música não encontrada.</p><a class="bt" href="#/">Voltar</a></div>`; return; }
  document.body.dataset.tela = 'player';
  lembrarAberta(id);
  if (P.rep) { const i = P.rep.musicas[P.rep.i] === id ? P.rep.i : P.rep.musicas.indexOf(id); if (i < 0) P.rep = null; else P.rep.i = i; } // a mesma música pode estar duas vezes na fila
  const abas = abasDoPlayer(m);
  P.aba = prefs.get('aba', 'letra');
  if (!abas.includes(P.aba) || P.aba === 'video' && !m.youtube || P.aba === 'cifra' && !m.cifra) P.aba = 'letra'; // não abre numa aba vazia
  const volta = P.rep ? P.rep.volta || '#/r/' + encodeURIComponent(P.rep.id) : P.daNuvem && P.daNuvem.id === id ? P.daNuvem.volta : '#/';
  const lay = layoutAtual(), item = P.rep && P.rep.itens ? P.rep.itens[P.rep.i] : '', quem = item ? P.rep.cantores[P.rep.i] : '';
  let aoLado = '';
  if (lay === 'compacto') {
    const todas = await musicas.todas(), topo = $('.p-lista') ? $('.p-lista').scrollTop : -1;
    if (location.hash !== '#/m/' + encodeURIComponent(id)) return;
    P.listaTopo = topo;
    aoLado = `<aside class="p-lista" aria-label="Lista de músicas">${listaCompacta(P.rep ? P.rep.musicas.map(x => todas.find(y => y.id === x)).filter(Boolean) : todas, id, true)}</aside>`;
  }
  tela.innerHTML = `<div class="player${lay === 'foco' && P.focoMais ? ' mais' : ''}" data-aba="${P.aba}">${aoLado}
    <div class="p-fundo" aria-hidden="true">${capaHtml(m)}</div>
    <header class="p-topo">
      <a class="bt-ic" href="${volta}" aria-label="Voltar">${ico('voltar')}</a>
      ${quem ? `<span class="cantor">${esc(inicial(quem))}</span>` : capaHtml(m, 'p-capa')}
      <div class="p-tit">${quem ? `<b>${esc(quem)} canta agora</b><small>${esc(m.titulo)}${m.artista ? ' · ' + esc(m.artista) : ''}</small>` : `<b>${esc(m.titulo)}</b><small>${P.rep ? `${P.rep.i + 1} de ${P.rep.musicas.length}${m.artista ? ' · ' : ''}` : ''}${esc(m.artista || '')}</small>`}</div>
      <button class="bt-ic" data-acao="layout" aria-label="Trocar o layout">${ico('layout')}</button>
      <button class="bt-ic" data-acao="menu" aria-label="Mais opções">⋯</button>
    </header>
    <div class="faixa" id="faixa"></div>
    <div class="yt" id="yt" hidden></div>
    <div class="p-abas" role="tablist">
      ${abas.map(a => `<button role="tab" data-aba-p="${a}" class="${P.aba === a ? 'on' : ''}">${NOME_ABA[a]}</button>`).join('')}
    </div>
    <section class="p-corpo" id="corpo"><div class="vazio" id="carregando">${tocaYouTube(m) ? 'Abrindo…' : 'Abrindo as pistas…'}</div></section>
    <div class="dock" id="dock"></div>
  </div>`;
  const lat = $('.p-lista');
  if (lat) { if (P.listaTopo >= 0) lat.scrollTop = P.listaTopo; else { const a = $('.atual', lat); if (a) lat.scrollTop = a.offsetTop - lat.clientHeight / 3; } }
  const doInicio = P.doInicio;
  try { if (await abrirNoMotor(m) === false) return; }
  catch (e) {
    const tocar = P.tocarAoAbrir; P.tocarAoAbrir = null;
    if (!$('#corpo') || location.hash !== '#/m/' + encodeURIComponent(id)) return;
    $('#corpo').innerHTML = `<div class="vazio"><p>${e.name === 'EncodingError' || /decod/i.test(e.message) ? 'O arquivo desta música está com defeito ou incompleto, e por isso não toca.' + (m.nuvem ? ' Envie o arquivo de novo para a sua pasta do Google Drive e toque em Atualizar, em Minha nuvem.' : ' Escolha outro arquivo em Editar.') : esc(e.message)}</p><div class="linha-bts"><button class="bt bt-pri" id="de-novo">Tentar de novo</button> <a class="bt" href="#/editar/${encodeURIComponent(m.id)}">Editar a música</a> <button class="bt" id="tirar-defeito">Apagar do aparelho</button></div></div>`;
    $('#de-novo').onclick = () => { motor.acordar(); P.tocarAoAbrir = tocar; rotear(); };
    $('#tirar-defeito').onclick = async () => {
      if (!await confirmar(`Apagar “${m.titulo}” deste aparelho?${m.nuvem ? ' O arquivo no Google Drive não muda.' : ''}`, 'Apagar')) return;
      P.musica = null; await musicas.apagar(m.id); aviso('Música apagada.'); location.hash = volta;
    };
    return; }
  if (location.hash !== '#/m/' + encodeURIComponent(id)) { P.tocarAoAbrir = null; return; } // já saiu desta tela enquanto as pistas abriam
  P.doInicio = false;
  if (doInicio && !motor.externo && motor.estado.pos > 0) motor.ir(0);
  desenharCorpo();
  desenharDock();
  atualizarTransporte();
  tela.onclick = cliquePlayer;
  tela.oninput = inputPlayer;
  const tecla = e => teclasPlayer(e);
  document.addEventListener('keydown', tecla);
  saindo = () => {
    document.removeEventListener('keydown', tecla); if (P.sync) P.sync = null;
    if (item && P.musica === m && motor.estado.dur && motor.estado.pos > motor.estado.dur * 0.6) fila.mudar(item, { feito: true }); // saiu quase no fim: já cantou
    largarVideo();
  };
  if (P.tocarAoAbrir === id && !semSom(m) && !motor.estado.tocando) tocarPausar();
  P.tocarAoAbrir = null;
  letraAoAbrir(P.musica);
}

function desenharCorpo() {
  const m = P.musica, c = $('#corpo');
  if (!c || !m) return;
  const pl = $('.player'); if (pl) pl.dataset.aba = P.aba;
  P.linhaAtual = -2;
  if (P.sync) { desenharSync(); return; }
  if (P.aba === 'capa') {
    c.innerHTML = `<div class="vista-capa">${capaHtml(m, 'capa-x')}<div class="v-tit"><b>${esc(m.titulo)}</b><small>${esc(m.artista || '')}</small></div>
      ${P.linhas.length ? '<p class="v-linha" data-linha-atual></p>' : ''}</div>`;
  } else if (P.aba === 'letra') {
    if (P.linhas.length && layoutAtual() === 'karaoke' && !$('.palco')) {
      c.innerHTML = acertarHtml(m) + `<div class="kar" style="--fs:${P.aj.fonte}"><p class="kar-agora"><span data-kar-agora></span></p><p class="kar-depois" data-kar-depois></p></div>`;
    } else if (P.linhas.length) {
      c.innerHTML = acertarHtml(m) + `<ol class="letra-sync" style="--fs:${P.aj.fonte}">${P.linhas.map((l, i) => `<li data-i="${i}">${esc(l.txt) || '<span class="pausa">♪</span>'}</li>`).join('')}</ol>`;
    } else if (m.letra) {
      c.innerHTML = `<div class="letra-livre" style="--fs:${P.aj.fonte}">${esc(m.letra).replace(/\n/g, '<br>')}</div>
        <div class="dica">A letra ainda não acompanha a música. <button class="link" data-acao="sincronizar">Sincronizar agora</button></div>`;
    } else {
      c.innerHTML = buscandoLetra.has(m.id) ? '<div class="vazio"><p>Procurando a letra na internet…</p></div>'
        : `<div class="vazio"><p>${m.letraEm ? 'Não achei a letra desta música.' : 'Esta música ainda não tem letra.'}</p>
          <div class="linha-bts"><button class="bt" data-acao="procurar-letra">Procurar ${m.letraEm ? 'de novo' : 'na internet'}</button>
          <a class="bt" href="${esc(buscaGoogle(m))}" target="_blank" rel="noopener">Ver no Google</a>
          <a class="bt" href="#/editar/${encodeURIComponent(m.id)}">Colar a letra</a></div></div>`;
    }
  } else if (P.aba === 'cifra') {
    if (m.cifra) {
      const semis = tocaYouTube(m) ? P.aj.semisCifra : P.aj.semis;
      const acs = acordesDaCifra(m.cifra, semis, m.tom);
      c.innerHTML = `<div class="faixa-ac">${acs.map(a => `<span>${esc(a)}</span>`).join('')}</div>
        <div class="cifra cifra-auto" style="--fs:${P.aj.fonte}">${cifraHtml(m.cifra, semis, m.tom)}</div>`;
    } else {
      c.innerHTML = `<div class="vazio"><p>Esta música ainda não tem cifra.</p><p class="sub">Copie a cifra de onde quiser (acordes na linha de cima) e cole em Editar.</p><a class="bt" href="#/editar/${encodeURIComponent(m.id)}">Colar cifra</a></div>`;
    }
  } else if (P.aba === 'video') {
    c.innerHTML = m.youtube
      ? `<div class="video"><iframe src="https://www.youtube.com/embed/${esc(m.youtube)}?rel=0" title="Vídeo de referência" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>
         <p class="dica">Vídeo de referência, tocado pelo próprio YouTube. A banda do Palco toca só as pistas que você guardou.</p>`
      : `<div class="vazio"><p>Sem vídeo de referência.</p><a class="bt" href="#/editar/${encodeURIComponent(m.id)}">Colar link do YouTube</a></div>`;
  }
  atualizarLetra();
}

/* ---- letra no tempo do vídeo: a gravação da letra pode ter uma introdução diferente ---- */
const primeiraLinha = () => P.linhas.find(l => l.txt.trim());
function acertarHtml(m) {
  const l = primeiraLinha();
  if (!tocaYouTube(m) || P.aj.acertada || !l || $('.palco')) return '';
  return `<div class="acertar"><span>Quando cantarem <b>“${esc(l.txt)}”</b>, toque em <b>Agora</b>: a letra entra no tempo do vídeo.</span><button class="bt bt-pri bt-peq" data-acao="letra-agora">Agora</button><button class="bt-ic" data-acao="letra-certa" aria-label="A letra já está certa">✕</button></div>`;
}
function mudarAtraso(d) {
  P.aj.atraso = Math.round((P.aj.atraso + d) * 100) / 100;
  P.linhaAtual = -2; salvarAjustes(); atualizarLetra();
}
/** + quer dizer letra mais tarde */
const atrasoTxt = () => { const v = -P.aj.atraso; return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2).replace(/0$/, '').replace('.', ',')}s`; };

/* ---- partes da música (Intro, Verso, Refrão…), marcadas pela pessoa ---- */
const NOMES_PARTES = ['Intro', 'Verso', 'Pré-refrão', 'Refrão', 'Ponte', 'Solo', 'Final'];
const partesDe = m => (m.partes || []).slice().sort((a, b) => a.t - b.t);
function partesHtml(m, editar = true) {
  const l = partesDe(m);
  if (!l.length) return editar ? `<div class="partes"><button class="parte parte-add" data-acao="partes">${ico('marcar')} Marcar as partes da música</button></div>` : '';
  return `<div class="partes">${l.map((p, i) => `<button class="parte" data-parte="${i}">${esc(p.nome)}</button>`).join('')}${editar ? `<button class="parte parte-add" data-acao="partes" aria-label="Editar as partes">${ico('marcar')}</button>` : ''}</div>`;
}
function janelaPartes() {
  const m = P.musica;
  const j = janela(`<h3>Partes da música</h3>
    <p class="j-txt">Toque a música e, quando a parte começar, toque no nome dela.</p>
    <div class="pt-play"><button class="bt-play mini-play" data-acao="tocar" aria-label="Tocar"></button><b data-pos>0:00</b><input type="range" data-barra min="0" step="0.1" aria-label="Posição"><span data-dur></span></div>
    <div class="pt-nomes">${NOMES_PARTES.map(n => `<button class="bt" data-nova-parte="${n}">${n}</button>`).join('')}</div>
    <ul class="pt-lista" id="ptlista"></ul>
    <div class="j-bts"><button class="bt bt-pri" data-fechar>Pronto</button></div>`);
  const pintar = () => { $('#ptlista').innerHTML = partesDe(m).map((p, i) => `<li><button class="pt-ir" data-ir="${i}"><small>${formatarTempo(p.t)}</small><b>${esc(p.nome)}</b></button><button class="bt-ic" data-tirar-parte="${i}" aria-label="Tirar ${esc(p.nome)}">${ico('lixo')}</button></li>`).join('') || '<li class="vazio-li">Nenhuma parte marcada ainda.</li>'; };
  const guardar = async l => { m.partes = l; m.ajustes = P.aj; await musicas.salvar(m); pintar(); desenharFaixa(); atualizarTransporte(); };
  pintar(); atualizarTransporte();
  j.el.oninput = inputPlayer;
  j.el.onclick = e => {
    const n = e.target.closest('[data-nova-parte]'), ir = e.target.closest('[data-ir]'), x = e.target.closest('[data-tirar-parte]');
    if (e.target.closest('[data-acao="tocar"]')) tocarPausar();
    else if (n) {
      const t = Math.round(motor.estado.pos * 10) / 10;
      guardar([...partesDe(m).filter(p => Math.abs(p.t - t) > 0.5), { t, nome: n.dataset.novaParte }]);
    } else if (ir) motor.ir(partesDe(m)[+ir.dataset.ir].t);
    else if (x) guardar(partesDe(m).filter((_, i) => i !== +x.dataset.tirarParte));
  };
}

/** acima da letra: onda do som (Estúdio) e partes da música */
function desenharFaixa() {
  const f = $('#faixa'), m = P.musica; if (!f || !m) return;
  f.dataset.parte = '';
  if ($('.palco')) { f.innerHTML = m.pistas.length ? partesHtml(m, false) : ''; return; }
  if (!m.pistas.length) { f.innerHTML = ''; return; }
  const dur = motor.estado.dur || duracaoDe(m) || 1;
  const onda = layoutAtual() === 'estudio' ? `<div class="onda-cx"><span data-pos>0:00</span>
      <div class="onda" id="onda">${ondaHtml(barrasDaOnda(m, P.aj))}${partesDe(m).map(p => `<i class="o-marca" style="left:${Math.min(100, p.t / dur * 100)}%"></i>`).join('')}<input type="range" data-barra min="0" step="0.1" aria-label="Posição na música"></div>
      <span data-dur>0:00</span></div>` : '';
  f.innerHTML = onda + partesHtml(m);
}

function desenharDock() {
  const d = $('#dock'); if (!d || !P.musica) return;
  const m = P.musica, aj = P.aj, lay = layoutAtual();
  const tom = tomAtual();
  desenharFaixa();
  let navRep = '';
  if (P.rep) {
    const ultima = P.rep.i >= P.rep.musicas.length - 1;
    const nomeado = lay === 'roteiro' || lay === 'karaoke', prox = P.rep.itens && !ultima ? P.rep.cantores[P.rep.i + 1] : '';
    navRep = nomeado
      ? `<div class="a-seguir"><button class="bt-red" data-acao="rep" data-d="-1" ${P.rep.i ? '' : 'disabled'} aria-label="Música anterior">${ico('voltar')}</button>
          <button class="seguinte" data-acao="rep" data-d="1" ${ultima ? 'disabled' : ''}><span><small>${ultima ? (P.rep.itens ? 'Fila' : 'Repertório') : prox ? `${esc(prox)}, prepare-se` : 'A seguir'}</small><b id="seguinte">${ultima ? 'Última música' : '…'}</b></span>${ultima ? '' : ico('seta')}</button></div>`
      : `<div class="rep-nav"><button class="bt" data-acao="rep" data-d="-1" ${P.rep.i ? '' : 'disabled'}>‹ Anterior</button><span>${P.rep.i + 1} de ${P.rep.musicas.length}</span><button class="bt" data-acao="rep" data-d="1" ${ultima ? 'disabled' : ''}>Próxima ›</button></div>`;
    if (nomeado && !ultima) musicas.pegar(P.rep.musicas[P.rep.i + 1]).then(n => { const el = $('#seguinte'); if (el && n) el.textContent = n.titulo; }).catch(() => { });
  }
  const barra = `<div class="tempo-linha"><span data-pos>0:00</span><input type="range" data-barra min="0" step="0.1" aria-label="Posição"><span data-dur>0:00</span></div>`;
  if (tocaYouTube(m)) { d.innerHTML = lay === 'foco' ? dockFoco(barra, dockVideo(m), navRep) : barra + dockVideo(m) + navRep; atualizarTransporte(); return; }
  if (!(m.pistas || []).length) {
    d.innerHTML = `<div class="sem-audio">
        <p><b>Esta música ainda não tem áudio.</b> ${m.lrc ? 'A letra já acompanha a música' : m.letra ? 'A letra já está aqui' : 'Ela já está no app'}. Toque pelo YouTube, sem baixar nada, ou escolha um arquivo (VS ou MP3) para mudar o tom e tirar instrumentos.</p>
        <div class="linha-bts"><button class="bt bt-pri" data-acao="yt-trocar">${ico('tocar')} Tocar pelo YouTube</button><label class="bt bt-arq">＋ Escolher o áudio<input type="file" multiple accept="${ACEITA}" data-audio-dock></label><a class="bt" href="#/editar/${encodeURIComponent(m.id)}">Mais opções</a></div>
      </div>${navRep}`;
    $('[data-audio-dock]', d).onchange = e => levarParaBiblioteca(m, e.target.files);
    return;
  }
  const notaFila = m.fila ? `<p class="fila-nota">${m.fila.estado === 'erro' ? 'A IA não conseguiu separar esta música; ela toca inteira.' : FILA.atual === m.id ? 'A IA está separando as pistas. Por enquanto toca a música inteira.' : 'Na fila da IA para separar as pistas. Por enquanto toca a música inteira.'} <a href="#/biblioteca">Biblioteca</a></p>` : '';
  const tempo = lay === 'estudio' ? '' : barra;
  const controles = `<div class="controles">
      <div class="ctl-tom">
        <button class="bt-red" data-acao="tom" data-d="-1" aria-label="Baixar meio tom">−</button>
        <div class="tom-vis"><small>Tom</small><b>${tom ? esc(tom) : (aj.semis > 0 ? '+' : '') + aj.semis}</b>${tom && aj.semis ? `<small>${aj.semis > 0 ? '+' : ''}${aj.semis / 2} tom</small>` : '<small>&nbsp;</small>'}</div>
        <button class="bt-red" data-acao="tom" data-d="1" aria-label="Subir meio tom">+</button>
      </div>
      <div class="ctl-play">
        <button class="bt-red bt-10" data-acao="voltar" aria-label="Voltar 10 segundos">↺</button>
        <button class="bt-play" data-acao="tocar" aria-label="Tocar"></button>
        <button class="bt-red bt-10" data-acao="avancar" aria-label="Avançar 10 segundos">↻</button>
      </div>
      <div class="ctl-vel">
        <button class="bt-red" data-acao="vel" data-d="-1" aria-label="Mais devagar">−</button>
        <div class="tom-vis"><small>Veloc.</small><b>${Math.round(aj.tempo * 100)}%</b><small>${m.bpm ? Math.round(m.bpm * aj.tempo) + ' bpm' : '&nbsp;'}</small></div>
        <button class="bt-red" data-acao="vel" data-d="1" aria-label="Mais rápido">+</button>
      </div>
    </div>`;
  const mixer = `<div class="mixer" id="mixer">${mixerHtml()}</div>`;
  d.innerHTML = lay === 'foco' ? dockFoco(tempo, notaFila + controles + mixer, navRep) : notaFila + (lay === 'estudio' ? mixer + controles : tempo + controles + mixer) + navRep;
  atualizarTransporte();
}

/** Foco: uma linha só; o resto abre no botão Mais */
function dockFoco(barra, controles, navRep) {
  const m = P.musica, tom = tomAtual(), r = P.rep;
  const lado = tocaYouTube(m) ? `<button class="bt" data-aba-p="${P.aba === 'cifra' ? 'letra' : 'cifra'}">${P.aba === 'cifra' ? 'Letra' : 'Cifra'}</button>`
    : `<button class="bt" data-acao="foco-mais">Tom ${esc(tom || (P.aj.semis > 0 ? '+' : '') + P.aj.semis)}</button>`;
  const pulo = d => (r ? `<button class="bt-red" data-acao="rep" data-d="${d}" ${r.musicas[r.i + d] ? '' : 'disabled'} aria-label="${d < 0 ? 'Música anterior' : 'Próxima música'}">${ico(d < 0 ? 'anterior' : 'proxima')}</button>`
    : `<button class="bt-red" data-acao="${d < 0 ? 'voltar' : 'avancar'}" aria-label="${d < 0 ? 'Voltar' : 'Avançar'} 10 segundos">${d < 0 ? '↺' : '↻'}</button>`);
  return `${barra}<div class="foco-linha">${lado}<span>${pulo(-1)}<button class="bt-play" data-acao="tocar" aria-label="Tocar"></button>${pulo(1)}</span>
      <button class="bt" data-acao="foco-mais" aria-expanded="${!!P.focoMais}">${P.focoMais ? 'Menos ▾' : 'Mais ▴'}</button></div>
    ${P.focoMais ? `<div class="foco-extra">${controles}${navRep}</div>` : ''}`;
}

/** controles da música que toca pelo YouTube: o tom só muda na cifra */
function dockVideo(m) {
  const aj = P.aj, tom = tomAtual(), naCifra = P.aba === 'cifra' && m.cifra;
  const lado = naCifra ? `<button class="bt-red" data-acao="tom" data-d="-1" aria-label="Baixar meio tom na cifra">−</button>
        <div class="tom-vis"><small>Cifra</small><b>${tom ? esc(tom) : (aj.semisCifra > 0 ? '+' : '') + aj.semisCifra}</b><small>${tom && aj.semisCifra ? `${aj.semisCifra > 0 ? '+' : ''}${aj.semisCifra / 2} tom` : '&nbsp;'}</small></div>
        <button class="bt-red" data-acao="tom" data-d="1" aria-label="Subir meio tom na cifra">+</button>`
    : P.linhas.length ? `<button class="bt-red" data-acao="atraso" data-d="0.5" aria-label="Letra meio segundo mais cedo">−</button>
        <div class="tom-vis"><small>Letra</small><b class="atraso-vis">${atrasoTxt()}</b><small>${aj.atraso ? (aj.atraso > 0 ? 'mais cedo' : 'mais tarde') : '&nbsp;'}</small></div>
        <button class="bt-red" data-acao="atraso" data-d="-0.5" aria-label="Letra meio segundo mais tarde">+</button>` : '';
  return `<div class="controles ctl-video">
      <div class="ctl-tom">${lado}</div>
      <div class="ctl-play">
        <button class="bt-red bt-10" data-acao="voltar" aria-label="Voltar 10 segundos">↺</button>
        <button class="bt-play" data-acao="tocar" aria-label="Tocar"></button>
        <button class="bt-red bt-10" data-acao="avancar" aria-label="Avançar 10 segundos">↻</button>
      </div>
      <div class="ctl-vel">
        <button class="bt-red" data-acao="vel" data-d="-1" aria-label="Mais devagar">−</button>
        <div class="tom-vis"><small>Veloc.</small><b>${Math.round(aj.tempo * 100)}%</b><small>&nbsp;</small></div>
        <button class="bt-red" data-acao="vel" data-d="1" aria-label="Mais rápido">+</button>
      </div>
    </div>`;
}

function mixerHtml() {
  const m = P.musica, aj = P.aj, lay = layoutAtual();
  const algumSolo = m.pistas.some(p => aj.solo[p.id]);
  const calada = p => !!(aj.mudo[p.id] || (algumSolo && !aj.solo[p.id]));
  const vol = p => (aj.vol[p.id] != null ? aj.vol[p.id] : 1);
  if (lay === 'estudio') {
    return `<div class="mesa">${m.pistas.map(p => `<div class="fader${calada(p) ? ' calado' : ''}" data-pista="${esc(p.id)}" style="--cor:${corPista(p.tipo)}">
        <div class="trilho"><input type="range" min="0" max="1.25" step="0.01" value="${vol(p)}" data-vol aria-label="Volume de ${esc(p.nome)}" style="--p:${vol(p) / 1.25 * 100}%"></div>
        <button class="f-ic" data-acao="mudo" aria-pressed="${!calada(p)}" aria-label="${aj.mudo[p.id] ? 'Pôr de volta' : 'Tirar'} ${esc(p.nome)}">${icoPista(p.tipo)}</button>
        <span class="f-nome">${esc(p.nome)}</span>
        <button class="f-so${aj.solo[p.id] ? ' on' : ''}" data-acao="solo" aria-pressed="${!!aj.solo[p.id]}" aria-label="Escutar só ${esc(p.nome)}">Só</button>
      </div>`).join('')}</div>`;
  }
  if (!prefs.get('mixerAberto', false)) {
    return `<div class="pads">${m.pistas.map(p => `<button class="pad${calada(p) ? ' fora' : ''}" style="--cor:${corPista(p.tipo)}" data-pista="${esc(p.id)}" data-acao="mudo" aria-pressed="${!calada(p)}" title="${calada(p) ? 'Pôr de volta' : 'Tirar'} ${esc(p.nome)}">
        <span class="pad-ic">${icoPista(p.tipo)}</span><span class="pad-txt"><b>${esc(p.nome)}</b><small>${aj.mudo[p.id] ? 'fora' : calada(p) ? 'calada' : aj.solo[p.id] ? 'só ela' : 'tocando'}</small></span></button>`).join('')}</div>
    <button class="mixer-abrir" data-acao="mixer-abrir">Volumes e solo ▾</button>`;
  }
  return `<button class="mixer-abrir" data-acao="mixer-abrir">Fechar volumes ▴</button>` + m.pistas.map(p => `<div class="canal${calada(p) ? ' calado' : ''}" data-pista="${esc(p.id)}" style="--cor:${corPista(p.tipo)}">
      <span class="c-ic">${icoPista(p.tipo)}</span>
      <span class="c-nome">${esc(p.nome)}</span>
      <button class="c-bt${aj.mudo[p.id] ? ' on' : ''}" data-acao="mudo" title="Tirar a pista (mudo)">${aj.mudo[p.id] ? 'Fora' : 'Tirar'}</button>
      <button class="c-bt c-solo${aj.solo[p.id] ? ' on' : ''}" data-acao="solo" title="Escutar só esta">Só</button>
      <input type="range" class="c-vol" min="0" max="1.25" step="0.01" value="${vol(p)}" data-vol aria-label="Volume de ${esc(p.nome)}" style="--p:${vol(p) / 1.25 * 100}%">
    </div>`).join('');
}
function redesenharMixer() {
  const el = $('#mixer'); if (!el) return;
  const mesa = $('.mesa', el), x = mesa ? mesa.scrollLeft : 0;
  el.innerHTML = mixerHtml();
  if (x) $('.mesa', el).scrollLeft = x;
  repintarOnda();
}
/** a onda mostra só o que está soando: muda junto com o mixer */
function repintarOnda() {
  const o = $('#onda'); if (!o || !P.musica) return;
  const d = caminhoDaOnda(barrasDaOnda(P.musica, P.aj));
  for (const p of $$('path', o)) p.setAttribute('d', d);
}

async function cliquePlayer(e) {
  const ab = e.target.closest('[data-aba-p]');
  if (ab) { P.aba = ab.dataset.abaP; prefs.set('aba', P.aba); $$('[data-aba-p]').forEach(b => b.classList.toggle('on', b.dataset.abaP === P.aba)); desenharCorpo(); if (tocaYouTube(P.musica) || layoutAtual() === 'foco') desenharDock(); return; }
  const tm = e.target.closest('[data-tocar-musica]');
  if (tm) { // lista ao lado (Compacto)
    e.preventDefault();
    if (tm.dataset.tocarMusica === P.musica.id) { tocarPausar(); return; }
    motor.acordar(); P.tocarAoAbrir = tm.dataset.tocarMusica;
    location.hash = '#/m/' + encodeURIComponent(P.tocarAoAbrir);
    return;
  }
  const pt = e.target.closest('button[data-parte]');
  if (pt) { motor.ir(partesDe(P.musica)[+pt.dataset.parte].t); P.linhaAtual = -2; return; }
  const li = e.target.closest('.letra-sync li');
  if (li && !P.sync) { const l = P.linhas[+li.dataset.i]; if (l) { motor.ir(Math.max(0, l.t - (P.aj.atraso || 0) - 0.3)); P.linhaAtual = -2; } return; }
  const b = e.target.closest('[data-acao]'); if (!b) return;
  const aj = P.aj, m = P.musica;
  switch (b.dataset.acao) {
    case 'tocar': await tocarPausar(); break;
    case 'voltar': motor.ir(Math.max(0, motor.estado.pos - 10)); break;
    case 'avancar': motor.ir(Math.min(motor.estado.dur - 0.5, motor.estado.pos + 10)); break;
    case 'tom':
      if (tocaYouTube(m)) {
        aj.semisCifra = Math.max(-8, Math.min(8, aj.semisCifra + +b.dataset.d));
        salvarAjustes(); desenharDock(); if (P.aba === 'cifra') desenharCorpo();
        break;
      }
      aj.semis = Math.max(-8, Math.min(8, aj.semis + +b.dataset.d));
      motor.parametros({ semis: aj.semis }); salvarAjustes(); desenharDock();
      if (P.aba === 'cifra') desenharCorpo();
      break;
    case 'atraso': mudarAtraso(+b.dataset.d); desenharDock(); break;
    case 'letra-agora': {
      if (!motor.estado.tocando) { aviso('Toque a música primeiro.'); break; }
      aj.acertada = true;
      mudarAtraso(primeiraLinha().t - motor.estado.pos - aj.atraso);
      desenharCorpo(); desenharDock(); aviso('Letra no tempo do vídeo.');
      break;
    }
    case 'procurar-letra': if (!navigator.onLine) aviso('Sem internet agora.'); else { const r = await completarLetra(m); if (!r) aviso(r === null ? 'A base de letras não respondeu. Tente de novo daqui a pouco.' : 'Não achei a letra. Confira o título e o cantor em Editar.', 4500); } break;
    case 'letra-certa': aj.acertada = true; salvarAjustes(); desenharCorpo(); break;
    case 'yt-trocar': janelaVideo(m); break;
    case 'vel':
      if (tocaYouTube(m)) {
        aj.tempo = VELOCIDADES[Math.max(0, Math.min(VELOCIDADES.length - 1, VELOCIDADES.indexOf(aj.tempo) + +b.dataset.d))];
        motor.parametros({ tempo: aj.tempo }); salvarAjustes(); desenharDock();
        break;
      }
      aj.tempo = Math.round(Math.max(0.5, Math.min(1.5, aj.tempo + 0.05 * +b.dataset.d)) * 100) / 100;
      motor.parametros({ tempo: aj.tempo }); salvarAjustes(); desenharDock();
      break;
    case 'mudo': case 'solo': {
      const id = b.closest('[data-pista]').dataset.pista;
      const obj = b.dataset.acao === 'mudo' ? aj.mudo : aj.solo;
      if (obj[id]) delete obj[id]; else obj[id] = true;
      motor.mixer(m.pistas, aj); salvarAjustes();
      redesenharMixer();
      break;
    }
    case 'mixer-abrir': prefs.set('mixerAberto', !prefs.get('mixerAberto', false)); redesenharMixer(); break;
    case 'rep': passoRepertorio(+b.dataset.d); break;
    case 'menu': menuMusica(); break;
    case 'layout': janelaLayout(); break;
    case 'foco-mais': P.focoMais = !P.focoMais; $('.player').classList.toggle('mais', P.focoMais); desenharDock(); break;
    case 'partes': janelaPartes(); break;
    case 'sincronizar': iniciarSync(); break;
    case 'sync-marcar': marcarSync(); break;
    case 'sync-desfazer': desfazerSync(); break;
    case 'sync-salvar': salvarSync(); break;
    case 'sync-sair': P.sync = null; motor.pausar(); desenharCorpo(); break;
  }
}

function inputPlayer(e) {
  const t = e.target;
  if (t.matches('[data-barra]')) { motor.ir(+t.value); preencherBarra(t, t.value / t.max * 100 + '%'); P.linhaAtual = -2; return; }
  if (t.matches('[data-vol]')) {
    const id = t.closest('[data-pista]').dataset.pista;
    P.aj.vol[id] = +t.value; t.style.setProperty('--p', t.value / 1.25 * 100 + '%');
    motor.mixer(P.musica.pistas, P.aj); salvarAjustes();
    repintarOnda();
  }
}

function teclasPlayer(e) {
  if (e.target.closest('input, textarea, select') || !$('#camada').hidden) return;
  if (P.sync && (e.key === 'Enter' || e.key === 'ArrowDown')) { e.preventDefault(); marcarSync(); return; }
  if (e.key === ' ' || e.key === 'k') { e.preventDefault(); tocarPausar(); }
  else if (e.key === 'ArrowLeft') motor.ir(Math.max(0, motor.estado.pos - 5));
  else if (e.key === 'ArrowRight') motor.ir(motor.estado.pos + 5);
  else if (e.key === '+' || e.key === '=') $('[data-acao="tom"][data-d="1"]')?.click();
  else if (e.key === '-') $('[data-acao="tom"][data-d="-1"]')?.click();
  else if (e.key === 'PageDown' && P.rep) passoRepertorio(1);
  else if (e.key === 'PageUp' && P.rep) passoRepertorio(-1);
}

function menuMusica() {
  const m = P.musica, aj = P.aj;
  const j = janela(`
    <h3>${esc(m.titulo)}</h3>
    <div class="menu">
      <a class="mi" href="#/editar/${encodeURIComponent(m.id)}" data-fechar>✎ Editar música, letra e cifra</a>
      <div class="mi mi-linha">Tamanho do texto <span><button class="bt-red" data-f="-1">A−</button><button class="bt-red" data-f="1">A+</button></span></div>
      ${P.linhas.length ? `<div class="mi mi-linha">Letra <span><button class="bt-red" data-a="1" title="Letra mais cedo">−¼s</button><b id="atr">${atrasoTxt()}</b><button class="bt-red" data-a="-1" title="Letra mais tarde">+¼s</button></span></div>
      ${tocaYouTube(m) ? '<button class="mi" data-acao2="acertar">◎ Acertar a letra com o vídeo</button>' : ''}
      <button class="mi" data-acao2="ressync">⟲ Sincronizar a letra de novo</button>` : ''}
      ${tocaYouTube(m) ? '<button class="mi" data-acao2="video">▶ Pôr outro vídeo (playback, karaokê…)</button><button class="mi" data-acao2="audio">＋ Pôr um arquivo de áudio (muda o tom e tira instrumentos)</button>' : semSom(m) ? '<button class="mi" data-acao2="video">▶ Tocar pelo YouTube</button>' : ''}
      ${m.pistas.length === 1 && m.pistas[0].tipo === 'mix' && !m.fila && !(P.musica && P.musica.id === m.id && motor.estado.tocando) ? '<button class="mi" data-acao2="separar">✂ Separar voz e instrumentos com IA</button>' : ''}
      ${m.pistas.length ? '<button class="mi" data-acao2="partes">⚑ Partes da música (intro, refrão…)</button>' : ''}
      <button class="mi" data-acao2="zerar">↺ Voltar ${tocaYouTube(m) ? 'o tom da cifra e a velocidade' : 'tom, velocidade e mixer'} ao normal</button>
      <button class="mi" data-acao2="addrep">☰ Pôr num repertório</button>
      <button class="mi" data-acao2="exportar">⇪ Exportar música (para outro aparelho)</button>
      <button class="mi mi-perigo" data-acao2="apagar">🗑 Apagar música</button>
    </div>
    ${m.credito ? `<p class="mi-credito"><a href="${esc(m.credito.pagina)}" target="_blank" rel="noopener">${esc(m.titulo)}</a>, ${esc(m.artista)}. Licença <a href="${esc(m.credito.url)}" target="_blank" rel="noopener">${esc(m.credito.licenca)}</a>.</p>` : ''}
    <div class="j-bts"><button class="bt" data-fechar>Fechar</button></div>`);
  j.el.onclick = async e => {
    const f = e.target.closest('[data-f]');
    if (f) { aj.fonte = Math.max(0.7, Math.min(2, Math.round((aj.fonte + 0.1 * +f.dataset.f) * 10) / 10)); salvarAjustes(); desenharCorpo(); return; }
    const a = e.target.closest('[data-a]');
    if (a) { mudarAtraso(0.25 * +a.dataset.a); $('#atr').textContent = atrasoTxt(); if (tocaYouTube(m)) desenharDock(); return; }
    const b = e.target.closest('[data-acao2]'); if (!b) return;
    const acao = b.dataset.acao2;
    j.fechar();
    if (acao === 'zerar') {
      P.aj = Object.assign(ajPadrao(), { fonte: aj.fonte, atraso: aj.atraso, acertada: aj.acertada, vol: { ...(m.volBase || {}) } });
      motor.parametros({ semis: 0, tempo: 1 }); motor.mixer(m.pistas, P.aj); salvarAjustes(); desenharDock(); desenharCorpo();
    } else if (acao === 'acertar') {
      aj.acertada = false; P.aba = 'letra';
      $$('[data-aba-p]').forEach(x => x.classList.toggle('on', x.dataset.abaP === 'letra'));
      salvarAjustes(); desenharCorpo(); desenharDock();
    } else if (acao === 'video') janelaVideo(m);
    else if (acao === 'audio') pedirAudio(m, `Áudio de “${m.titulo}”`, false);
    else if (acao === 'separar') {
      const x = await musicas.pegar(m.id);
      x.fila = { audio: x.pistas[0].audio, estado: 'esperando', desde: Date.now() };
      await musicas.salvar(x); P.musica = null; rotear();
      if (!FILA.rodando && !await podeRodarIA()) { const y = await musicas.pegar(m.id); if (y && y.fila) { delete y.fila; await musicas.salvar(y); P.musica = null; rotear(); } }
      else rodarFila();
    } else if (acao === 'ressync') iniciarSync();
    else if (acao === 'partes') janelaPartes();
    else if (acao === 'addrep') escolherRepertorio(m.id);
    else if (acao === 'exportar') exportarMusicas([m.id], `${m.titulo}`);
    else if (acao === 'apagar') {
      if (await confirmar(`Apagar “${m.titulo}” e as pistas guardadas no aparelho?`, 'Apagar')) {
        clearTimeout(salvarAjT); salvarAjT = 0;
        motor.pausar(); fecharYouTube(); P.musica = null;
        await musicas.apagar(m.id); aviso('Música apagada.'); location.hash = '#/';
      }
    }
  };
}

/* ---- sincronizar a letra tocando ---- */
function iniciarSync() {
  const m = P.musica;
  const texto = m.letra || P.linhas.map(l => l.txt).join('\n');
  const linhas = texto.split('\n').map(s => s.trim()).filter(Boolean);
  if (!linhas.length) { aviso('Adicione a letra primeiro (Editar).'); return; }
  P.sync = { linhas, marcas: [] };
  P.aba = 'letra';
  $$('[data-aba-p]').forEach(b => b.classList.toggle('on', b.dataset.abaP === 'letra'));
  motor.pausar(); motor.ir(0);
  desenharSync();
}
function desenharSync() {
  const s = P.sync, c = $('#corpo');
  const i = s.marcas.length;
  c.innerHTML = `<div class="sync">
    <p class="dica">Toque <b>Tocar</b> e, a cada linha que começa a ser cantada, toque em <b>Marcar</b> (ou Enter).</p>
    <ol class="sync-lista">${s.linhas.map((l, k) => `<li class="${k < i ? 'l-passou' : k === i ? 'l-atual' : ''}">${s.marcas[k] != null ? `<small>${formatarTempo(s.marcas[k])}</small>` : ''}${esc(l)}</li>`).join('')}</ol>
    <div class="sync-bts">
      <button class="bt" data-acao="sync-desfazer" ${i ? '' : 'disabled'}>Desfazer</button>
      <button class="bt bt-pri bt-grande" data-acao="sync-marcar" ${i < s.linhas.length ? '' : 'disabled'}>Marcar</button>
      <button class="bt" data-acao="${i === s.linhas.length ? 'sync-salvar' : 'sync-sair'}">${i === s.linhas.length ? 'Salvar' : 'Sair'}</button>
    </div></div>`;
  const at = c.querySelector('.l-atual'); if (at) at.scrollIntoView({ block: 'center' });
}
function marcarSync() {
  const s = P.sync; if (!s || s.marcas.length >= s.linhas.length) return;
  s.marcas.push(Math.max(0, motor.estado.pos - 0.15));
  if (s.marcas.length === s.linhas.length) aviso('Todas as linhas marcadas. Toque em Salvar.');
  desenharSync();
}
function desfazerSync() {
  const s = P.sync; if (!s || !s.marcas.length) return;
  const t = s.marcas.pop();
  motor.ir(Math.max(0, t - 2));
  desenharSync();
}
async function salvarSync() {
  const s = P.sync, m = P.musica;
  m.lrc = escreverLRC(s.linhas.map((txt, k) => ({ t: s.marcas[k], txt })));
  if (!m.letra) m.letra = s.linhas.join('\n');
  P.linhas = lerLRC(m.lrc); P.sync = null; P.aj.atraso = 0; P.aj.acertada = true;
  m.ajustes = P.aj;
  await musicas.salvar(m);
  motor.pausar();
  aviso('Letra sincronizada.');
  desenharCorpo();
}

/* ---------------- Adicionar / editar ---------------- */
async function telaForm(id) {
  const m = id ? await musicas.pegar(id) : null;
  if (id && !m) { location.hash = '#/'; return; }
  const f = m ? structuredClone(m) : { titulo: '', artista: '', estilo: '', tom: '', bpm: '', youtube: '', letra: '', lrc: '', cifra: '', pistas: [] };
  const novas = [];        // {file, nome, tipo}
  let modo = 'vs';         // vs | ia | unico
  let arquivoUnico = null;
  const removidas = new Set();
  tela.innerHTML = `
    <header class="topo topo-form"><a class="bt-ic" href="${m ? '#/m/' + encodeURIComponent(m.id) : '#/'}" aria-label="Voltar">‹</a><h1>${m ? 'Editar música' : 'Nova música'}</h1></header>
    <form class="form" id="form" autocomplete="off">
      <fieldset>
        <legend>Link do YouTube <small>(opcional)</small></legend>
        <div class="linha-in"><input class="campo" name="yt" placeholder="https://youtu.be/…" value="${f.youtube ? 'https://youtu.be/' + esc(f.youtube) : ''}"><button type="button" class="bt" data-acao="yt">Buscar</button></div>
        <p class="ajuda">Preenche título e cantor e procura a letra sincronizada. Sem arquivo de áudio, a música toca pelo próprio YouTube, com a letra e a cifra acompanhando. Para mudar o tom ou tirar instrumentos, escolha os arquivos abaixo.</p>
        <div id="ytficha"></div>
      </fieldset>
      <fieldset>
        <legend>Música</legend>
        <label>Título<input class="campo" name="titulo" required value="${esc(f.titulo)}"></label>
        <label>Cantor / banda<input class="campo" name="artista" value="${esc(f.artista || '')}"></label>
        <div class="grade3">
          <label>Estilo<select class="campo" name="estilo"><option value=""></option>${ESTILOS.map(e => `<option${e === f.estilo ? ' selected' : ''}>${e}</option>`).join('')}</select></label>
          <label>Tom original<input class="campo" name="tom" placeholder="G, Am…" value="${esc(f.tom || '')}"></label>
          <label>BPM<input class="campo" name="bpm" inputmode="numeric" placeholder="92" value="${esc(f.bpm || '')}"></label>
        </div>
        <div class="linha-in"><button type="button" class="bt bt-peq" data-acao="letras">Procurar letra na internet</button></div>
        <div id="letras"></div>
      </fieldset>
      <fieldset>
        <legend>Áudio ${m && m.pistas.length ? '<small>(pistas atuais)</small>' : ''}</legend>
        ${m && m.pistas.length ? `<ul class="pistas-ed" id="atuais">${f.pistas.map(p => `<li data-p="${esc(p.id)}"><span>${ICONES[p.tipo] || '🎵'}</span><input class="campo" value="${esc(p.nome)}" data-nome><button type="button" class="bt-ic" data-acao="rem" aria-label="Remover pista">✕</button></li>`).join('')}</ul><p class="ajuda">Para acrescentar pistas, escolha arquivos abaixo.</p>` : ''}
        <div class="modos" role="radiogroup">
          <label class="modo"><input type="radio" name="modo" value="vs" checked><span><b>Pistas separadas (VS)</b><small>Um arquivo por instrumento: voz, bateria, baixo, teclado…</small></span></label>
          ${m && m.pistas.length ? '' : `<label class="modo"><input type="radio" name="modo" value="ia"><span><b>Um áudio só → separar com IA</b><small>A IA tira voz, bateria, baixo e harmonia de um MP3, no próprio aparelho. Baixa o modelo (166 MB) uma vez; leva alguns minutos por música.</small></span></label>
          <label class="modo"><input type="radio" name="modo" value="unico"><span><b>Um áudio só, sem separar</b><small>Só tom, velocidade e letra. Bom para playbacks.</small></span></label>`}
        </div>
        <div id="arquivos"></div>
      </fieldset>
      <fieldset>
        <legend>Letra</legend>
        <textarea class="campo" name="letra" rows="7" placeholder="Cole a letra (uma linha por verso). Se vier com tempos [00:12.30], ela já acompanha a música.">${esc(f.lrc || f.letra || '')}</textarea>
      </fieldset>
      <fieldset>
        <legend>Cifra</legend>
        <textarea class="campo mono" name="cifra" rows="8" placeholder="Cole a cifra com os acordes na linha de cima da letra.">${esc(f.cifra ? f.cifra : '')}</textarea>
        <p class="ajuda">Os acordes mudam junto quando você muda o tom da música.</p>
      </fieldset>
      <div class="form-fim"><button class="bt bt-pri bt-grande" type="submit">${m ? 'Salvar alterações' : 'Salvar música'}</button></div>
    </form>`;
  const form = $('#form');

  const desenharArquivos = () => {
    const a = $('#arquivos');
    if (modo === 'vs') {
      a.innerHTML = `<label class="soltar"><input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" multiple data-arq="vs"><span>Escolher arquivos das pistas</span></label>
        <ul class="pistas-ed">${novas.map((p, i) => `<li data-n="${i}"><span>${ICONES[p.tipo] || '🎵'}</span><input class="campo" value="${esc(p.nome)}" data-nnome><button type="button" class="bt-ic" data-acao="remn" aria-label="Remover">✕</button></li>`).join('')}</ul>`;
    } else {
      a.innerHTML = `<label class="soltar"><input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" data-arq="unico"><span>${arquivoUnico ? '✓ ' + esc(arquivoUnico.name) : 'Escolher o arquivo de áudio'}</span></label>`;
    }
  };
  desenharArquivos();

  form.onchange = e => {
    const t = e.target;
    if (t.name === 'modo') { modo = t.value; desenharArquivos(); return; }
    if (t.dataset.arq === 'vs') {
      for (const file of t.files) { const tp = tipoDaPista(file.name); novas.push({ file, nome: tp.nome, tipo: tp.tipo }); }
      desenharArquivos();
    } else if (t.dataset.arq === 'unico') { arquivoUnico = t.files[0] || null; desenharArquivos(); if (arquivoUnico && !form.titulo.value) form.titulo.value = arquivoUnico.name.replace(/\.[^.]+$/, ''); }
  };
  form.oninput = e => {
    const t = e.target;
    if (t.matches('[data-nnome]')) novas[+t.closest('[data-n]').dataset.n].nome = t.value;
  };

  let ytFicha = null;
  const procurarLetras = async () => {
    const box = $('#letras');
    const titulo = form.titulo.value.trim(); if (!titulo) { aviso('Preencha o título.'); return; }
    box.innerHTML = '<p class="ajuda">Procurando letras…</p>';
    try {
      const l = await buscarLetras(titulo, form.artista.value.trim());
      if (!l.length) { box.innerHTML = '<p class="ajuda">Nenhuma letra encontrada na LRCLIB. Cole a letra abaixo.</p>'; return; }
      box.innerHTML = `<p class="ajuda">Escolha a letra (LRCLIB, base aberta):</p><ul class="letras-res">${l.map((x, i) => `<li><button type="button" data-letra="${i}"><b>${esc(x.titulo)}</b><small>${esc(x.artista)}${x.duracao ? ' · ' + formatarTempo(x.duracao) : ''}</small>${x.lrc ? '<em>acompanha a música</em>' : '<em class="cinza">só texto</em>'}</button></li>`).join('')}</ul>`;
      box.onclick = e => {
        const b = e.target.closest('[data-letra]'); if (!b) return;
        const x = l[+b.dataset.letra];
        form.letra.value = x.lrc || x.texto;
        if (!form.artista.value) form.artista.value = x.artista;
        box.innerHTML = `<p class="ajuda ok">✓ Letra de “${esc(x.titulo)}” colocada abaixo${x.lrc ? ', já sincronizada' : ''}.</p>`;
      };
    } catch (e) { box.innerHTML = `<p class="ajuda">Sem conexão com a base de letras (${esc(e.message)}).</p>`; }
  };

  tela.onclick = async e => {
    const b = e.target.closest('[data-acao]'); if (!b) return;
    if (b.dataset.acao === 'yt') {
      const vid = idYouTube(form.yt.value);
      if (!vid) { aviso('Link do YouTube inválido.'); return; }
      $('#ytficha').innerHTML = '<p class="ajuda">Buscando o vídeo…</p>';
      try {
        ytFicha = await fichaYouTube(vid); ytFicha.id = vid;
        $('#ytficha').innerHTML = `<div class="ytficha"><img src="${esc(ytFicha.capa)}" alt=""><div><b>${esc(ytFicha.video)}</b><small>${esc(ytFicha.canal)}</small></div></div>`;
        if (!form.titulo.value || !m) form.titulo.value = ytFicha.titulo;
        if (!form.artista.value || !m) form.artista.value = ytFicha.artista;
        procurarLetras();
      } catch (err) { $('#ytficha').innerHTML = `<p class="ajuda">${esc(err.message)}</p>`; }
    } else if (b.dataset.acao === 'letras') procurarLetras();
    else if (b.dataset.acao === 'remn') { novas.splice(+b.closest('[data-n]').dataset.n, 1); desenharArquivos(); }
    else if (b.dataset.acao === 'rem') { const li = b.closest('[data-p]'); removidas.add(li.dataset.p); li.remove(); }
  };

  form.onsubmit = async e => {
    e.preventDefault();
    const titulo = form.titulo.value.trim();
    if (!titulo) { aviso('Preencha o título.'); return; }
    const restantes = f.pistas.filter(p => !removidas.has(p.id));
    if ((modo === 'ia' || modo === 'unico') && !arquivoUnico) { aviso('Escolha o arquivo de áudio.'); return; }
    // dados básicos
    const vid = idYouTube(form.yt.value);
    const letra = form.letra.value.trim();
    const cif = form.cifra.value.trim() ? lerCifra(form.cifra.value) : { texto: '', tom: '' };
    const dados = {
      id: m ? m.id : uid('m-'), criado: m ? m.criado : Date.now(),
      titulo, artista: form.artista.value.trim(), estilo: form.estilo.value,
      tom: form.tom.value.trim() || cif.tom || '', bpm: +form.bpm.value || 0,
      youtube: vid || '', capa: vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : (m ? m.capa || '' : ''),
      lrc: temSync(letra) ? letra : '',
      letra: temSync(letra) ? lerLRC(letra).map(l => l.txt).join('\n') : letra,
      cifra: cif.texto,
      ajustes: m ? m.ajustes || {} : {},
      partes: (m && m.partes) || [],
      ...(m && m.credito ? { credito: m.credito } : {}), ...(m && m.volBase ? { volBase: m.volBase } : {}), ...(m && m.origem ? { origem: m.origem } : {}),
    };
    // nomes editados das pistas atuais
    for (const inp of $$('#atuais [data-p]')) { const p = restantes.find(x => x.id === inp.dataset.p); if (p) p.nome = $('[data-nome]', inp).value.trim() || p.nome; }
    for (const p of f.pistas) if (removidas.has(p.id)) await audios.apagar(p.audio);
    dados.pistas = restantes;

    if (modo === 'ia') {
      const pistas = await separarComTela(arquivoUnico);
      if (!pistas) return;
      dados.pistas = pistas;
    } else if (modo === 'unico') {
      const audio = await audios.salvar(arquivoUnico);
      dados.pistas = [{ id: uid('p'), nome: 'Música completa', tipo: 'mix', audio }];
    } else {
      for (const n of novas) {
        const audio = await audios.salvar(n.file);
        dados.pistas.push({ id: uid('p'), nome: n.nome || 'Pista', tipo: n.tipo, audio });
      }
    }
    if (m && m.medida) dados.medida = m.medida;
    // editar uma música que está na fila da IA não a tira da fila
    const agora = m && await musicas.pegar(m.id);
    if (agora && agora.fila && dados.pistas.some(p => p.audio === agora.fila.audio)) dados.fila = agora.fila;
    await musicas.salvar(dados);
    pedirPersistencia();
    if (P.musica && P.musica.id === dados.id) { motor.pausar(); P.musica = null; }
    aviso(m ? 'Alterações salvas.' : 'Música salva.');
    location.hash = '#/m/' + encodeURIComponent(dados.id);
  };
}

async function separarComTela(arquivo) {
  const { separarArquivo } = await import('./separar.js');
  const j = janela(`<h3>Separando as pistas com IA</h3>
    <p class="j-txt" id="sstatus">Preparando…</p>
    <div class="progresso"><i id="sbarra" style="width:0%"></i></div>
    <p class="ajuda" id="sdet"></p>
    <p class="ajuda">Deixe esta tela aberta. No computador é bem mais rápido que no celular.</p>
    <div class="j-bts"><button class="bt" data-cancelar>Cancelar</button></div>`, { fechavel: false });
  const tarefa = separarArquivo(arquivo, {
    status: t => { const s = $('#sstatus'); if (s) s.textContent = t; },
    download: (a, t) => { $('#sbarra').style.width = (a / t * 100).toFixed(1) + '%'; $('#sdet').textContent = `${(a / 1048576).toFixed(0)} de ${(t / 1048576).toFixed(0)} MB`; },
    progresso: (a, t, resta, prov) => {
      $('#sbarra').style.width = (a / t * 100).toFixed(1) + '%';
      $('#sdet').textContent = `Trecho ${a} de ${t} · faltam ~${formatarTempo(resta)} · ${prov === 'webgpu' ? 'placa de vídeo' : 'processador'}`;
    },
  });
  let cancelado = false;
  j.el.querySelector('[data-cancelar]').onclick = () => { cancelado = true; tarefa.cancelar(); j.fechar(); aviso('Separação cancelada.'); };
  try {
    const pistas = await tarefa.promessa;
    j.fechar();
    return pistas;
  } catch (e) {
    if (!cancelado) { j.fechar(); janela(`<h3>Não deu para separar</h3><p class="j-txt">${esc(e.message)}</p><p class="ajuda">Tente num computador com Chrome ou Edge atualizado, ou use a opção “Um áudio só, sem separar”.</p><div class="j-bts"><button class="bt" data-fechar>Fechar</button></div>`); }
    return null;
  }
}

/* ---------------- pedir o áudio assim que a música chega pelo link ---------------- */
// arquivos escolhidos fora da Biblioteca: ela confere e depois volta para onde a pessoa estava
let paraBiblioteca = null;
function levarParaBiblioteca(m, files) {
  if (!files || !files.length) return;
  paraBiblioteca = { itens: [...files].map(file => ({ file, caminho: file.name })), paraId: m.id, voltar: location.hash || '#/' };
  if (location.hash === '#/biblioteca') rotear(); else location.hash = '#/biblioteca';
}
function pedirAudio(m, titulo, chegou = true) {
  const j = janela(`<h3>${chegou ? '✓ ' : ''}${esc(titulo)}</h3>
    <p class="j-txt">${chegou ? 'Toque pelo YouTube, sem baixar nada, ou escolha o áudio' : 'Escolha o áudio'} para guardar no aparelho: um MP3 (a IA separa voz, bateria, baixo e harmonia), as pistas do VS ou o ZIP.</p>
    <div class="j-bts j-bts-col">
      ${chegou ? `<button class="bt bt-pri" data-yt>${ico('tocar')} Tocar pelo YouTube</button>` : ''}
      <label class="bt${chegou ? '' : ' bt-pri'} bt-arq">Escolher o áudio<input type="file" multiple accept="${ACEITA}" data-pedir></label>
      <button class="bt" data-fechar>${chegou ? 'Depois' : 'Cancelar'}</button>
    </div>
    ${chegou ? `<p class="ajuda">${m.letra || m.lrc ? 'A letra já está' : 'A música já está'} no app. Se deixar para depois, ela fica marcada na Biblioteca.</p>` : ''}`);
  const yt = j.el.querySelector('[data-yt]'); if (yt) yt.onclick = () => { j.fechar(); janelaVideo(m); };
  j.el.querySelector('[data-pedir]').onchange = e => { const f = e.target.files; j.fechar(); levarParaBiblioteca(m, f); };
}

/* ---------------- Biblioteca de áudios ---------------- */
// fila da IA: a música já toca inteira enquanto espera; quando a IA termina, viram 4 pistas
const FILA = { rodando: false, parar: false, atual: null, titulo: '', info: '', pct: 0, tarefa: null, aoMudar: null };
const naFila = m => m.fila && m.fila.estado !== 'erro';
const mb = b => (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB';
const ACEITA = 'audio/*,video/mp4,video/quicktime,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac,.webm,.mp4,.m4v,.mov,.mid,.midi,.kar,.zip';
const EXT_VIDEO = /\.(mp4|m4v|mov|3gp|mkv)$/i;

function htmlFilaAtual() {
  if (!FILA.rodando) return '';
  return `<div class="fila-atual"><div><b>A IA está separando “${esc(FILA.titulo)}”</b><small>${esc(FILA.info)}</small></div>
    <div class="progresso"><i style="width:${(FILA.pct * 100).toFixed(1)}%"></i></div>
    <button class="bt bt-peq" data-acao="parar-fila">Parar</button></div>`;
}
function avisarFila(listas) {
  const el = $('#filaao'); if (el) el.innerHTML = htmlFilaAtual();
  const ab = $('#abas a[data-aba="biblioteca"]'); if (ab) ab.classList.toggle('trabalhando', FILA.rodando);
  if (listas && FILA.aoMudar) FILA.aoMudar();
}
window.addEventListener('beforeunload', e => { if (FILA.rodando) { e.preventDefault(); e.returnValue = ''; } });

/** o áudio de uma música mudou: o player relê na próxima vez que abrir */
function trocouAudio(m) {
  if (!P.musica || P.musica.id !== m.id) return;
  if (motor.estado.tocando || motor.estado.contagem) return; // continua tocando o que já estava; relê ao abrir de novo
  P.musica = null;
  if (location.hash === '#/m/' + encodeURIComponent(m.id)) rotear();
}

async function podeRodarIA() {
  const { modeloNoAparelho } = await import('./separar.js');
  if (await modeloNoAparelho()) return true;
  return confirmar('A IA que separa voz, bateria, baixo e harmonia precisa ser baixada uma vez (166 MB). Melhor no Wi-Fi. Baixar agora e começar?', 'Baixar e separar');
}

async function rodarFila() {
  if (FILA.rodando) return;
  FILA.rodando = true; FILA.parar = false; avisarFila(true);
  try {
    const { separarArquivo } = await import('./separar.js');
    while (!FILA.parar) {
      const prox = (await musicas.todas()).filter(naFila).sort((a, b) => a.fila.desde - b.fila.desde)[0];
      if (!prox) break;
      Object.assign(FILA, { atual: prox.id, titulo: prox.titulo, info: 'Preparando…', pct: 0 });
      avisarFila(true);
      try {
        const blob = await audios.pegar(prox.fila.audio);
        if (!blob) throw new Error('O áudio desta música não está mais no aparelho.');
        FILA.tarefa = separarArquivo(blob, {
          status: t => { FILA.info = t; avisarFila(); },
          download: (a, t) => { FILA.pct = a / t; FILA.info = `Baixando a IA: ${mb(a)} de ${mb(t)}`; avisarFila(); },
          progresso: (a, t, resta) => { FILA.pct = a / t; FILA.info = `Trecho ${a} de ${t} · faltam ~${formatarTempo(resta)}`; avisarFila(); },
        });
        const pistas = await FILA.tarefa.promessa;
        const m = await musicas.pegar(prox.id);
        // a música foi apagada ou ganhou outro áudio enquanto a IA trabalhava
        if (!m || !m.fila || m.fila.audio !== prox.fila.audio) { for (const p of pistas) await audios.apagar(p.audio); continue; }
        const antigo = m.fila.audio;
        m.pistas = pistas; delete m.fila;
        m.ajustes = Object.assign({}, m.ajustes, { vol: {}, mudo: {}, solo: {} });
        await musicas.salvar(m);
        await audios.apagar(antigo);
        trocouAudio(m);
        aviso(`“${m.titulo}” separada: voz, bateria, baixo e harmonia.`, 3500);
      } catch (e) {
        if (FILA.parar) break;
        const m = await musicas.pegar(prox.id);
        if (m && m.fila) { m.fila.estado = 'erro'; m.fila.erro = e.message; await musicas.salvar(m); }
      } finally { FILA.tarefa = null; }
    }
  } finally {
    Object.assign(FILA, { rodando: false, atual: null, tarefa: null });
    avisarFila(true);
  }
}
function pararFila() { FILA.parar = true; if (FILA.tarefa) FILA.tarefa.cancelar(); }

/** abre arquivos, pastas e ZIPs e devolve só os áudios [{nome, caminho, blob}] */
async function lerEntradas(itens) {
  const arqs = [], serve = n => (EXT_AUDIO.test(n) || EXT_VIDEO.test(n) || EXT_MIDI.test(n)) && !/^\._/.test(n);
  arqs.fora = []; // extensões que o app não abre
  for (const { file, caminho } of itens) {
    if (/\.zip$/i.test(file.name)) {
      if (/\.palco\.zip$/i.test(file.name)) { const n = await importar(file); aviso(`${n} música(s) importada(s) do pacote.`); continue; }
      const dados = window.fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
        filter: f => serve(f.name.split('/').pop()) && !/(^|\/)__MACOSX\//.test(f.name),
      });
      const base = file.name.replace(/\.zip$/i, '');
      for (const [p, u8] of Object.entries(dados)) arqs.push({ nome: p.split('/').pop(), caminho: base + '/' + p, blob: new Blob([u8]) });
    } else if (serve(file.name) || (file.type || '').startsWith('audio/')) {
      arqs.push({ nome: file.name, caminho: caminho || file.webkitRelativePath || file.name, blob: file });
    } else if (/\.(wma|avi|wmv|flv|mpe?g|vob|cda|cdg|rar|7z|amr|ape|m4p)$/i.test(file.name)) arqs.fora.push(file.name.split('.').pop().toLowerCase());
  }
  return arqs;
}
/** vídeo: guarda só o som (o arquivo original continua na pasta da pessoa) */
async function soSom(a) {
  if (!EXT_VIDEO.test(a.nome)) return a.blob;
  const [{ decodificar44 }, { codificar }] = await Promise.all([import('./separar.js'), import('./codificar.js')]);
  let som;
  try { som = await decodificar44(a.blob); } catch { throw new Error('não deu para tirar o som do vídeo'); }
  return codificar(som.L, som.R, 44100);
}
/** arrastar e soltar: arquivos e pastas inteiras */
function lerSoltura(dt) {
  const entradas = [...(dt.items || [])].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (!entradas.length) return Promise.resolve([...dt.files].map(file => ({ file, caminho: file.name })));
  const out = [];
  const andar = async (ent, caminho) => {
    if (ent.isFile) out.push({ file: await new Promise((ok, erro) => ent.file(ok, erro)), caminho: caminho + ent.name });
    else if (ent.isDirectory) {
      const leitor = ent.createReader();
      for (;;) {
        const lote = await new Promise((ok, erro) => leitor.readEntries(ok, erro));
        if (!lote.length) break;
        for (const x of lote) await andar(x, caminho + ent.name + '/');
      }
    }
  };
  return (async () => { for (const e of entradas) await andar(e, ''); return out; })();
}

/** guarda os arquivos de um grupo numa música (nova ou já existente) e devolve a música */
async function guardarGrupo(g, k = 0) {
  // abre o arquivo antes de criar a música: um arquivo com defeito não deixa música vazia nem apaga o áudio que já existia
  let info = null, blobs = null;
  if (g.modo === 'midi') info = await lerMidi(g.arquivos[0].blob);
  else { blobs = []; for (const a of g.arquivos) blobs.push(await soSom(a)); }
  let m = g.alvo === 'nova' ? await musicaDoNome(g.nome, g.dica) : await musicas.pegar(g.alvo);
  if (!m) return null;
  const nomes = g.alvo === 'nova' ? new Set((await musicas.todas()).filter(x => x.id !== m.id).map(x => x.titulo)) : new Set();
  if (m.pistas.length) nomes.add(m.titulo);
  if (g.alvo === 'nova' && nomes.has(m.titulo)) { // a mesma música em outro formato vira outra música, sem trocar o áudio da primeira
    const base = m.titulo + (g.modo === 'midi' ? ' (MIDI)' : EXT_VIDEO.test(g.arquivos[0].nome) ? ' (vídeo)' : ' (2)');
    let titulo = base; for (let n = 2; nomes.has(titulo); n++) titulo = `${base} ${n}`;
    if (!m.pistas.length) m.titulo = titulo;
    else m = { id: uid('m-'), criado: Date.now(), titulo, artista: m.artista, estilo: m.estilo, tom: '', bpm: 0, youtube: m.youtube, capa: m.capa, lrc: m.origem === 'midi' || ehMidi(m) ? '' : m.lrc, letra: m.letra, cifra: '', pistas: [], ajustes: {} };
  }
  const antigos = (m.pistas || []).map(p => p.audio);
  delete m.fila; delete m.credito; delete m.volBase; delete m.origem; delete m.nuvem;
  m.ajustes = Object.assign({}, m.ajustes, { vol: {}, mudo: {}, solo: {} });
  m.pistas = [];
  if (g.modo === 'midi') await porMidi(m, g.arquivos[0].blob, info, g.alvo === 'nova');
  else if (g.arquivos.length > 1) {
    for (const [i, a] of g.arquivos.entries()) m.pistas.push({ id: uid('p'), nome: a.nomePista || 'Pista', tipo: a.tipo, audio: await audios.salvar(blobs[i]) });
  } else {
    const audio = await audios.salvar(blobs[0]);
    m.pistas = [{ id: uid('p'), nome: 'Música completa', tipo: 'mix', audio }];
    if (g.modo === 'ia') { m.fila = { audio, estado: 'esperando', desde: Date.now() + k }; }
  }
  await musicas.salvar(m);
  for (const x of antigos) await audios.apagar(x);
  trocouAudio(m);
  return m;
}

/** baixa uma música da nuvem e guarda no app; se ela já veio antes, devolve a que está no aparelho */
async function trazerDaNuvem(g, opcoes) {
  const todas = await musicas.todas();
  const ja = todas.find(m => m.nuvem === g.chave && m.pistas.length); if (ja) return ja;
  let arquivos = await baixarGrupo(g, opcoes), modo = g.modo;
  if (modo === 'zip') {
    let arqs;
    try { arqs = await lerEntradas([{ file: new File([arquivos[0].blob], arquivos[0].nome), caminho: arquivos[0].nome }]); } catch { throw new Error('não deu para abrir o ZIP'); }
    const sons = arqs.filter(a => !EXT_MIDI.test(a.nome)), gs = agruparArquivos(sons);
    if (!sons.length) throw new Error('o ZIP não tem áudios que o app abre');
    arquivos = gs.flatMap(x => x.arquivos).sort((a, b) => ordemPista(a.tipo) - ordemPista(b.tipo));
    if (gs.length > 1 && (new Set(sons.map(a => a.caminho.split('/').slice(0, -1).join('/'))).size > 1 || arquivos.every(a => a.tipo === 'outro'))) throw new Error('o ZIP tem várias músicas; no Drive, deixe um ZIP por música');
    modo = arquivos.length > 1 ? 'vs' : 'unico';
  }
  const gr = { nome: g.nome, arquivos, modo, dica: g.artista ? { titulo: g.titulo, artista: g.artista } : null };
  ligarGrupos([gr], todas.filter(semSom)); // uma música esperando áudio recebe este
  const m = await guardarGrupo(gr);
  const partes = await separarNome(g.nome); // a letra não foi achada: vale o nome do arquivo
  if (partes && m.titulo === g.nome && !m.artista) { m.artista = partes.artista; m.titulo = partes.titulo; }
  m.nuvem = g.chave; if (g.estilo && !m.estilo) m.estilo = g.estilo;
  await musicas.salvar(m);
  fecharLeitor(); pedirPersistencia();
  return m;
}
/** o mesmo, com o andamento na tela; devolve null se a pessoa cancelar ou der erro */
async function baixarComJanela(g) {
  const ja = (await musicas.todas()).find(m => m.nuvem === g.chave && m.pistas.length); if (ja) return ja;
  const corte = new AbortController();
  const j = janela(`<h3>${esc(g.nome)}</h3><p class="j-txt" id="nvst">Abrindo a sua nuvem…</p><div class="progresso"><i id="nvbarra" style="width:0%"></i></div>
    <div class="j-bts"><button class="bt" data-cancelar>Cancelar</button></div>`, { fechavel: false });
  let cancelou = false;
  j.el.querySelector('[data-cancelar]').onclick = () => { cancelou = true; corte.abort(); j.fechar(); };
  try {
    await garantirAcesso(); if (cancelou) return null;
    const m = await trazerDaNuvem(g, { sinal: corte.signal, progresso: (a, t) => { const s = j.el.querySelector('#nvst'); s.textContent = a >= t ? 'Guardando no aparelho…' : `Baixando: ${mb(a)} de ${mb(t)}`; j.el.querySelector('#nvbarra').style.width = (a / t * 100).toFixed(1) + '%'; } });
    if (cancelou) return null;
    j.fechar(); return m;
  } catch (e) {
    if (cancelou || e.name === 'AbortError') return null;
    j.fechar(); aviso(e.name === 'QuotaExceededError' ? 'O aparelho ficou sem espaço.' : 'Não deu para baixar: ' + e.message, 5000);
    return null;
  }
}
/** toca uma música da nuvem: baixa se precisar e abre no player */
async function abrirDaNuvem(g, incluir) {
  motor.acordar(); // no iPhone o som só é liberado dentro do toque
  const m = await baixarComJanela(g); if (!m) return;
  if (incluir) { const i = await incluir(m), rep = await repertorioAlvo(false); if (rep) P.rep = { id: rep.id, musicas: rep.musicas.slice(), i, volta: '#/' }; }
  else P.rep = null;
  P.daNuvem = location.hash.startsWith('#/nuvem') ? { id: m.id, volta: location.hash } : null; // o Voltar do player leva à mesma pasta
  P.tocarAoAbrir = m.id;
  location.hash = '#/m/' + encodeURIComponent(m.id);
}

/** cria a música a partir do nome do arquivo, com título, cantor e letra da LRCLIB quando achar */
async function musicaDoNome(nome, dica) {
  const nova = async (titulo, artista) => {
    const m = { id: uid('m-'), criado: Date.now(), titulo, artista, estilo: '', tom: '', bpm: 0, youtube: '', capa: '', lrc: '', letra: '', cifra: '', pistas: [], ajustes: {} };
    await musicas.salvar(m);
    return m;
  };
  if (dica) { // a nuvem já sabe quem é o cantor
    try { const x = await acharLetra(dica); if (x && !x.trocado) return trazerDaInternet({ titulo: x.titulo, artista: dica.artista, lrc: x.lrc, texto: x.texto }); } catch { }
    return nova(dica.titulo, dica.artista);
  }
  try {
    const pal = new Set(palavras(nome));
    const l = await buscarLetras(nome.replace(/\s[-–—]\s/g, ' '));
    const cabe = y => { const t = palavras(y.titulo); return t.length && t.every(w => pal.has(w)); };
    const x = l.find(y => cabe(y) && palavras(y.artista).some(w => pal.has(w))) || l.find(y => cabe(y) && y.lrc);
    if (x) return trazerDaInternet({ titulo: x.titulo, artista: x.artista, lrc: x.lrc, texto: x.texto });
  } catch { }
  return nova(nome, '');
}

function descreverAudio(m) {
  if (tocaYouTube(m)) return 'toca pelo YouTube';
  if (!m.pistas.length) return '<span class="sem">sem áudio</span>';
  if (ehMidi(m)) return 'MIDI · prepara ao abrir';
  if (m.origem === 'midi') return `MIDI · ${m.pistas.length} instrumentos`;
  if (m.fila) return m.fila.estado === 'erro' ? '<span class="sem">a IA não separou</span> · toca inteira' : FILA.atual === m.id ? 'separando agora…' : 'na fila da IA · já toca inteira';
  if (m.pistas.length === 1 && m.pistas[0].tipo === 'mix') return 'música inteira';
  if (m.pistas.every(p => /^p(voz|bateria|baixo|outros)$/.test(p.id))) return 'separada pela IA';
  return `VS · ${m.pistas.length} pistas`;
}

/** prepara vários MIDIs de uma vez, para a música abrir na hora no ensaio ou no palco */
async function prepararVarios(ids) {
  const j = janela(`<h3>Preparando os MIDIs</h3><p class="j-txt" id="pmtit"></p><p class="ajuda" id="pmst"></p><div class="progresso"><i id="pmbarra" style="width:0%"></i></div>
    <div class="j-bts"><button class="bt" data-parar-midi>Parar depois desta</button></div>`, { fechavel: false });
  let parar = false, prontas = 0; const erros = [];
  j.el.querySelector('[data-parar-midi]').onclick = e => { parar = true; e.target.disabled = true; e.target.textContent = 'Parando…'; };
  for (const [i, id] of ids.entries()) {
    if (parar) break;
    const m = await musicas.pegar(id); if (!ehMidi(m)) continue;
    j.el.querySelector('#pmtit').textContent = `${i + 1} de ${ids.length}: ${m.titulo}`;
    try {
      await prepararMidi(id, (t, f) => { j.el.querySelector('#pmst').textContent = t; j.el.querySelector('#pmbarra').style.width = ((i + f) / ids.length * 100) + '%'; });
      prontas++;
    } catch (e) { erros.push(`“${m.titulo}”: ${e.message}`); if (/baixar os sons/.test(e.message) || e.name === 'QuotaExceededError') break; }
  }
  j.fechar();
  aviso(erros.length ? erros.slice(0, 2).join(' · ') : `${prontas} ${prontas === 1 ? 'MIDI pronto' : 'MIDIs prontos'} para tocar.`, erros.length ? 6000 : 3000);
}

async function telaBiblioteca() {
  let grupos = null;    // arquivos escolhidos, esperando a conferência
  let fora = '';        // aviso sobre arquivos que o app não abre
  let completar = null; // monta a lista completa de músicas de um campo da conferência
  const soltoDe = g => g.modo !== 'midi' && g.arquivos.length === 1;
  let voltarPara = null; // tela de onde a pessoa veio, para voltar depois de guardar
  const voltarOuDesenhar = () => { if (voltarPara) { const v = voltarPara; voltarPara = null; location.hash = v; return true; } return false; };
  const linha = (m, extra = '') => `<li class="item-linha"><a href="#/m/${encodeURIComponent(m.id)}" class="item">
      ${capaHtml(m)}
      <span class="item-txt"><b>${esc(m.titulo)}</b><small>${esc(m.artista || '')}${m.artista ? ' · ' : ''}${descreverAudio(m)}</small></span></a>${extra}</li>`;

  const desenharListas = async () => {
    const box = $('#bib-listas'); if (!box) return;
    const todas = (await musicas.todas()).sort((a, b) => a.titulo.localeCompare(b.titulo));
    const sem = todas.filter(semSom);
    const doYt = todas.filter(tocaYouTube);
    const porAudio = m => linha(m, `<label class="bt-incluir bt-arq" title="Escolher o áudio desta música"><input type="file" multiple accept="${ACEITA}" data-bib="para" data-id="${esc(m.id)}">＋</label>`);
    const fila = todas.filter(m => m.fila);
    const midis = todas.filter(ehMidi);
    const com = todas.filter(m => m.pistas.length && !m.fila && !ehMidi(m));
    const esperando = fila.filter(naFila).length;
    const mudas = todas.filter(semLetra);
    box.innerHTML = `
      ${mudas.length || LETRAS.rodando ? `<h2 class="sec-tit">Sem letra <small>${mudas.length}</small></h2>
        <div class="linha-bts"><button class="bt bt-pri" data-acao="letras" ${LETRAS.rodando ? 'disabled' : ''}>${LETRAS.rodando ? `Procurando ${LETRAS.n} de ${LETRAS.de}…` : 'Procurar as letras na internet'}</button></div>` : ''}
      ${fila.length ? `<h2 class="sec-tit">Fila da IA <small>${fila.length}</small></h2>
        <ul class="lista">${fila.map(m => linha(m, m.fila.estado === 'erro'
          ? `<button class="bt bt-peq" data-acao="tentar" data-id="${esc(m.id)}" title="${esc(m.fila.erro || '')}">Tentar de novo</button><button class="bt-ic" data-acao="inteira" data-id="${esc(m.id)}" aria-label="Deixar inteira, sem separar">✕</button>`
          : FILA.atual === m.id ? '' : `<button class="bt-ic" data-acao="inteira" data-id="${esc(m.id)}" aria-label="Tirar da fila e deixar inteira">✕</button>`)).join('')}</ul>
        ${!FILA.rodando && esperando ? `<div class="linha-bts"><button class="bt bt-pri" data-acao="rodar-fila">Separar agora (${esperando})</button></div><p class="ajuda">Enquanto esperam, as músicas já tocam inteiras, com tom, velocidade e letra.</p>` : ''}` : ''}
      <h2 class="sec-tit">Esperando áudio <small>${sem.length}</small></h2>
      <ul class="lista">${sem.map(porAudio).join('')
        || '<li class="vazio-li">Nenhuma música esperando áudio.</li>'}</ul>
      ${doYt.length ? `<h2 class="sec-tit">Tocam pelo YouTube <small>${doYt.length}</small></h2>
        <p class="ajuda">Precisam de internet. Com um arquivo de áudio (＋), a música também toca sem internet, muda de tom e tira instrumentos.</p>
        <ul class="lista">${doYt.map(porAudio).join('')}</ul>` : ''}
      ${midis.length ? `<h2 class="sec-tit">MIDIs para preparar <small>${midis.length}</small></h2>
        <p class="ajuda">Cada MIDI é preparado na primeira vez que abre. Prepare antes se for tocar ao vivo; cada música pronta ocupa uns 10 a 20 MB.</p>
        <div class="linha-bts"><button class="bt bt-pri" data-acao="preparar-midis">Preparar todos (${midis.length})</button></div>
        <ul class="lista">${midis.map(m => linha(m)).join('')}</ul>` : ''}
      ${com.length ? `<h2 class="sec-tit">Com áudio <small>${com.length}</small></h2><ul class="lista">${com.map(m => linha(m)).join('')}</ul>` : ''}`;
  };

  const desenharRevisao = async () => {
    const todas = (await musicas.todas()).sort((a, b) => (a.pistas.length ? 1 : 0) - (b.pistas.length ? 1 : 0) || a.titulo.localeCompare(b.titulo));
    const nArq = grupos.reduce((s, g) => s + g.arquivos.length, 0);
    const usados = grupos.filter(g => g.alvo !== 'nao').length;
    const soltos = grupos.filter(soltoDe);
    // com muitas músicas, a lista completa de cada campo só é montada quando a pessoa toca nele
    const curta = grupos.length * todas.length > 3000;
    completar = curta ? (sel, g) => { sel.innerHTML = opcoesTodas(g); } : null;
    const opcoesTodas = g => `<option value="nova"${g.alvo === 'nova' ? ' selected' : ''}>＋ Música nova: ${esc(g.nome)}</option>`
      + todas.map(m => `<option value="${esc(m.id)}"${g.alvo === m.id ? ' selected' : ''}>${esc(m.titulo)}${m.artista ? ' · ' + esc(m.artista) : ''}${m.pistas.length ? ' (troca o áudio)' : ''}</option>`).join('')
      + `<option value="nao"${g.alvo === 'nao' ? ' selected' : ''}>Não usar</option>`;
    const porId = curta ? new Map(todas.map(m => [m.id, m])) : null;
    const opcoes = g => !curta ? opcoesTodas(g) : `<option value="${esc(g.alvo)}" selected>${g.alvo === 'nova' ? '＋ Música nova: ' + esc(g.nome) : g.alvo === 'nao' ? 'Não usar' : esc((porId.get(g.alvo) || {}).titulo || '')}</option>`;
    tela.innerHTML = `
      <header class="topo topo-form"><button class="bt-ic" data-acao="cancelar-rev" aria-label="Voltar">‹</button><h1>Conferir os áudios</h1></header>
      <p class="sub-topo">${nArq} ${nArq === 1 ? 'arquivo' : 'arquivos'} → ${grupos.length} ${grupos.length === 1 ? 'música' : 'músicas'}. Confira em qual música cada um entra.</p>
      ${fora ? `<p class="ajuda">${esc(fora)}</p>` : ''}
      ${soltos.length > 1 ? `<div class="rev-todas"><span>${soltos.length} áudios inteiros:</span>
        <button class="bt bt-peq${soltos.every(g => g.modo === 'unico') ? ' bt-pri' : ''}" data-acao="todas" data-modo="unico">Tocar todos inteiros</button>
        <button class="bt bt-peq${soltos.every(g => g.modo === 'ia') ? ' bt-pri' : ''}" data-acao="todas" data-modo="ia">Separar todos com IA</button></div>` : ''}
      <ul class="revisao">${grupos.map((g, i) => `
        <li class="rev${g.alvo === 'nao' ? ' off' : ''}" data-g="${i}">
          <div class="rev-arq"><b>${esc(g.nome)}</b>${g.auto && g.alvo !== 'nova' && g.alvo !== 'nao' ? ' <em class="ok">✓ reconhecida</em>' : ''}
            <small>${g.arquivos.length > 1 ? g.arquivos.map(a => `${ICONES[a.tipo] || '🎵'} ${esc(a.nomePista)}`).join(' · ') : `${esc(g.arquivos[0].nome)} · ${mb(g.arquivos[0].blob.size)}`}</small></div>
          <label class="rev-campo"><span>Entra em</span><select class="campo" data-alvo>${opcoes(g)}</select></label>
          ${g.modo === 'midi' ? '<p class="rev-modo">🎹 MIDI: um controle por instrumento, sem precisar da IA</p>' : g.arquivos.length > 1 ? `<p class="rev-modo">🎚 ${g.arquivos.length} pistas separadas (VS)</p>`
            : `<div class="rev-modos" role="radiogroup"><label><input type="radio" name="modo${i}" value="ia"${g.modo === 'ia' ? ' checked' : ''}><span>Separar com IA</span></label><label><input type="radio" name="modo${i}" value="unico"${g.modo === 'unico' ? ' checked' : ''}><span>Tocar inteira (playback)</span></label></div>`}
        </li>`).join('')}</ul>
      <div class="form-fim"><button class="bt bt-pri bt-grande" data-acao="guardar" ${usados ? '' : 'disabled'}>Guardar ${usados} ${usados === 1 ? 'música' : 'músicas'}</button></div>`;
  };

  const desenhar = async () => {
    if (grupos) return desenharRevisao();
    const pasta = 'webkitdirectory' in document.createElement('input') && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    tela.innerHTML = `
      <header class="topo"><h1>Biblioteca</h1></header>
      <p class="sub-topo">Ponha aqui os áudios das músicas que você trouxe pelos links. O app reconhece cada arquivo pelo nome e coloca na música certa.</p>
      <div class="bib-escolher">
        <label class="soltar"><input type="file" multiple accept="${ACEITA}" data-bib="arquivos"><span>＋ Escolher áudios ou ZIP</span></label>
        ${pasta ? `<label class="soltar soltar-2"><input type="file" webkitdirectory multiple data-bib="pasta"><span>Escolher uma pasta</span></label>` : ''}
      </div>
      <p class="ajuda">Vale VS (uma pasta ou ZIP por música, com Bateria.wav, Baixo.wav…, ou arquivos “Música - Bateria.wav”), um MP3 para a IA separar, playbacks em MP3 ou MP4 (do vídeo fica só o som) e MIDI ou .kar.${pasta ? ' Também dá para arrastar e soltar aqui.' : ''}</p>
      <div id="filaao">${htmlFilaAtual()}</div>
      <div class="convites">${conviteNuvem()}${conviteVS()}</div>
      <div id="bib-listas"></div>
      <p class="ajuda" id="bib-espaco"></p>`;
    await desenharListas();
    espaco().then(e => { const el = $('#bib-espaco'); if (el && e && e.quota) el.textContent = `Espaço usado no aparelho: ${mb(e.usage)} de ${mb(e.quota)}.`; });
  };

  const receber = async (itens, paraId) => {
    if (!itens.length) return;
    aviso('Lendo os arquivos…', 8000);
    let arqs;
    try { arqs = await lerEntradas(itens); } catch (e) { aviso('Não deu para abrir: ' + e.message, 4500); if (!voltarOuDesenhar()) desenhar(); return; }
    const exts = [...new Set(arqs.fora)].map(x => '.' + x).join(', ');
    fora = arqs.fora.length ? `${arqs.fora.length} ${arqs.fora.length === 1 ? 'arquivo ficou' : 'arquivos ficaram'} de fora porque o app não abre ${exts}. Converta para MP3 ou MP4.` : '';
    if (!arqs.length) { aviso(fora || 'Nenhum arquivo de áudio encontrado.', fora ? 5000 : 2500); if (!voltarOuDesenhar()) desenhar(); return; }
    const todas = await musicas.todas();
    let gs;
    const mids = arqs.filter(a => EXT_MIDI.test(a.nome));
    const sons = arqs.filter(a => !EXT_MIDI.test(a.nome));
    const grupoMidi = a => ({ nome: agruparArquivos([Object.assign({}, a, { caminho: a.nome })])[0].nome, arquivos: [{ nome: a.nome, blob: a.blob, tipo: 'midi', nomePista: 'MIDI' }], modo: 'midi' });
    if (paraId && !sons.length) {
      gs = [Object.assign(grupoMidi(mids[0]), { alvo: paraId, nome: (todas.find(x => x.id === paraId) || {}).titulo || '' })];
    } else if (paraId) {
      const m = todas.find(x => x.id === paraId);
      gs = agruparArquivos(sons.map(a => Object.assign({}, a, { caminho: 'm/' + a.nome })));
      if (gs.length > 1) gs = [{ nome: m.titulo, arquivos: gs.flatMap(g => g.arquivos).sort((a, b) => ordemPista(a.tipo) - ordemPista(b.tipo)), modo: 'vs' }];
      gs[0].alvo = paraId; gs[0].nome = m.titulo;
    } else {
      gs = agruparArquivos(sons);
      // playback não precisa da IA: vale o nome da pasta, o vídeo e o lote grande (separar dezenas levaria horas)
      const dePlayback = new Set(sons.filter(a => EXT_VIDEO.test(a.nome) || /playback|karaok|instrumental/i.test(a.caminho || '')).map(a => a.blob));
      const unicos = gs.filter(g => g.arquivos.length === 1);
      for (const g of unicos) if (unicos.length > 5 || dePlayback.has(g.arquivos[0].blob)) g.modo = 'unico';
      // um MIDI não troca o áudio gravado de uma música que já toca (nem o contrário): cada um procura as suas
      const deMidi = m => ehMidi(m) || m.origem === 'midi';
      gs = [...ligarGrupos(gs, todas.filter(m => !m.pistas.length || !deMidi(m))), ...ligarGrupos(mids.map(grupoMidi), todas.filter(m => !m.pistas.length || deMidi(m)))];
      const pegos = new Set();
      for (const g of gs) { if (pegos.has(g.alvo)) g.alvo = 'nova'; if (g.alvo !== 'nova') pegos.add(g.alvo); }
      for (const g of gs) g.auto = g.alvo !== 'nova';
    }
    $('#aviso').classList.remove('on');
    grupos = gs;
    desenhar();
  };

  const guardar = async () => {
    const usar = grupos.filter(g => g.alvo !== 'nao');
    const j = janela(`<h3>Guardando os áudios</h3><p class="j-txt" id="gstatus">Preparando…</p><div class="progresso"><i id="gbarra" style="width:0%"></i></div>
      ${usar.length > 3 ? '<div class="j-bts"><button class="bt" data-parar-guardar>Parar aqui</button></div>' : ''}`, { fechavel: false });
    let nIA = 0, prontas = 0, parar = false;
    const feitos = new Set(), erros = [];
    const bp = j.el.querySelector('[data-parar-guardar]'); if (bp) bp.onclick = () => { parar = true; bp.disabled = true; };
    try {
      for (const [k, g] of usar.entries()) {
        if (parar) break;
        $('#gstatus').textContent = `${k + 1} de ${usar.length}: ${g.nome}`;
        $('#gbarra').style.width = (k / usar.length * 100) + '%';
        let m;
        try { m = await guardarGrupo(g, k); }
        catch (e) { if (e.name === 'QuotaExceededError') throw e; erros.push(`${g.arquivos[0].nome}: ${e.message}`); feitos.add(g); continue; }
        feitos.add(g); if (!m) continue;
        prontas++; if (m.fila) nIA++;
      }
    } catch (e) { erros.push(e.name === 'QuotaExceededError' ? 'O aparelho ficou sem espaço' : 'Erro ao guardar: ' + e.message); }
    finally { j.fechar(); fecharLeitor(); }
    pedirPersistencia();
    // parou no meio: o que falta continua na conferência
    const resto = usar.filter(g => !feitos.has(g));
    grupos = resto.length ? resto : null;
    if (grupos || !voltarOuDesenhar()) await desenhar();
    if (erros.length) janela(`<h3>${prontas} ${prontas === 1 ? 'música guardada' : 'músicas guardadas'}</h3><p class="j-txt">${erros.length === 1 ? 'Um arquivo ficou' : erros.length + ' arquivos ficaram'} de fora:</p><ul class="rev-erros">${erros.map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="j-bts"><button class="bt bt-pri" data-fechar>Entendi</button></div>`);
    else aviso(`${prontas} ${prontas === 1 ? 'música guardada' : 'músicas guardadas'}${nIA ? `; ${nIA} na fila da IA` : ''}${resto.length ? `. Faltam ${resto.length}` : ''}.`, 3500);
    if (nIA && !FILA.rodando && await podeRodarIA()) rodarFila();
  };

  tela.onchange = e => {
    const t = e.target;
    if (t.dataset.bib) { receber([...t.files].map(file => ({ file, caminho: file.webkitRelativePath || file.name })), t.dataset.id); t.value = ''; return; }
    const li = t.closest('[data-g]'); if (!li || !grupos) return;
    const g = grupos[+li.dataset.g];
    if (t.matches('[data-alvo]')) { g.alvo = t.value; g.auto = false; desenharRevisao(); }
    else if (t.type === 'radio') g.modo = t.value;
  };
  tela.onclick = async e => {
    const b = e.target.closest('[data-acao]'); if (!b) return;
    const a = b.dataset.acao;
    if (a === 'cancelar-rev') { grupos = null; if (!voltarOuDesenhar()) desenhar(); }
    else if (a === 'guardar') guardar();
    else if (a === 'rodar-fila') { if (await podeRodarIA()) rodarFila(); }
    else if (a === 'parar-fila') pararFila();
    else if (a === 'letras') { if (!navigator.onLine) aviso('Sem internet agora.'); else completarLetras(fim => { const x = $('[data-acao=letras]'); if (fim) desenharListas(); else if (x) { x.disabled = true; x.textContent = `Procurando ${LETRAS.n} de ${LETRAS.de}…`; } }); }
    else if (a === 'preparar-midis') { await prepararVarios((await musicas.todas()).filter(ehMidi).map(m => m.id)); desenharListas(); }
    else if (a === 'todas') { for (const g of grupos) if (soltoDe(g)) g.modo = b.dataset.modo; desenharRevisao(); }
    else if (a === 'tentar' || a === 'inteira') {
      const m = await musicas.pegar(b.dataset.id); if (!m || !m.fila) return;
      if (a === 'tentar') { m.fila.estado = 'esperando'; delete m.fila.erro; await musicas.salvar(m); if (await podeRodarIA()) rodarFila(); }
      else { delete m.fila; await musicas.salvar(m); }
      desenharListas();
    }
  };
  const abrirCampo = e => { const s = e.target.closest && e.target.closest('[data-alvo]'); if (!s || !completar || !grupos || s.dataset.cheio) return; s.dataset.cheio = 1; completar(s, grupos[+s.closest('[data-g]').dataset.g]); };
  tela.onpointerdown = abrirCampo; tela.addEventListener('focusin', abrirCampo);
  tela.ondragover = e => { if (grupos || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); tela.classList.add('soltando'); };
  tela.ondragleave = e => { if (!tela.contains(e.relatedTarget)) tela.classList.remove('soltando'); };
  tela.ondrop = async e => { if (grupos) return; e.preventDefault(); tela.classList.remove('soltando'); receber(await lerSoltura(e.dataTransfer)); };
  FILA.aoMudar = () => { if (!grupos) desenharListas(); };
  saindo = () => { FILA.aoMudar = null; tela.onpointerdown = null; tela.removeEventListener('focusin', abrirCampo); tela.ondragover = tela.ondragleave = tela.ondrop = null; tela.classList.remove('soltando'); };
  // veio de outra tela com os arquivos de uma música (pedido logo depois do link, ou o botão do player)
  const veio = paraBiblioteca; paraBiblioteca = null;
  if (veio) { voltarPara = veio.voltar; tela.innerHTML = '<p class="ajuda web-st">Lendo os arquivos…</p>'; return receber(veio.itens, veio.paraId); }
  await desenhar();
}

/* ---------------- Repertórios ---------------- */
async function telaRepertorios() {
  const lista = await repertorios.todos();
  tela.innerHTML = `
    <header class="topo"><h1>Repertórios</h1><button class="bt bt-pri bt-peq" data-acao="novo">＋ Novo</button></header>
    <p class="sub-topo">Monte a sequência do show ou do culto e toque no modo palco: tela sempre acesa, letra grande e contagem antes de entrar.</p>
    ${conviteVS()}
    <ul class="lista">${lista.map(r => `<li><a class="item" href="#/r/${encodeURIComponent(r.id)}"><span class="capa capa-lista">${ico('lista')}</span><span class="item-txt"><b>${esc(r.nome)}</b><small>${r.musicas.length} ${r.musicas.length === 1 ? 'música' : 'músicas'}${r.quando ? ' · ' + esc(quandoTxt(r.quando, true)) : ''}</small></span></a></li>`).join('') || '<li class="vazio-li">Nenhum repertório ainda.</li>'}</ul>`;
  tela.onclick = async e => {
    if (!e.target.closest('[data-acao="novo"]')) return;
    const nome = await perguntar('Nome do repertório', 'Show de sábado', 'Criar');
    if (!nome) return;
    const r = { id: uid('r-'), nome, musicas: [] };
    await repertorios.salvar(r);
    location.hash = '#/r/' + encodeURIComponent(r.id);
  };
}

async function telaRepertorio(id) {
  const r = await repertorios.pegar(id);
  if (!r) { location.hash = '#/repertorios'; return; }
  const todas = await musicas.todas();
  const por = Object.fromEntries(todas.map(m => [m.id, m]));
  r.musicas = r.musicas.filter(x => por[x]);
  const pedirQuando = () => {
    const j = janela(`<h3>Data e hora</h3><p class="j-txt">O repertório mais próximo aparece na tela inicial.</p>
      <input class="campo" type="datetime-local" id="qdo" value="${esc(r.quando || '')}" aria-label="Data e hora">
      <div class="j-bts">${r.quando ? '<button class="bt" data-sem>Sem data</button>' : '<button class="bt" data-fechar>Cancelar</button>'}<button class="bt bt-pri" data-ok>Salvar</button></div>`);
    j.el.onclick = async ev => {
      if (!ev.target.closest('[data-sem],[data-ok]')) return;
      r.quando = ev.target.closest('[data-ok]') ? $('#qdo').value : '';
      j.fechar(); await repertorios.salvar(r); desenhar();
    };
  };
  const desenhar = () => {
    const seg = r.musicas.reduce((s, x) => s + duracaoDe(por[x]), 0);
    tela.innerHTML = `
      <header class="topo topo-form"><a class="bt-ic" href="#/repertorios" aria-label="Voltar">‹</a><h1>${esc(r.nome)}</h1><button class="bt-ic" data-acao="menu" aria-label="Mais">⋯</button></header>
      <p class="sub-topo rep-info"><button class="link" data-acao="quando">${r.quando ? esc(quandoTxt(r.quando)) : 'Pôr data e hora'}</button>${seg ? ` · ${duracaoTxt(seg)} de música` : ''}</p>
      <div class="rep-acoes">
        <a class="bt bt-pri ${r.musicas.length ? '' : 'off'}" href="#/palco/${encodeURIComponent(r.id)}">▲ Modo palco</a>
        <button class="bt" data-acao="add">＋ Músicas</button>
      </div>
      ${(n => n ? `<a class="faixa-aviso" href="#/biblioteca"><b>${n} ${n === 1 ? 'música sem áudio' : 'músicas sem áudio'}</b><span>Pôr os áudios na Biblioteca ›</span></a>` : '')(r.musicas.filter(x => semSom(por[x])).length)}
      ${(n => n ? `<button class="faixa-aviso faixa-midi" data-acao="preparar-midis"><b>${n} ${n === 1 ? 'MIDI abre' : 'MIDIs abrem'} devagar na primeira vez</b><span>Preparar agora ›</span></button>` : '')(r.musicas.filter(x => ehMidi(por[x])).length)}
      <ol class="lista lista-rep">${r.musicas.map((mid, i) => {
        const m = por[mid];
        const t = m.tom && semisDe(m) ? transporTom(m.tom, semisDe(m)) : m.tom;
        return `<li class="item" data-i="${i}"><span class="num">${i + 1}</span><a class="item-txt" href="#/m/${encodeURIComponent(m.id)}" data-tocar="${i}"><b>${esc(m.titulo)}</b><small>${esc(m.artista || '')}${semSom(m) ? ' · <span class="sem">sem áudio</span>' : tocaYouTube(m) ? ' · YouTube' : ''}</small></a>
          ${t ? `<em class="tom">${esc(t)}</em>` : ''}
          <span class="ordem"><button class="bt-ic" data-mover="-1" aria-label="Subir">▲</button><button class="bt-ic" data-mover="1" aria-label="Descer">▼</button><button class="bt-ic" data-tirar aria-label="Tirar">✕</button></span></li>`;
      }).join('') || '<li class="vazio-li">Toque em “＋ Músicas” para montar a sequência.</li>'}</ol>`;
  };
  desenhar();
  tela.onclick = async e => {
    const li = e.target.closest('[data-i]');
    const mv = e.target.closest('[data-mover]');
    if (mv && li) {
      const i = +li.dataset.i, j = i + +mv.dataset.mover;
      if (j < 0 || j >= r.musicas.length) return;
      [r.musicas[i], r.musicas[j]] = [r.musicas[j], r.musicas[i]];
      await repertorios.salvar(r); desenhar(); return;
    }
    if (e.target.closest('[data-tirar]') && li) { r.musicas.splice(+li.dataset.i, 1); await repertorios.salvar(r); desenhar(); return; }
    const tc = e.target.closest('[data-tocar]');
    if (tc) { P.rep = { id: r.id, musicas: r.musicas.slice(), i: +tc.dataset.tocar }; return; }
    const b = e.target.closest('[data-acao]'); if (!b) return;
    if (b.dataset.acao === 'preparar-midis') { await prepararVarios(r.musicas.filter(x => ehMidi(por[x]))); rotear(); return; }
    if (b.dataset.acao === 'add') {
      const j = janela(`<h3>Adicionar músicas</h3><input class="campo" type="search" placeholder="Buscar" id="qa"><ul class="escolher" id="esc"></ul><div class="j-bts"><button class="bt bt-pri" data-fechar>Pronto</button></div>`, { classe: 'alta' });
      const pintar = () => {
        const t = semAcento($('#qa').value);
        $('#esc').innerHTML = todas.filter(m => !t || semAcento(m.titulo + ' ' + m.artista).includes(t)).map(m => `<li><label><input type="checkbox" value="${esc(m.id)}" ${r.musicas.includes(m.id) ? 'checked' : ''}><span><b>${esc(m.titulo)}</b><small>${esc(m.artista || '')}</small></span></label></li>`).join('') || '<li class="vazio-li">Nenhuma música cadastrada.</li>';
      };
      pintar();
      $('#qa').oninput = pintar;
      $('#esc').onchange = async ev => {
        const id2 = ev.target.value;
        if (ev.target.checked) { if (!r.musicas.includes(id2)) r.musicas.push(id2); }
        else r.musicas = r.musicas.filter(x => x !== id2);
        await repertorios.salvar(r);
      };
      const c = $('#camada'); const old = c.onclick;
      c.onclick = ev => { old(ev); if (c.hidden) desenhar(); };
    } else if (b.dataset.acao === 'quando') pedirQuando();
    else if (b.dataset.acao === 'menu') {
      const j = janela(`<h3>${esc(r.nome)}</h3><div class="menu">
        <button class="mi" data-x="renomear">✎ Renomear</button>
        <button class="mi" data-x="quando">◷ Data e hora</button>
        <button class="mi" data-x="exportar">⇪ Exportar repertório com as músicas</button>
        <button class="mi mi-perigo" data-x="apagar">🗑 Apagar repertório</button></div>
        <div class="j-bts"><button class="bt" data-fechar>Fechar</button></div>`);
      j.el.onclick = async ev => {
        const x = ev.target.closest('[data-x]'); if (!x) return;
        j.fechar();
        if (x.dataset.x === 'renomear') { const n = await perguntar('Nome do repertório', r.nome); if (n) { r.nome = n; await repertorios.salvar(r); desenhar(); } }
        else if (x.dataset.x === 'quando') pedirQuando();
        else if (x.dataset.x === 'exportar') exportarMusicas(r.musicas, r.nome, r);
        else if (x.dataset.x === 'apagar' && await confirmar(`Apagar o repertório “${r.nome}”? As músicas continuam no app.`, 'Apagar')) { await repertorios.apagar(r.id); location.hash = '#/repertorios'; }
      };
    }
  };
}

function escolherRepertorio(mid) {
  repertorios.todos().then(lista => {
    const j = janela(`<h3>Pôr num repertório</h3><div class="menu">${lista.map(r => `<button class="mi" data-r="${esc(r.id)}">☰ ${esc(r.nome)} <small>${r.musicas.includes(mid) ? '(já está)' : ''}</small></button>`).join('')}<button class="mi" data-r="">＋ Novo repertório</button></div><div class="j-bts"><button class="bt" data-fechar>Fechar</button></div>`);
    j.el.onclick = async e => {
      const b = e.target.closest('[data-r]'); if (!b) return;
      j.fechar();
      let r;
      if (!b.dataset.r) { const nome = await perguntar('Nome do repertório', '', 'Criar'); if (!nome) return; r = { id: uid('r-'), nome, musicas: [] }; }
      else r = await repertorios.pegar(b.dataset.r);
      if (!r.musicas.includes(mid)) r.musicas.push(mid);
      await repertorios.salvar(r); aviso(`Adicionada a “${r.nome}”.`);
    };
  });
}

async function passoRepertorio(d, tocarDepois) {
  if (!P.rep) return;
  const i = P.rep.i + d;
  if (i < 0 || i >= P.rep.musicas.length) return;
  if (d > 0 && motor.estado.pos > 20) marcarTocada(); // passou adiante depois de tocar: conta como feita
  P.rep.i = i;
  const palco = location.hash.startsWith('#/palco/');
  if (palco) { await carregarNoPalco(tocarDepois); return; }
  P.doInicio = true;
  const h = '#/m/' + encodeURIComponent(P.rep.musicas[i]);
  if (location.hash === h) rotear(); else location.hash = h; // a mesma música de novo, com outra pessoa
  if (tocarDepois) { const espera = setInterval(() => { if (P.musica && P.musica.id === P.rep.musicas[i] && !P.carregando) { clearInterval(espera); tocarPausar(); } }, 200); setTimeout(() => clearInterval(espera), 20000); }
}

/* ---------------- Modo palco ---------------- */
async function telaPalco(id) {
  const r = await repertorios.pegar(id);
  if (!r || !r.musicas.length) { location.hash = '#/repertorios'; return; }
  document.body.dataset.tela = 'palco';
  if (!P.rep || P.rep.id !== r.id) P.rep = { id: r.id, musicas: r.musicas.slice(), i: 0 };
  tela.innerHTML = `<div class="palco">
    <header class="pl-topo">
      <a class="bt-ic" href="#/r/${encodeURIComponent(r.id)}" aria-label="Sair do modo palco">✕</a>
      <div class="pl-tit" id="pltit"></div>
      <button class="bt-ic" data-acao="tela-cheia" aria-label="Tela cheia">⛶</button>
    </header>
    <div class="faixa" id="faixa"></div>
    <div class="yt" id="yt" hidden></div>
    <section class="pl-corpo" id="corpo"></section>
    <footer class="pl-pe">
      <div class="tempo-linha"><span data-pos>0:00</span><input type="range" data-barra min="0" step="0.1" aria-label="Posição"><span data-dur>0:00</span></div>
      <div class="pl-bts">
        <button class="bt-red grande" data-acao="rep" data-d="-1" aria-label="Música anterior">⏮</button>
        <button class="bt-play grande" data-acao="tocar" aria-label="Tocar"></button>
        <button class="bt-red grande" data-acao="rep" data-d="1" aria-label="Próxima música">⏭</button>
      </div>
      <div class="pl-prox" id="plprox"></div>
    </footer></div>`;
  if (P.aba !== 'cifra') P.aba = 'letra';
  const autoTocar = P.tocarAoAbrir; P.tocarAoAbrir = null;
  tela.onclick = async e => {
    const b = e.target.closest('[data-acao]');
    if (b && b.dataset.acao === 'tela-cheia') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => { }); return; }
    if (b && b.dataset.acao === 'aba') { P.aba = P.aba === 'letra' ? 'cifra' : 'letra'; prefs.set('aba', P.aba); desenharCorpo(); pintarPalco(); return; }
    return cliquePlayer(e);
  };
  tela.oninput = inputPlayer;
  const tecla = e => teclasPlayer(e);
  document.addEventListener('keydown', tecla);
  manterTelaAcesa(true);
  saindo = () => { document.removeEventListener('keydown', tecla); largarVideo(); manterTelaAcesa(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
  await carregarNoPalco(!!autoTocar && autoTocar === P.rep.musicas[P.rep.i]);
}

function pintarPalco() {
  const m = P.musica, r = P.rep; if (!m || !r) return;
  const tom = tomAtual();
  $('#pltit').innerHTML = `<small>${r.i + 1} / ${r.musicas.length}</small><b>${esc(m.titulo)}</b>
    <span class="pl-info">${tom ? `<em class="tom">${esc(tom)}</em>` : ''}${P.aj.tempo !== 1 ? `<em>${Math.round(P.aj.tempo * 100)}%</em>` : ''}${semSom(m) ? '<em class="sem">sem áudio</em>' : ''}<button class="chip" data-acao="aba">${P.aba === 'letra' ? 'Ver cifra' : 'Ver letra'}</button></span>`;
  musicas.pegar(r.musicas[r.i + 1] || '').then(n => { $('#plprox').innerHTML = n ? `Próxima: <b>${esc(n.titulo)}</b>` : 'Última música'; }).catch(() => { $('#plprox').textContent = 'Última música'; });
}

async function carregarNoPalco(tocarDepois) {
  const r = P.rep;
  const m = await musicas.pegar(r.musicas[r.i]);
  $('#corpo').innerHTML = '<div class="vazio" id="carregando">Abrindo…</div>';
  try { if (await abrirNoMotor(m) === false || !$('.palco')) return; }
  catch (e) { const c = $('#corpo'); if (c) c.innerHTML = `<div class="vazio"><p>${esc(e.message)}</p></div>`; return; }
  pintarPalco();
  desenharFaixa();
  desenharCorpo();
  atualizarTransporte();
  if (tocarDepois) tocarPausar();
}

/* ---------------- Exportar / importar ---------------- */
async function exportarMusicas(ids, nome, rep) {
  const z = window.fflate; if (!z) { aviso('Compactador indisponível.'); return; }
  aviso('Preparando o arquivo…', 8000);
  const arquivos = {};
  const lista = [];
  for (const id of ids) {
    const m = await musicas.pegar(id); if (!m) continue;
    lista.push(m);
    for (const p of m.pistas) {
      const b = await audios.pegar(p.audio);
      if (b) arquivos['audio/' + p.audio] = [new Uint8Array(await b.arrayBuffer()), { level: 0 }];
    }
  }
  arquivos['palco.json'] = z.strToU8(JSON.stringify({ app: 'palco', versao: 1, musicas: lista, repertorio: rep || null }));
  const dados = z.zipSync(arquivos);
  const blob = new Blob([dados], { type: 'application/zip' });
  const arq = (nome || 'palco').replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.palco.zip';
  const file = new File([blob], arq, { type: 'application/zip' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: nome }); return; } catch { }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = arq; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  aviso(`Arquivo “${arq}” pronto (${(blob.size / 1048576).toFixed(1)} MB).`);
}

async function importar(file) {
  const z = window.fflate;
  const dados = z.unzipSync(new Uint8Array(await file.arrayBuffer()));
  const man = dados['palco.json'] && JSON.parse(z.strFromU8(dados['palco.json']));
  if (!man || man.app !== 'palco') throw new Error('Este arquivo não é um pacote do Palco.');
  let n = 0;
  for (const m of man.musicas) {
    for (const p of m.pistas) {
      const bytes = dados['audio/' + p.audio];
      if (bytes) await audios.salvar(new Blob([bytes]), p.audio);
    }
    await musicas.salvar(m); n++;
  }
  if (man.repertorio) await repertorios.salvar(man.repertorio);
  return n;
}

/* ---------------- Ajustes ---------------- */
async function telaAjustes() {
  const { modeloNoAparelho } = await import('./separar.js');
  const [est, temModelo] = await Promise.all([espaco(), modeloNoAparelho()]);
  const mb = x => (x / 1048576).toFixed(0) + ' MB';
  tela.innerHTML = `
    <header class="topo"><h1>Ajustes</h1></header>
    <div class="cfg">
      <section><h2>Aparência</h2>
        <div class="segmento" role="radiogroup" aria-label="Tema">${[['escuro', '☾ Escuro'], ['claro', '☀ Claro'], ['auto', 'Automático']].map(([v, r]) =>
          `<button role="radio" aria-checked="${prefs.get('tema', 'escuro') === v}" data-tema="${v}">${r}</button>`).join('')}</div>
        <p class="ajuda">O escuro cansa menos a vista no palco e em pouca luz; o claro é melhor de dia. O automático segue o tema do celular.</p>
      </section>
      <section><h2>Layout</h2>
        ${escolhaLayoutHtml(layoutAtual())}
        <p class="ajuda">Muda a tela inicial e o player. As músicas, os repertórios e os ajustes são os mesmos em todos. Dá para trocar também pelo botão de layout no topo do início e do player.</p>
      </section>
      <section><h2>No palco</h2>
        <label class="sw"><span>Contagem antes de entrar<small>Os números aparecem na tela, no andamento da música, antes de começar.</small></span><input type="checkbox" data-pref="contagem" ${prefs.get('contagem', true) ? 'checked' : ''}></label>
        <label class="sw"><span>Som na contagem<small>Um clique em cada número. Desligado, a contagem é silenciosa.</small></span><input type="checkbox" data-pref="contagemSom" ${prefs.get('contagemSom', false) ? 'checked' : ''}></label>
        <label class="sw"><span>Batidas da contagem</span><select class="campo curto" data-pref="batidas">${[2, 3, 4, 8].map(n => `<option ${prefs.get('batidas', 4) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="sw"><span>Seguir o repertório sozinho<small>Ao terminar, começa a próxima música.</small></span><input type="checkbox" data-pref="seguir" ${prefs.get('seguir', false) ? 'checked' : ''}></label>
        <label class="sw"><span>Rolar a cifra com a música</span><input type="checkbox" data-pref="rolarCifra" ${prefs.get('rolarCifra', true) ? 'checked' : ''}></label>
      </section>
      <section><h2>Busca do YouTube</h2>
        <p>${chaveYouTube.get() ? '✓ Os resultados aparecem dentro do Palco.' : 'Hoje a busca abre o YouTube, e você volta com o link.'}</p>
        <button class="bt" data-acao="yt-chave">${chaveYouTube.get() ? 'Trocar ou tirar a chave' : 'Ver os resultados dentro do Palco'}</button>
      </section>
      <section><h2>Minha nuvem</h2>
        <p>Busque e toque as músicas de uma pasta do seu Google Drive, a mesma em todos os aparelhos.</p>
        <a class="bt" href="#/nuvem">${ico('nuvem')} Abrir Minha nuvem</a>
      </section>
      <section><h2>Separação por IA</h2>
        <p class="ajuda">Modelo aberto HT-Demucs (Meta, licença MIT), exportado para ONNX. Roda no aparelho com o ONNX Runtime Web; usa a placa de vídeo (WebGPU) quando o navegador permite.</p>
        <p>${temModelo ? '✓ Modelo guardado no aparelho (166 MB).' : 'O modelo ainda não foi baixado.'}</p>
        ${temModelo ? '<button class="bt" data-acao="tirar-modelo">Apagar o modelo do aparelho</button>' : '<button class="bt" data-acao="baixar-modelo">Baixar o modelo agora (166 MB)</button>'}
        <div id="mstatus"></div>
      </section>
      <section><h2>Banco de músicas</h2>
        ${est ? `<p>Usando ${mb(est.usage || 0)} de ${mb(est.quota || 0)} disponíveis no navegador.</p>` : ''}
        <div class="bts-col">
          <button class="bt" data-acao="exportar-tudo">⇪ Fazer backup de tudo</button>
          <label class="bt">⇩ Importar músicas (.palco.zip)<input type="file" accept=".zip,application/zip" hidden data-importar></label>
          <button class="bt" data-acao="demo">♫ Criar música de demonstração</button>
        </div>
      </section>
      <section><h2>Sobre</h2>
        <p>Versão ${VERSAO_APP}</p>
        <p class="ajuda">Palco toca as pistas guardadas no seu aparelho; nada é enviado para servidores. Se você ligar a sua nuvem, ele lê a pasta direto do seu Google Drive, sem passar por outro lugar. Letras da LRCLIB (lrclib.net), base aberta. As músicas com link do YouTube e sem arquivo tocam pelo player oficial do YouTube, que segue os termos e a política de privacidade do Google. Use apenas áudios que você tem o direito de usar.</p>
        <p class="ajuda">MIDI: sintetizador SpessaSynth (licença Apache 2.0) e sons FluidR3 Mono, de Frank Wen e Michael Cowgill (licença MIT).</p>
        <p class="ajuda">Atalhos: espaço toca/pausa, ← → 5 segundos, + − muda o tom, PageUp/PageDown troca de música no repertório (pedal de virar página).</p>
      </section>
    </div>`;
  tela.onchange = async e => {
    const t = e.target;
    if (t.dataset.pref) prefs.set(t.dataset.pref, t.type === 'checkbox' ? t.checked : +t.value);
    if (t.matches('[data-importar]') && t.files[0]) {
      try { const n = await importar(t.files[0]); aviso(`${n} música(s) importada(s).`); location.hash = '#/'; }
      catch (err) { aviso('Não foi possível importar: ' + err.message, 5000); }
    }
  };
  tela.onclick = async e => {
    const lb = e.target.closest('[data-layout-op]');
    if (lb) {
      usarLayout(lb.dataset.layoutOp);
      for (const x of $$('[data-layout-op]')) x.setAttribute('aria-checked', x === lb);
      aviso(`Layout ${LAYOUTS[lb.dataset.layoutOp].nome} ligado.`);
      return;
    }
    const tb = e.target.closest('button[data-tema]'); // só os botões: a própria página também tem data-tema
    if (tb) {
      prefs.set('tema', tb.dataset.tema); aplicarTema();
      for (const x of $$('.segmento [data-tema]')) x.setAttribute('aria-checked', x === tb);
      return;
    }
    const b = e.target.closest('[data-acao]'); if (!b) return;
    if (b.dataset.acao === 'yt-chave') janelaChave(telaAjustes);
    else if (b.dataset.acao === 'exportar-tudo') { const l = await musicas.todas(); if (!l.length) { aviso('Nenhuma música para exportar.'); return; } exportarMusicas(l.map(m => m.id), 'Palco backup'); }
    else if (b.dataset.acao === 'baixar-modelo') {
      b.disabled = true;
      const { baixarModelo } = await import('./separar.js');
      const st = $('#mstatus');
      st.innerHTML = '<div class="progresso"><i style="width:0%"></i></div>';
      try {
        await baixarModelo((a, t) => { st.querySelector('i').style.width = (a / t * 100).toFixed(1) + '%'; });
        aviso('Modelo guardado.'); telaAjustes();
      } catch (err) { st.innerHTML = `<p class="ajuda">${esc(err.message)}</p>`; b.disabled = false; }
    } else if (b.dataset.acao === 'tirar-modelo') { await caches.delete('palco-modelo-v2'); aviso('Modelo apagado.'); telaAjustes(); }
  };
}

/* ---------------- início ---------------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-acao="demo"]');
  if (b) { e.stopPropagation(); criarDemonstracao(); return; }
  const t = e.target.closest('#mini [data-acao="tocar"]');
  if (t) tocarPausar();
}, true);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // versão nova: procura ao abrir e ao voltar para o app; recarrega sozinho só quando não atrapalha
  const jaTinha = !!navigator.serviceWorker.controller;
  let nova = false, olhou = Date.now();
  const livre = () => !document.hidden && /^(#\/(repertorios|ajustes)?)?$/.test(location.hash) && !$('#camada').children.length
    && !motor.estado.tocando && !motor.estado.contagem && !FILA.rodando && !baixandoVS() && !baixandoNuvem() && !preparandoMidi()
    && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
  const trocar = () => { if (nova && livre()) { nova = false; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (jaTinha) { nova = true; trocar(); } });
  window.addEventListener('hashchange', () => setTimeout(trocar, 0));
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      trocar();
      if (Date.now() - olhou > 300000) { olhou = Date.now(); reg.update().catch(() => { }); }
    });
  }).catch(() => { });
}
/* link compartilhado do app do YouTube para o Palco (Android, com o app instalado) */
async function receberCompartilhado() {
  const q = new URLSearchParams(location.search);
  if (!q.has('texto') && !q.has('link')) return;
  history.replaceState(null, '', location.pathname + (location.hash || '#/'));
  const vid = [q.get('link'), q.get('texto'), q.get('nome')].map(s => idYouTube(String(s || '').match(/https?:\/\/\S+/)?.[0])).find(Boolean);
  if (!vid) { aviso('Não achei um link do YouTube no que foi compartilhado.', 4000); return; }
  const para = prefs.get('ytPara', null);
  prefs.set('ytPara', null);
  const certa = para && Date.now() - para.quando < 20 * 60000 && await guardarVideo(para.id, vid);
  if (!certa) prefs.set('busca', 'https://youtu.be/' + vid);
  history.replaceState(null, '', location.pathname + (certa ? '#/m/' + encodeURIComponent(para.id) : '#/'));
}
receberCompartilhado().catch(() => { }).then(rotear);
