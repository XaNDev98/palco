/*
 * Palco — os layouts e a tela inicial de cada um.
 * Estúdio: painel com atalhos. Roteiro: o repertório do dia. Vitrine: capas grandes.
 * Karaokê: fila de cantores. Foco: uma música em destaque. Compacto: lista com filtros.
 */
import { esc, formatarTempo, transporTom, tocaYouTube, semSom, semisDe } from './musica.js';
import { ehMidi } from './midi.js';
import { quemTxt, inicial } from './fila.js';
import { ico, capaHtml, duracaoDe, duracaoTxt, quandoTxt } from './visual.js';

export const LAYOUTS = {
  estudio: { nome: 'Estúdio', txt: 'Painel com atalhos; player com a onda do som e mesa de som.' },
  roteiro: { nome: 'Roteiro', txt: 'Abre no repertório do dia; letra grande e a próxima música à vista.' },
  vitrine: { nome: 'Vitrine', txt: 'Capas grandes, como nos apps de música.' },
  karaoke: { nome: 'Karaokê', txt: 'Fila com quem vai cantar; a linha acende enquanto a pessoa canta.' },
  foco: { nome: 'Foco', txt: 'Letra bem grande; o resto fica guardado no botão Mais.' },
  compacto: { nome: 'Compacto', txt: 'Muitas músicas por tela, com filtros; no tablet deitado, a lista fica ao lado.' },
};
const MINI = {
  estudio: '<rect x="8" y="10" width="64" height="22" rx="5" class="m-a"/><rect x="8" y="37" width="30" height="18" rx="4"/><rect x="42" y="37" width="30" height="18" rx="4"/><rect x="8" y="60" width="18" height="18" rx="4"/><rect x="31" y="60" width="18" height="18" rx="4"/><rect x="54" y="60" width="18" height="18" rx="4"/>',
  roteiro: '<rect x="8" y="10" width="40" height="7" rx="3"/><rect x="54" y="8" width="18" height="11" rx="5.5" class="m-a"/>' + [28, 42, 56, 70].map((y, i) => `<circle cx="13" cy="${y + 3}" r="5"${i === 1 ? ' class="m-a"' : ''}/><rect x="23" y="${y}" width="${[44, 36, 49, 40][i]}" height="6" rx="3"/>`).join(''),
  vitrine: '<rect x="8" y="10" width="30" height="30" rx="6" class="m-a"/><rect x="42" y="10" width="30" height="30" rx="6"/><rect x="8" y="46" width="30" height="30" rx="6"/><rect x="42" y="46" width="30" height="30" rx="6"/>',
  karaoke: [10, 28, 46].map((y, i) => `<circle cx="15" cy="${y + 6}" r="6"${i ? '' : ' class="m-a"'}/><rect x="26" y="${y + 2}" width="${[44, 34, 40][i]}" height="8" rx="4"${i ? '' : ' class="m-a"'}/>`).join('') + '<rect x="8" y="66" width="64" height="13" rx="6.5"/>',
  foco: '<rect x="8" y="12" width="44" height="7" rx="3.5"/><rect x="8" y="26" width="64" height="13" rx="5" class="m-a"/><rect x="8" y="46" width="54" height="9" rx="4"/><rect x="8" y="61" width="40" height="7" rx="3.5"/>',
  compacto: [10, 20, 30, 40, 50, 60, 70].map((y, i) => `<rect x="8" y="${y}" width="${[42, 36, 46, 32, 44, 38, 40][i]}" height="5" rx="2.5"${i === 1 ? ' class="m-a"' : ''}/><rect x="62" y="${y}" width="10" height="5" rx="2.5"${i === 1 ? ' class="m-a"' : ''}/>`).join(''),
};
/** as opções com miniatura (Ajustes e janela de troca) */
export const escolhaLayoutHtml = atual => `<div class="layouts" role="radiogroup" aria-label="Layout">${Object.entries(LAYOUTS).map(([k, l]) => `
  <button type="button" role="radio" aria-checked="${k === atual}" data-layout-op="${k}">
    <svg viewBox="0 0 80 86" aria-hidden="true">${MINI[k]}</svg><b>${l.nome}</b><small>${l.txt}</small></button>`).join('')}</div>`;

const tomDe = m => (m.tom && semisDe(m) ? transporTom(m.tom, semisDe(m)) : m.tom || '');
const link = m => '#/m/' + encodeURIComponent(m.id);
const estado = m => (tocaYouTube(m) ? 'YouTube' : semSom(m) ? '<span class="sem">sem áudio</span>' : m.fila ? 'fila da IA' : ehMidi(m) ? 'MIDI' : m.pistas.length === 1 ? 'inteira' : m.pistas.length + ' pistas');

/** linha da lista; extra = botão ao lado */
export const linhaMusica = (m, extra = '') => `
  <li class="item-linha"><a href="${link(m)}" class="item">${capaHtml(m)}
    <span class="item-txt"><b>${esc(m.titulo)}</b><small>${[m.artista, m.estilo].filter(Boolean).map(esc).join(' · ')}</small></span>
    <span class="item-meta">${tomDe(m) ? `<em class="tom">${esc(tomDe(m))}</em>` : ''}<small>${estado(m)}</small></span>
  </a>${extra}</li>`;

const titulo = (t, n) => `<h2 class="in-tit">${t}${n != null ? ` <small>${n}</small>` : ''}</h2>`;
/** abertura: o nome do app como letra de karaokê, com luz de palco, microfone e som */
export const aberturaHtml = layout => `
  <header class="abertura">
    <span class="ab-luz" aria-hidden="true"></span>
    <span class="ab-som" aria-hidden="true">${[30, 52, 40, 74, 58, 92, 66, 46, 80, 60, 38, 70, 50, 84, 62, 44, 76, 54, 34, 64, 48, 72, 42, 56].map((h, i) => `<i style="--h:${h}%;--i:${i % 7}"></i>`).join('')}</span>
    <div class="ab-txt">
      <h1 class="ab-nome">Palco<span class="ab-canta" aria-hidden="true">Palco</span><span class="ab-bola" aria-hidden="true"><i></i></span></h1>
      <p>Seu karaokê com a banda completa</p>
    </div>
    <svg class="ab-mic" viewBox="0 0 90 130" aria-hidden="true">
      <g transform="rotate(24 45 65)">
        <path d="M34 54h22l-5 66a6 6 0 0 1-12 0z" fill="#3a3d4c"/><path d="M38 56h6l-1 62a5 5 0 0 1-3-3z" fill="#5b5f73"/>
        <rect x="42.5" y="66" width="6" height="11" rx="3" fill="#ffb23f"/>
        <rect x="29" y="45" width="32" height="10" rx="4" fill="#ffb23f"/>
        <path d="M23 27a22 22 0 1 1 44 0c0 8-3 14-7 18H30c-4-4-7-10-7-18z" fill="#c9ccd8"/>
        <path d="M25 18h40M23 27h44M25 36h40M35 7v38M45 5v40M55 7v38" stroke="#7d8194" stroke-width="2" fill="none"/>
        <path d="M30 20c2-6 6-9 11-10" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none"/>
      </g>
    </svg>
    <button class="bt bt-peq bt-layout" data-acao="layout" aria-label="Trocar o layout">${ico('layout')} ${LAYOUTS[layout].nome}</button>
  </header>`;

function resumo(rep, por) {
  const ms = rep.musicas.map(id => por[id]).filter(Boolean);
  const seg = ms.reduce((s, m) => s + duracaoDe(m), 0);
  return { ms, txt: `${ms.length} ${ms.length === 1 ? 'música' : 'músicas'}${seg ? ' · ' + duracaoTxt(seg) + (ms.every(duracaoDe) ? '' : ' com áudio') : ''}` };
}

/* ---- Estúdio ---- */
function estudio({ lista, reps, rep, ultimas, por, chips, filtrada }) {
  const ult = ultimas.map(id => por[id]).filter(Boolean);
  const m = ult[0] || lista[0];
  const recentes = ult.slice(1, 10);
  const semAudio = lista.filter(semSom).length;
  const r = rep && resumo(rep, por);
  return `<div class="duas"><div class="col-a">
    <a class="continuar" href="${link(m)}" data-tocar-musica="${esc(m.id)}">
      <span class="continuar-fundo">${capaHtml(m)}</span>${capaHtml(m, 'capa-g')}
      <span class="continuar-txt"><small>${ult[0] ? 'Continuar ensaiando' : 'Comece por aqui'}</small><b>${esc(m.titulo)}</b><small>${esc(m.artista || '')}</small></span>
      <span class="redondo">${ico('tocar')}</span></a>
    <div class="numeros">
      <div class="numero"><b>${lista.length}</b><small>${lista.length === 1 ? 'música' : 'músicas'}</small></div>
      <a class="numero" href="#/repertorios"><b>${reps.length}</b><small>${reps.length === 1 ? 'repertório' : 'repertórios'}</small></a>
      <a class="numero${semAudio ? ' falta' : ''}" href="#/biblioteca"><b>${semAudio}</b><small>sem áudio</small></a>
    </div>
    ${rep ? `<div class="cartao-rep"><a href="#/r/${encodeURIComponent(rep.id)}"><small>${rep.quando ? esc(quandoTxt(rep.quando)) : 'Repertório'}</small><b>${esc(rep.nome)}</b><small>${r.txt}</small></a>
      ${r.ms.length ? `<a class="bt bt-pri" href="#/palco/${encodeURIComponent(rep.id)}">Modo palco</a>` : `<a class="bt" href="#/r/${encodeURIComponent(rep.id)}">Montar</a>`}</div>` : ''}
    </div><div class="col-b">
    ${recentes.length ? titulo('Recentes') + `<div class="prateleira">${recentes.map(x => `<a href="${link(x)}">${capaHtml(x, 'capa-q')}<b>${esc(x.titulo)}</b></a>`).join('')}</div>` : ''}
    ${titulo('Todas as músicas', lista.length)}${chips}
    <ul class="lista">${filtrada.map(x => linhaMusica(x)).join('')}</ul></div></div>`;
}

/* ---- Roteiro ---- */
function roteiro({ reps, rep, por, tocadas, chips, filtrada, lista }) {
  let topo;
  if (!rep) {
    topo = `<div class="cartao-vazio"><h2>Monte o repertório do dia</h2><p>Ele vira a tela inicial, com a ordem, o tom de cada música e a próxima.</p><button class="bt bt-pri" data-acao="novo-rep">＋ Criar repertório</button></div>`;
  } else {
    const r = resumo(rep, por);
    const vez = r.ms.findIndex(m => !tocadas.includes(m.id));
    topo = `
      <div class="rot-topo"><small>${rep.quando ? esc(quandoTxt(rep.quando)) : 'Repertório'}</small><h2><a href="#/r/${encodeURIComponent(rep.id)}">${esc(rep.nome)}</a></h2></div>
      ${reps.length > 1 ? `<div class="chips chips-rep">${reps.map(x => `<button class="chip${x.id === rep.id ? ' on' : ''}" data-rep-inicio="${esc(x.id)}">${esc(x.nome)}</button>`).join('')}</div>` : ''}
      ${r.ms.length ? `<div class="cartao-rep"><span><b>${r.txt}</b><small>${tocadas.length ? `${r.ms.filter(m => tocadas.includes(m.id)).length} já tocadas hoje · <button class="link" data-acao="limpar-tocadas">Recomeçar</button>` : "Tela acesa e letra grande"}</small></span><a class="bt bt-pri" href="#/palco/${encodeURIComponent(rep.id)}">Começar</a></div>
      <ol class="linha-do-tempo">${r.ms.map((m, i) => `<li class="${tocadas.includes(m.id) ? 'feita' : i === vez ? 'vez' : ''}"><a href="${link(m)}" data-rep-i="${i}">
        <span class="bola">${tocadas.includes(m.id) ? ico('feito') : i + 1}</span>
        <span class="item-txt"><b>${esc(m.titulo)}</b><small>${[semSom(m) ? '<span class="sem">sem áudio</span>' : tocaYouTube(m) ? 'YouTube' : '', duracaoDe(m) ? formatarTempo(duracaoDe(m)) : '', esc(m.artista || '')].filter(Boolean).join(' · ')}</small></span>
        ${tomDe(m) ? `<em class="tom tom-g">${esc(tomDe(m))}</em>` : ''}</a></li>`).join('')}</ol>`
      : `<div class="cartao-vazio"><p>Este repertório ainda não tem músicas. Procure acima e toque em ＋, ou monte a lista.</p><a class="bt bt-pri" href="#/r/${encodeURIComponent(rep.id)}">Montar a sequência</a></div>`}`;
  }
  const fora = rep ? filtrada.filter(m => !rep.musicas.includes(m.id)) : filtrada;
  const haFora = rep ? lista.some(m => !rep.musicas.includes(m.id)) : lista.length;
  return `<div class="duas"><div class="col-a">${topo}</div>${haFora ? `<div class="col-b">${titulo(rep ? 'Outras músicas' : 'Suas músicas')}${chips}<ul class="lista">${fora.map(m => linhaMusica(m)).join('') || '<li class="vazio-li">Nenhuma deste estilo fora do repertório.</li>'}</ul></div>` : ''}</div>`;
}

/* ---- Vitrine ---- */
function vitrine({ chips, filtrada }) {
  return `${titulo("Suas músicas", filtrada.length)}${chips}<div class="vitrine">${filtrada.map(m => `<a href="${link(m)}">
    <span class="v-capa">${capaHtml(m, 'capa-q')}${tomDe(m) ? `<em class="tom">${esc(tomDe(m))}</em>` : ''}${!semSom(m) ? `<button class="redondo" data-tocar-musica="${esc(m.id)}" aria-label="Tocar ${esc(m.titulo)}">${ico('tocar')}</button>` : ''}</span>
    <b>${esc(m.titulo)}</b><small>${esc(m.artista || '')}${m.artista ? ' · ' : ''}${estado(m)}</small></a>`).join('')}</div>`;
}

/* ---- Karaokê ---- */
function karaoke({ por, fila, chips, filtrada, botao }) {
  const espera = fila.filter(x => !x.feito && por[x.m]), foram = fila.filter(x => x.feito);
  const topo = espera.length ? `${titulo('Fila de hoje', espera.length)}
    <button class="bt bt-pri bt-grande fila-ir" data-fila-cantar="${esc(espera[0].id)}">${ico('microfone')} Começar${espera[0].quem ? ` com ${esc(espera[0].quem)}` : ''}</button>
    <ol class="fila" id="fila">${espera.map(x => `<li data-fila="${esc(x.id)}">
      <button class="fila-item" data-fila-abrir="${esc(x.id)}"><span class="cantor">${esc(inicial(x.quem))}</span>
        <span class="item-txt"><b>${esc(quemTxt(x.quem))}</b><small>${esc(por[x.m].titulo)}${semSom(por[x.m]) ? ' · <span class="sem">sem áudio</span>' : ''}</small></span></button>
      <button class="bt-ic alca" aria-label="Mudar a ordem de ${esc(quemTxt(x.quem))}: arraste ou use as setas">${ico('alca')}</button></li>`).join('')}</ol>`
    : `<div class="cartao-vazio"><h2>O que vamos cantar?</h2><p>Procure a música acima, toque em ＋ e diga quem vai cantar. Ela entra na fila.</p></div>`;
  return `<div class="duas"><div class="col-a">${topo}
    ${foram.length ? `<p class="fila-foram">✓ Já cantaram: ${foram.map(x => esc(quemTxt(x.quem))).join(', ')} · <button class="link" data-acao="fila-limpar">Limpar</button></p>` : ''}
    </div><div class="col-b">${titulo('Suas músicas', filtrada.length)}${chips}<ul class="lista">${filtrada.map(m => linhaMusica(m, botao(m))).join('')}</ul></div></div>`;
}

/* ---- Foco ---- */
function foco({ lista, reps, ultimas, por, chips, filtrada, aba }) {
  const ult = ultimas.map(id => por[id]).filter(Boolean), m = ult[0] || lista[0];
  const ABAS = { recentes: 'Recentes', repertorios: 'Repertórios', todas: 'Todas' };
  const corpo = aba === 'repertorios'
    ? `<ul class="lista">${reps.map(r => `<li class="item-linha"><a class="item" href="#/r/${encodeURIComponent(r.id)}"><span class="capa capa-lista">${ico('lista')}</span><span class="item-txt"><b>${esc(r.nome)}</b><small>${resumo(r, por).txt}</small></span></a></li>`).join('') || '<li class="vazio-li">Nenhum repertório ainda.</li>'}</ul>`
    : aba === 'todas' ? `${chips}<ul class="lista">${filtrada.map(x => linhaMusica(x)).join('')}</ul>`
      : `<ul class="lista">${ult.slice(1).map(x => linhaMusica(x)).join('') || '<li class="vazio-li">As músicas que você abrir aparecem aqui.</li>'}</ul>`;
  return `<div class="duas"><div class="col-a"><a class="foco-card" href="${link(m)}" data-tocar-musica="${esc(m.id)}">
      <small>${ult[0] ? 'Continuar' : 'Comece por aqui'}</small><b>${esc(m.titulo)}</b>
      <span>${[esc(m.artista || ''), tomDe(m) ? 'tom ' + esc(tomDe(m)) : ''].filter(Boolean).join(' · ')}</span><i>${ico('tocar')}</i></a></div>
    <div class="col-b"><div class="chips">${Object.entries(ABAS).map(([k, n]) => `<button class="chip${k === aba ? ' on' : ''}" data-foco-aba="${k}">${n}</button>`).join('')}</div>${corpo}</div></div>`;
}

/* ---- Compacto ---- */
const TIPOS = { yt: 'YouTube', vs: 'VS', midi: 'MIDI', inteira: 'Inteiras', sem: 'Sem áudio' };
const tipoDe = m => (tocaYouTube(m) ? 'yt' : semSom(m) ? 'sem' : ehMidi(m) ? 'midi' : m.pistas.length > 1 ? 'vs' : 'inteira');
/** linhas baixas: título, cantor, tom e duração; tocar = o toque já põe para tocar (lista ao lado do player) */
export const listaCompacta = (l, atual, tocar = false) => `<ul class="densa">${l.map(m => `<li><a href="${link(m)}"${tocar ? ` data-tocar-musica="${esc(m.id)}"` : ''}${m.id === atual ? ' class="atual" aria-current="true"' : ''}>
    <span><b>${esc(m.titulo)}</b>${m.artista ? ` <small>${esc(m.artista)}</small>` : ''}</span>${tomDe(m) ? `<em>${esc(tomDe(m))}</em>` : ''}<small class="d-dur">${semSom(m) ? '<span class="sem">sem áudio</span>' : duracaoDe(m) ? formatarTempo(duracaoDe(m)) : TIPOS[tipoDe(m)]}</small></a></li>`).join('')}</ul>`;
function compacto({ lista, chips, filtrada, tipo, atual }) {
  const n = {}; for (const m of lista) n[tipoDe(m)] = (n[tipoDe(m)] || 0) + 1;
  const t = n[tipo] ? tipo : '', l = filtrada.filter(m => !t || tipoDe(m) === t);
  return `<div class="chips">${[['', `Tudo ${lista.length}`], ...Object.entries(TIPOS).filter(([k]) => n[k]).map(([k, x]) => [k, `${x} ${n[k]}`])].map(([k, x]) => `<button class="chip${k === t ? ' on' : ''}" data-tipo="${k}">${x}</button>`).join('')}</div>${chips}
    ${l.length ? listaCompacta(l, atual) : '<p class="ajuda web-st">Nenhuma música com esses filtros.</p>'}`;
}

export function inicioHtml(layout, d) {
  if (!d.lista.length) return '';
  return { estudio, roteiro, vitrine, karaoke, foco, compacto }[layout](d);
}
