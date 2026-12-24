/* Palco — tela "VS grátis": baixa músicas do catálogo aberto e monta um repertório por estilo. */
import { musicas, audios, repertorios, uid, pedirPersistencia } from './db.js';
import { esc } from './musica.js';
import { capaHtml, ico } from './visual.js';
import { CATALOGO, A_MAO, TAMANHO, LICENCAS, paginaDe, urlDaPista, chaveArquivo, fichaDo, volumeDo } from './catalogo.js';

/* download em andamento: continua mesmo se a pessoa sair da tela */
const BAIXA = { rodando: false, titulo: '', feito: 0, total: 0, n: 0, de: 0, parar: null, aoMudar: null };
export const baixandoVS = () => BAIXA.rodando;
const mudou = listas => { if (BAIXA.aoMudar) BAIXA.aoMudar(listas); };
window.addEventListener('beforeunload', e => { if (BAIXA.rodando) { e.preventDefault(); e.returnValue = ''; } });

const idDe = x => 'vs-' + x.id;
const tam = l => l.reduce((s, x) => s + (TAMANHO[x.id] || 0), 0);

async function baixarPista(url, sinal) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(url, { signal: sinal });
      if (!r.ok) throw new Error('o site respondeu ' + r.status);
      return await r.blob();
    } catch (e) {
      if (sinal.aborted) throw e;
      if (t === 3) throw new Error(e instanceof TypeError ? 'sem conexão com o archive.org' : e.message);
      await new Promise(ok => setTimeout(ok, 1500 * t));
    }
  }
}

/** guarda a música com as pistas (blobs na ordem do catálogo) */
async function guardar(x, secao, blobs) {
  const m = fichaDo(x, secao.estilo);
  const vol = {};
  for (const [i, [, nome, tipo, ganho]] of x.pistas.entries()) {
    const id = uid('p');
    m.pistas.push({ id, nome, tipo, audio: await audios.salvar(blobs[i]) });
    if (ganho != null) vol[id] = volumeDo(ganho);
  }
  m.volBase = vol;
  m.ajustes = { vol: { ...vol } };
  const antiga = await musicas.pegar(m.id);
  for (const p of (antiga && antiga.pistas) || []) await audios.apagar(p.audio);
  await musicas.salvar(m);
}

/** põe no repertório do estilo, na ordem do catálogo; cria o repertório se ainda não existe */
async function porNoRepertorio(secao, ids) {
  const r = (await repertorios.todos()).find(y => y.vs === secao.id) || { id: uid('r-'), nome: secao.nome, vs: secao.id, musicas: [] };
  const ordem = secao.musicas.map(idDe);
  const novos = ids.filter(id => !r.musicas.includes(id)).sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b));
  r.musicas = [...r.musicas, ...novos];
  await repertorios.salvar(r);
  return r;
}

async function baixar(secao, lista, aviso) {
  if (BAIXA.rodando) { aviso('Espere o download atual terminar.'); return; }
  const corte = new AbortController();
  Object.assign(BAIXA, { rodando: true, parar: corte, n: 0, de: lista.length });
  pedirPersistencia();
  let prontas = 0, erro = '';
  for (const x of lista) {
    Object.assign(BAIXA, { titulo: x.titulo, feito: 0, total: x.pistas.length, n: BAIXA.n + 1 });
    mudou();
    try {
      const blobs = [], fila = [...x.pistas.keys()];
      await Promise.all([0, 1, 2].map(async () => {
        while (fila.length) { const i = fila.shift(); blobs[i] = await baixarPista(urlDaPista(x, x.pistas[i][0]), corte.signal); BAIXA.feito++; mudou(); }
      }));
      await guardar(x, secao, blobs);
      await porNoRepertorio(secao, [idDe(x)]);
      prontas++;
      mudou(true);
    } catch (e) {
      if (corte.signal.aborted) break;
      erro = `“${x.titulo}” não baixou: ${e.name === 'QuotaExceededError' ? 'falta espaço no aparelho' : e.message}`;
      if (e.name === 'QuotaExceededError') break;
    }
  }
  BAIXA.rodando = false;
  mudou(true);
  if (erro) aviso(erro, 6000);
  else if (prontas) aviso(`${prontas} ${prontas === 1 ? 'música entrou' : 'músicas entraram'} no repertório “${secao.nome}”.`, 4000);
}

export async function telaGratis({ tela, aviso, confirmar }) {
  const $ = s => tela.querySelector(s);
  tela.innerHTML = `
    <header class="topo topo-form"><a class="bt-ic" href="#/repertorios" aria-label="Voltar">‹</a><h1>VS grátis</h1></header>
    <p class="sub-topo">Músicas de artistas que liberaram a gravação. Baixe um estilo e o repertório dele já sai montado; depois toca sem internet.</p>
    <div id="vs-baixa"></div><div id="vs-lista"></div>`;

  const pintarBaixa = () => {
    const el = $('#vs-baixa'); if (!el) return;
    el.innerHTML = !BAIXA.rodando ? '' : `<div class="fila-atual"><div><b>Baixando “${esc(BAIXA.titulo)}”</b><small>Música ${BAIXA.n} de ${BAIXA.de} · pista ${Math.min(BAIXA.feito + 1, BAIXA.total)} de ${BAIXA.total}</small></div>
      <div class="progresso"><i style="width:${(BAIXA.feito / BAIXA.total * 100).toFixed(0)}%"></i></div><button class="bt bt-peq" data-vs="parar">Parar</button></div>`;
  };
  const linha = (x, tem, botao) => `<li class="item-linha">${tem ? `<a class="item" href="#/m/${idDe(x)}">` : '<div class="item">'}${capaHtml(x)}
      <span class="item-txt"><b>${esc(x.titulo)}</b><small>${esc(x.artista)}</small>
      <small>${x.pistas.length === 1 ? 'base inteira' : x.pistas.length + ' pistas'}${TAMANHO[x.id] ? ` · ${TAMANHO[x.id]} MB` : ''}${x.sub ? ' · ' + esc(x.sub) : ''}</small></span>${tem ? '</a>' : '</div>'}${botao}</li>`;
  const credito = x => `<li><a href="${esc(paginaDe(x))}" target="_blank" rel="noopener">${esc(x.titulo)}</a>, ${esc(x.artista)} · <a href="${LICENCAS[x.lic]}" target="_blank" rel="noopener">${esc(x.lic)}</a></li>`;

  const pintarLista = async () => {
    const [todas, reps] = await Promise.all([musicas.todas(), repertorios.todos()]);
    const el = $('#vs-lista'); if (!el) return;
    const tem = new Set(todas.filter(m => m.pistas.length).map(m => m.id));
    const verRep = s => { const r = reps.find(y => y.vs === s.id); return r ? `<a class="bt bt-peq" href="#/r/${encodeURIComponent(r.id)}">Ver repertório</a>` : ''; };
    el.innerHTML = CATALOGO.map(s => {
      const faltam = s.musicas.filter(x => !tem.has(idDe(x)));
      return `<section class="vs-secao"><div class="vs-topo"><h2>${esc(s.nome)}<small>${s.musicas.length} músicas</small></h2>${verRep(s)}
        ${faltam.length ? `<button class="bt bt-pri bt-peq" data-vs="secao" data-id="${s.id}">${ico('baixar')} Baixar ${faltam.length === s.musicas.length ? 'tudo' : 'o resto'} · ${tam(faltam)} MB</button>` : ''}</div>
        ${s.nota ? `<p class="ajuda">${esc(s.nota)}</p>` : ''}
        <ul class="lista">${s.musicas.map(x => linha(x, tem.has(idDe(x)), tem.has(idDe(x)) ? '<span class="vs-ok" aria-label="Já está no app">✓</span>'
          : `<button class="bt-incluir" data-vs="uma" data-id="${x.id}" aria-label="Baixar ${esc(x.titulo)}">${ico('baixar')}</button>`)).join('')}</ul></section>`;
    }).join('') + `
      <section class="vs-secao"><div class="vs-topo"><h2>${esc(A_MAO.nome)}<small>${A_MAO.musicas.length} músicas</small></h2>${verRep(A_MAO)}</div>
        <p class="ajuda">O site destas músicas (ccMixter) não deixa um app baixar. Toque em <b>Abrir</b>, baixe lá as pistas da música e depois escolha todos os arquivos aqui, de uma vez. O app reconhece cada um.</p>
        <label class="soltar vs-soltar"><input type="file" multiple accept="audio/*,.mp3,.flac" data-vs-arq><span>＋ Escolher os arquivos baixados</span></label>
        <ul class="lista">${A_MAO.musicas.map(x => linha(x, tem.has(idDe(x)), tem.has(idDe(x)) ? '<span class="vs-ok" aria-label="Já está no app">✓</span>'
          : `<a class="bt bt-peq" href="${esc(x.pagina)}" target="_blank" rel="noopener">Abrir ↗</a>`)).join('')}</ul></section>
      <details class="vs-creditos"><summary>Créditos e licenças</summary>
        <p class="ajuda">Ao tocar em público ou gravar, cite o artista. As licenças com “NC” não permitem uso comercial; as com “SA” pedem que a sua versão use a mesma licença. O app só mudou o volume inicial das pistas.</p>
        <ul>${[...CATALOGO, A_MAO].flatMap(s => s.musicas).map(credito).join('')}</ul></details>`;
  };

  BAIXA.aoMudar = listas => { pintarBaixa(); if (listas) pintarLista(); };
  tela.onclick = async e => {
    const b = e.target.closest('[data-vs]'); if (!b) return;
    if (b.dataset.vs === 'parar') { BAIXA.parar.abort(); return; }
    if (BAIXA.rodando) { aviso('Espere o download atual terminar.'); return; }
    if (b.dataset.vs === 'uma') {
      const s = CATALOGO.find(y => y.musicas.some(x => x.id === b.dataset.id));
      baixar(s, s.musicas.filter(x => x.id === b.dataset.id), aviso);
    } else if (b.dataset.vs === 'secao') {
      const s = CATALOGO.find(y => y.id === b.dataset.id);
      const tem = new Set((await musicas.todas()).filter(m => m.pistas.length).map(m => m.id));
      const faltam = s.musicas.filter(x => !tem.has(idDe(x)));
      if (await confirmar(`Baixar ${faltam.length} ${faltam.length === 1 ? 'música' : 'músicas'} de “${s.nome}” (${tam(faltam)} MB)? Melhor no Wi-Fi.`, 'Baixar')) baixar(s, faltam, aviso);
    }
    scrollTo({ top: 0, behavior: 'smooth' });
  };
  tela.onchange = async e => {
    if (!e.target.matches('[data-vs-arq]')) return;
    const arqs = new Map([...e.target.files].map(f => [chaveArquivo(f.name), f]));
    e.target.value = '';
    const prontas = [], falta = [];
    for (const x of A_MAO.musicas) {
      const fs = x.pistas.map(p => arqs.get(chaveArquivo(p[0])));
      const n = fs.filter(Boolean).length;
      if (n === fs.length) { await guardar(x, A_MAO, fs); prontas.push(idDe(x)); }
      else if (n) falta.push(`${x.titulo}: ${x.pistas.filter((_, i) => !fs[i]).map(p => p[1]).join(', ')}`);
    }
    if (prontas.length) { pedirPersistencia(); await porNoRepertorio(A_MAO, prontas); await pintarLista(); }
    if (falta.length) aviso('Falta baixar em ' + falta.join('; '), 7000);
    else aviso(prontas.length ? `${prontas.length} ${prontas.length === 1 ? 'música entrou' : 'músicas entraram'} no repertório “${A_MAO.nome}”.` : 'Nenhum destes arquivos é das músicas desta lista. Para outros áudios, use a Biblioteca.', 5000);
  };
  pintarBaixa();
  await pintarLista();
  return () => { BAIXA.aoMudar = null; };
}
