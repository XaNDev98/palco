/*
 * Palco — músicas numa pasta do Google Drive da própria pessoa.
 * O app só lê (escopo drive.readonly): lista a pasta, procura pelo nome e baixa o arquivo na hora de tocar.
 * O acesso dura 1 hora e fica só neste aparelho; a lista da pasta fica guardada para a busca funcionar sempre.
 */
import { agruparArquivos, EXT_AUDIO, ESTILOS, semAcento, limparNome, esc } from './musica.js';
import { EXT_MIDI } from './midi.js';
import { ico, capaHtml } from './visual.js';
import { classificar, ULTIMOS } from './artistas.js';
import { musicas } from './db.js';

/** ID do cliente OAuth do Palco (não é segredo: só funciona nos endereços liberados no Google) */
const CLIENTE_PADRAO = '31256656645-b48fstaadl4j55kq11tqg1uhjjj4vs04.apps.googleusercontent.com';
const ESCOPO = 'https://www.googleapis.com/auth/drive.readonly';
const API = 'https://www.googleapis.com/drive/v3/';
const PASTA = 'application/vnd.google-apps.folder', ATALHO = 'application/vnd.google-apps.shortcut';
const NOME_PASTA = 'Palco Músicas';

const ler = (k, d) => { try { return JSON.parse(localStorage.getItem('palco.' + k)) ?? d; } catch { return d; } };
const gravar = (k, v) => { if (v == null) localStorage.removeItem('palco.' + k); else localStorage.setItem('palco.' + k, JSON.stringify(v)); };
const cfg = () => ler('nuvem', {});
const mudarCfg = x => gravar('nuvem', { ...cfg(), ...x });

const cliente = () => cfg().cliente || CLIENTE_PADRAO;
const acesso = () => { const a = ler('nuvemAcesso', null); return a && a.ate > Date.now() + 60000 ? a.t : ''; };
export const nuvemLigada = () => !!(cliente() && cfg().pasta);

/* ---------------- entrar com o Google ---------------- */
let lib = null;
function carregarGoogle() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  return lib = lib || new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => ok();
    s.onerror = () => { lib = null; s.remove(); erro(new Error('Sem conexão com o Google.')); };
    document.head.append(s);
  });
}
/** deixa a janela do Google pronta: ela só abre se for chamada logo depois do toque */
export function prepararNuvem() { if (cliente() && !acesso() && navigator.onLine) carregarGoogle().catch(() => { }); }

async function entrar() {
  if (!(window.google && google.accounts && google.accounts.oauth2)) await carregarGoogle();
  const r = await new Promise((ok, erro) => {
    google.accounts.oauth2.initTokenClient({
      client_id: cliente(), scope: ESCOPO, prompt: '', login_hint: cfg().email || undefined,
      callback: x => x.error ? erro(new Error(x.error === 'access_denied' ? 'O acesso não foi autorizado.' : 'O Google recusou a entrada (' + x.error + ').')) : ok(x),
      error_callback: x => erro(new Error(x.type === 'popup_failed_to_open' ? 'O navegador bloqueou a janela do Google. Libere as janelas deste site e toque de novo.' : 'A janela do Google foi fechada antes de terminar.')),
    }).requestAccessToken();
  });
  if (!google.accounts.oauth2.hasGrantedAllScopes(r, ESCOPO)) throw new Error('Faltou marcar a permissão para ver os arquivos do Google Drive. Entre de novo e marque a caixinha.');
  gravar('nuvemAcesso', { t: r.access_token, ate: Date.now() + Number(r.expires_in || 3600) * 1000 });
  if (!cfg().email) pedir('about?fields=user(emailAddress)').then(j => mudarCfg({ email: j.user.emailAddress })).catch(() => { });
}
export async function garantirAcesso() { if (!acesso()) await entrar(); }

function sair() {
  const t = acesso();
  if (t && window.google && google.accounts) try { google.accounts.oauth2.revoke(t, () => { }); } catch { }
  gravar('nuvemAcesso', null);
  gravar('nuvem', cfg().cliente ? { cliente: cfg().cliente } : null);
  ARQS = []; GRUPOS = null;
  caches.delete('palco-nuvem').catch(() => { });
}

/* ---------------- Drive ---------------- */
async function responder(caminho, sinal) {
  let r;
  for (let i = 0; !r; i++) {
    try { r = await fetch(API + caminho, { headers: { Authorization: 'Bearer ' + acesso() }, signal: sinal }); }
    catch (e) {
      if (e.name === 'AbortError') throw e;
      if (i >= 2 || !navigator.onLine) throw new Error('Sem conexão com o Google Drive.');
      await new Promise(f => setTimeout(f, 600 * (i + 1))); // tropeço da rede: tenta de novo
    }
  }
  if (r.ok) return r;
  const er = (await r.json().catch(() => ({}))).error || {};
  const motivos = [(er.errors || []).map(e => e.reason), (er.details || []).map(d => d.reason), er.message].flat().join(' ');
  if (r.status === 401) { gravar('nuvemAcesso', null); throw new Error('O acesso ao Google Drive venceu. Toque de novo para entrar.'); }
  if (/accessNotConfigured|SERVICE_DISABLED|has not been used/i.test(motivos)) throw new Error('Falta ativar a “Google Drive API” no projeto do Google.');
  if (/insufficient/i.test(motivos)) { gravar('nuvemAcesso', null); throw new Error('Faltou a permissão para ver os arquivos do Drive. Entre de novo.'); }
  if (/downloadQuota|rateLimit|userRateLimit/i.test(motivos)) throw new Error('O Google Drive limitou os downloads. Tente de novo daqui a pouco.');
  if (r.status === 404) throw new Error('Não achei no Google Drive. Toque em Atualizar para reler a pasta.');
  throw new Error('O Google Drive não respondeu (erro ' + r.status + ').');
}
const pedir = (c, sinal) => responder(c, sinal).then(r => r.json());
async function listar(q, campos = 'id,name,mimeType,size,parents,shortcutDetails') {
  const out = []; let pag = '';
  do {
    const j = await pedir('files?' + new URLSearchParams({ q, fields: `nextPageToken,files(${campos})`, pageSize: '1000', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', ...(pag && { pageToken: pag }) }));
    out.push(...(j.files || [])); pag = j.nextPageToken || '';
  } while (pag);
  return out;
}

/* ---------------- a lista da pasta, guardada no aparelho ---------------- */
let ARQS = null, GRUPOS = null;
const INDICE = './nuvem-indice.json';
async function lerIndice() {
  if (ARQS) return ARQS;
  try { const r = await (await caches.open('palco-nuvem')).match(INDICE); ARQS = r ? await r.json() : []; } catch { ARQS = []; }
  return ARQS;
}
const serve = n => (EXT_AUDIO.test(n) || EXT_MIDI.test(n) || /\.(m4v|mov|3gp|mkv|zip)$/i.test(n)) && !/^\._|\.palco\.zip$/i.test(n);

let lendo = null;
/** relê a pasta inteira, com as subpastas */
export function atualizarNuvem(contar = () => { }) {
  return lendo = lendo || (async () => {
    const antes = new Set((await gruposDaNuvem()).map(g => g.chave));
    const raiz = cfg().pasta.id, out = [], vistas = new Set([raiz]);
    let nivel = [[raiz, '']];
    while (nivel.length) {
      const prox = [];
      for (let i = 0; i < nivel.length; i += 25) {
        const lote = new Map(nivel.slice(i, i + 25));
        const l = await listar(`trashed=false and (${[...lote.keys()].map(id => `'${id}' in parents`).join(' or ')})`);
        for (const f of l) {
          const pai = (f.parents || []).find(p => lote.has(p));
          const base = lote.get(pai ?? raiz) || '', nome = f.name.replace(/\//g, '∕');
          const at = f.mimeType === ATALHO ? f.shortcutDetails || {} : null;
          const id = at ? at.targetId : f.id, tipo = at ? at.targetMimeType : f.mimeType;
          if (!id) continue;
          if (tipo === PASTA) { if (!vistas.has(id)) { vistas.add(id); prox.push([id, base + nome + '/']); } }
          else if (serve(nome) && f.size !== '0') out.push({ id, nome, caminho: base + nome, tam: Number(f.size) || 0 });
        }
        contar(out.length);
      }
      nivel = prox;
    }
    ARQS = out; GRUPOS = null;
    await (await caches.open('palco-nuvem')).put(INDICE, new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } }));
    mudarCfg({ quando: Date.now() });
    return (await gruposDaNuvem()).filter(g => !antes.has(g.chave)).length;
  })().finally(() => { lendo = null; });
}
/** relê sozinho quando já há acesso e a lista tem mais de 10 minutos */
export async function atualizarSePreciso() {
  // pasta grande demora a ser lida: uma vez por dia basta (o botão Atualizar continua valendo)
  const espera = (await lerIndice()).length > 2000 ? 86400000 : 600000;
  if (!nuvemLigada() || !acesso() || !navigator.onLine || Date.now() - (cfg().quando || 0) < espera) return false;
  try { return await atualizarNuvem() > 0; } catch { return false; }
}

/** as músicas da pasta: [{chave, nome, modo, arquivos:[{nome, tipo, nomePista, id, tam}], tam, dir, estilo}] */
export async function gruposDaNuvem() {
  if (!cfg().pasta) return [];
  const arqs = await lerIndice();
  if (GRUPOS) return GRUPOS;
  const um = (a, modo) => ({ nome: agruparArquivos([{ ...a, caminho: a.nome, blob: a }])[0].nome, modo, arquivos: [{ nome: a.nome, blob: a, tipo: modo === 'midi' ? 'midi' : 'mix', nomePista: modo === 'midi' ? 'MIDI' : 'ZIP' }] });
  const sons = [], out = [];
  for (const a of arqs) {
    if (EXT_MIDI.test(a.nome)) out.push(um(a, 'midi'));
    else if (/\.zip$/i.test(a.nome)) out.push(um(a, 'zip'));
    else sons.push({ nome: a.nome, caminho: a.caminho, blob: a });
  }
  out.push(...agruparArquivos(sons));
  const estilos = new Map(ESTILOS.map(e => [semAcento(e), e]));
  const vistos = new Set();
  GRUPOS = out.map(g => {
    const l = g.arquivos.map(a => ({ nome: a.nome, tipo: a.tipo, nomePista: a.nomePista, id: a.blob.id, tam: a.blob.tam }));
    const pastas = g.arquivos[0].blob.caminho.split('/').slice(0, -1).filter((p, i, t) => p !== t[i - 1]);
    return {
      chave: l.map(a => a.id).sort()[0], nome: g.nome, arquivos: l, tam: l.reduce((s, a) => s + a.tam, 0),
      modo: g.modo === 'ia' ? 'unico' : g.modo, // toca na hora; para separar com IA, a pessoa escolhe depois
      dir: (l.length > 1 && limparNome(pastas[pastas.length - 1] || '') === g.nome ? pastas.slice(0, -1) : pastas).join(' › '), estilo: pastas.map(p => estilos.get(semAcento(p).trim())).find(Boolean) || '',
      nomeBusca: semAcento(g.nome), pastas: pastas.join(' '),
    };
  }).sort((a, b) => a.dir.length - b.dir.length || (a.chave < b.chave ? -1 : 1))
    .filter(g => { // o mesmo arquivo copiado em duas pastas aparece uma vez só
      if (g.arquivos.length > 1 || !g.tam) return true;
      const k = g.nomeBusca + '|' + g.modo + '|' + g.tam;
      return !vistos.has(k) && !!vistos.add(k);
    });
  classificar(GRUPOS); // cantor, título e estilo pelo nome e pela pasta
  for (const g of GRUPOS) { g.nomeArtista = g.nomeBusca + ' ' + semAcento(g.artista); g.busca = semAcento(`${g.nome} ${g.artista} ${g.grupo} ${g.pastas}`); g.letra = letraDe(g.titulo); }
  GRUPOS.sort((a, b) => (a.letra === '#') - (b.letra === '#') || ORDEM.compare(a.titulo, b.titulo) || ORDEM.compare(a.artista, b.artista));
  return GRUPOS;
}
const ORDEM = new Intl.Collator('pt', { ignorePunctuation: true, numeric: true });
/** a letra inicial, para o índice de A a Z */
const letraDe = s => { const c = semAcento(s).replace(/^[^a-z0-9]+/, '')[0] || '#'; return /[a-z]/.test(c) ? c.toUpperCase() : '#'; };

/** os cantores de uma lista de músicas, em ordem alfabética: [{nome, n, letra, grupos}] */
function cantoresDe(l) {
  const m = new Map();
  for (const g of l) if (g.artista) {
    if (!m.has(g.artista)) m.set(g.artista, { nome: g.artista, n: 0, letra: letraDe(g.artista), estilos: {} });
    const a = m.get(g.artista); a.n++; a.estilos[g.grupo] = (a.estilos[g.grupo] || 0) + 1;
  }
  return [...m.values()].sort((a, b) => (a.letra === '#') - (b.letra === '#') || ORDEM.compare(a.nome, b.nome));
}
let CANTORES = null, CANTORES_DE = null;
async function cantores() { const g = await gruposDaNuvem(); if (CANTORES_DE !== g) { CANTORES = cantoresDe(g); CANTORES_DE = g; } return CANTORES; }
/** cantores da nuvem com esse texto no nome */
export async function artistasNaNuvem(texto) {
  const t = semAcento(texto).split(/[^a-z0-9]+/).filter(Boolean);
  return t.length && t.join('').length > 1 ? (await cantores()).filter(a => { const n = semAcento(a.nome); return t.every(x => n.includes(x)); }) : [];
}
/** “A - B”: quem é o cantor? O nome que se repete em mais músicas da pasta; no empate, o primeiro */
export async function separarNome(nome) {
  const s = nome.split(/\s+[-–—]\s+/).map(x => x.trim()).filter(Boolean);
  if (s.length < 2) return null;
  const [a, b] = s.slice(0, 2).map(semAcento);
  let na = 0, nb = 0;
  for (const g of await gruposDaNuvem()) { const t = g.nomeBusca.split(/\s+[-–—]\s+/); if (t.includes(a)) na++; if (t.includes(b)) nb++; }
  return nb > na ? { titulo: s[0], artista: s[1] } : { titulo: s[1], artista: s[0] };
}
export async function buscarNaNuvem(texto) {
  const t = semAcento(texto).split(/[^a-z0-9]+/).filter(Boolean);
  if (!t.length) return [];
  // primeiro o que tem o texto no nome, com as gravações antes dos MIDIs
  const nota = g => (t.every(x => g.nomeArtista.includes(x)) ? 0 : 4) + (g.modo === 'midi' ? 2 : 0) + (g.nomeBusca.startsWith(t.join(' ')) ? 0 : 1);
  return (await gruposDaNuvem()).filter(g => t.every(x => g.busca.includes(x))).map(g => [nota(g), g]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}

/** baixa os arquivos da música; devolve [{nome, tipo, nomePista, blob}] */
export async function baixarGrupo(g, { sinal, progresso = () => { } } = {}) {
  await garantirAcesso();
  const out = []; let feito = 0;
  for (const a of g.arquivos) {
    const r = await responder(`files/${encodeURIComponent(a.id)}?alt=media&supportsAllDrives=true`, sinal);
    const partes = [], leitor = r.body.getReader();
    for (;;) {
      let p;
      try { p = await leitor.read(); } catch (e) { if (e.name === 'AbortError') throw e; throw new Error('A internet caiu no meio do download.'); }
      if (p.done) break;
      partes.push(p.value); feito += p.value.length; progresso(feito, Math.max(g.tam, feito));
    }
    out.push({ nome: a.nome, tipo: a.tipo, nomePista: a.nomePista, blob: new Blob(partes) });
  }
  return out;
}

/* ---------------- partes da tela ---------------- */
const mb = b => b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1000)) + ' KB';
const formato = g => g.modo === 'midi' ? 'MIDI' : g.modo === 'zip' ? 'ZIP' : g.arquivos.length > 1 ? `VS · ${g.arquivos.length} pistas` : g.arquivos[0].nome.split('.').pop().toUpperCase();
const nMusicas = n => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'música' : 'músicas'}`;
const linhaPasta = (href, nome, sub) => `<li class="item-linha"><a class="item" href="${href}">${capaHtml({ titulo: nome })}<span class="item-txt"><b>${esc(nome)}</b><small>${esc(sub)}</small></span><i class="seta" aria-hidden="true">›</i></a></li>`;
const estiloDe = a => Object.entries(a.estilos).sort((x, y) => y[1] - x[1])[0][0];
export const linhaArtista = a => linhaPasta('#/nuvem/artista/' + encodeURIComponent(a.nome), a.nome, `Artista · ${nMusicas(a.n)}${ULTIMOS.includes(estiloDe(a)) ? '' : ' · ' + estiloDe(a)}`);
export const itemNuvem = (g, attr, botao = '') => `<li class="item-linha"><button class="item" ${attr}>${capaHtml({ titulo: g.titulo })}
  <span class="item-txt"><b>${esc(g.titulo)}</b><small>${g.artista ? esc(g.artista) + ' · ' : ''}${formato(g)}${g.tam ? ' · ' + mb(g.tam) : ''}${g.modo === 'unico' && g.tam && g.tam < 1e5 ? ' · parece incompleto' : ''}${g.dir ? ' · ' + esc(g.dir.split(' › ').pop()) : ''}</small></span></button>${botao}</li>`;
export const conviteNuvem = () => `<a class="vs-convite" href="#/nuvem"><span class="vs-ico">${ico('nuvem')}</span><span class="vs-txt"><b>Minha nuvem</b><small>${nuvemLigada() ? 'Suas músicas no Google Drive' : 'Ligar uma pasta do Google Drive'}</small></span><i>›</i></a>`;

/* ---------------- baixar várias ---------------- */
const BAIXA = { rodando: false, n: 0, de: 0, nome: '', parar: null, aoMudar: null };
export const baixandoNuvem = () => BAIXA.rodando;
async function baixarVarias(lista, trazer, aviso) {
  Object.assign(BAIXA, { rodando: true, n: 0, de: lista.length, parar: new AbortController() });
  let prontas = 0; const erros = [];
  try {
    for (const g of lista) {
      BAIXA.n++; BAIXA.nome = g.nome; if (BAIXA.aoMudar) BAIXA.aoMudar();
      try { await trazer(g, { sinal: BAIXA.parar.signal }); prontas++; }
      catch (e) {
        if (e.name === 'AbortError') break;
        erros.push(`“${g.nome}”: ${e.message}`);
        if (e.name === 'QuotaExceededError' || /venceu|Sem conexão|limitou|janela/.test(e.message)) break;
      }
      if (BAIXA.parar.signal.aborted) break;
    }
  } finally { BAIXA.rodando = false; if (BAIXA.aoMudar) BAIXA.aoMudar(true); }
  aviso(`${prontas || !erros.length ? `${prontas} ${prontas === 1 ? 'música baixada' : 'músicas baixadas'}.` : 'Não deu para baixar.'}${erros.length ? ' ' + erros.slice(0, 2).join(' · ') : ''}`, erros.length ? 7000 : 3000);
}

/* ---------------- tela Minha nuvem ---------------- */
const SEM_ARTISTA = '~';
const VISTAS = new Map(); // busca, letra e rolagem de cada lista, para voltar ao mesmo lugar
let ANTES = ''; // a tela de onde a pessoa veio
addEventListener('hashchange', e => { ANTES = new URL(e.oldURL).hash || '#/'; });
const MUITAS = 300; // acima disso não oferece “baixar todas”: encheria o aparelho
export async function telaNuvem({ tela, aviso, confirmar, trazer, abrir }) {
  const $ = s => tela.querySelector(s);
  const aqui = location.hash, [, tipo = 'musicas', cru = ''] = aqui.slice(2).split('/'), pasta = cru ? decodeURIComponent(cru) : '';
  const v = VISTAS.get(aqui) || {};
  let busca = v.busca || '', letra = v.letra || '', mostrar = v.mostrar || 60, ocupada = '', erro = '', pastas = null, viva = true;
  const nomePasta = pasta === SEM_ARTISTA ? 'Sem artista' : pasta;
  const volta = !pasta ? '#/biblioteca' : ANTES !== aqui && /^#\/(?:nuvem|$)/.test(ANTES) ? ANTES : v.volta || `#/nuvem/${tipo}s`;
  prepararNuvem();

  const passos = () => `<div class="nuvem-cartao"><h2>Ligar o Google Drive</h2>
    <p>É uma vez só, no computador, com o projeto <b>Palco</b> que você já tem no Google.</p>
    <ol class="passos">
      <li>Abra a <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener">Google Drive API ↗</a>, confira se o projeto <b>Palco</b> está no alto e toque em <b>Ativar</b>.</li>
      <li>Em <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener">Google Auth Platform ↗</a>, toque em <b>Começar</b>: nome <b>Palco</b>, seu e-mail e público <b>Externo</b>.</li>
      <li>Em <a href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noopener">Público-alvo ↗</a>, em <b>Usuários de teste</b>, adicione o e-mail da conta onde está a pasta.</li>
      <li>Em <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener">Clientes ↗</a>, crie um cliente do tipo <b>Aplicativo da Web</b>. Em <b>Origens JavaScript autorizadas</b>, ponha <b class="copiavel">${esc(location.origin)}</b>.</li>
      <li>Copie o <b>ID do cliente</b> e cole aqui.</li>
    </ol>
    <input class="campo" id="ncli" autocomplete="off" spellcheck="false" placeholder="…apps.googleusercontent.com" aria-label="ID do cliente" value="${esc(cfg().cliente || '')}">
    <p class="ajuda">Cole só o ID do cliente. A “chave secreta” não é usada no Palco: não cole aqui.</p>
    <button class="bt bt-pri" data-nv="cliente">Continuar</button></div>`;
  const comEntrar = () => `<div class="nuvem-cartao"><h2>Entrar com o Google</h2>
    <p>Use a conta onde está a pasta das músicas. O Palco só lê os arquivos: não muda nem apaga nada no seu Drive.</p>
    <button class="bt bt-pri bt-grande" data-nv="entrar" ${ocupada ? 'disabled' : ''}>${ocupada || 'Entrar com o Google'}</button>
    <p class="ajuda">Se aparecer “O Google não verificou este app”, é porque o Palco é seu e não passou pela análise do Google: toque em <b>Continuar</b>.</p>
    ${cfg().cliente ? '<button class="link" data-nv="trocar-cliente">Trocar o ID do cliente</button>' : ''}</div>`;
  const comPasta = () => `<div class="nuvem-cartao"><h2>Qual é a pasta das músicas?</h2>
    ${pastas == null ? `<p class="ajuda">${ocupada || 'Procurando as suas pastas…'}</p>` : `
      ${pastas.length ? `<div class="menu nuvem-pastas">${pastas.map(p => `<button class="mi" data-nv="pasta" data-id="${esc(p.id)}" data-nome="${esc(p.name)}">📁 ${esc(p.name)}</button>`).join('')}</div>` : erro ? '' : `<p>Não achei nenhuma pasta. Crie no Drive uma pasta chamada <b>${NOME_PASTA}</b> e toque em Procurar de novo.</p>`}
      <button class="bt" data-nv="procurar">Procurar de novo</button>
      <p class="ajuda">Se ela não está na lista, cole o link da pasta:</p>
      <div class="busca"><input class="campo" id="nlink" placeholder="https://drive.google.com/drive/folders/…" aria-label="Link da pasta"><button class="bt" data-nv="link">Usar</button></div>`}</div>`;

  const pintarBaixa = () => {
    const el = $('#nv-baixa'); if (!el) return;
    el.innerHTML = !BAIXA.rodando ? '' : `<div class="fila-atual"><div><b>Baixando “${esc(BAIXA.nome)}”</b><small>Música ${BAIXA.n} de ${BAIXA.de}</small></div>
      <div class="progresso"><i style="width:${((BAIXA.n - 1) / BAIXA.de * 100).toFixed(0)}%"></i></div><button class="bt bt-peq" data-nv="parar">Parar</button></div>`;
  };
  const noApp = async () => new Map((await musicas.todas()).filter(m => m.nuvem && m.pistas.length).map(m => [m.nuvem, m]));
  const naPasta = g => !pasta || (tipo === 'estilo' ? g.grupo === pasta : pasta === SEM_ARTISTA ? !g.artista : g.artista === pasta);
  const filtrados = async () => (await (busca.trim() ? buscarNaNuvem(busca) : gruposDaNuvem())).filter(naPasta);
  /** o que a lista mostra: {pastas: [html], titulo, musicas, letras} */
  const conteudo = async () => {
    const t = busca.trim(), l = await filtrados(), daLetra = x => !letra || x.letra === letra;
    const azDe = (...ls) => [...new Set(ls.flat().map(x => x.letra))].sort((a, b) => (a === '#') - (b === '#') || (a < b ? -1 : 1));
    if (tipo === 'artistas') {
      const c = t ? await artistasNaNuvem(t) : await cantores(), sem = t ? 0 : l.filter(g => !g.artista).length;
      return { linhas: [...c.filter(daLetra).map(a => () => linhaArtista(a)), ...(sem && !letra ? [() => linhaPasta('#/nuvem/artista/' + SEM_ARTISTA, 'Sem artista', nMusicas(sem) + ' em que o nome do arquivo não diz quem canta')] : [])], musicas: [], az: azDe(c), conta: `${c.length.toLocaleString('pt-BR')} ${c.length === 1 ? 'artista' : 'artistas'}` };
    }
    if (tipo === 'estilos') {
      const m = new Map();
      for (const g of await gruposDaNuvem()) { if (!m.has(g.grupo)) m.set(g.grupo, [0, new Set()]); const x = m.get(g.grupo); x[0]++; if (g.artista) x[1].add(g.artista); }
      const e = [...m].filter(([n]) => semAcento(n).includes(semAcento(t))).sort((a, b) => ULTIMOS.indexOf(a[0]) - ULTIMOS.indexOf(b[0]) || ORDEM.compare(a[0], b[0]));
      return { linhas: e.map(([n, [q, a]]) => () => linhaPasta('#/nuvem/estilo/' + encodeURIComponent(n), n, nMusicas(q) + (a.size ? ` · ${a.size} ${a.size === 1 ? 'artista' : 'artistas'}` : ''))), musicas: [], az: [], conta: `${e.length} ${e.length === 1 ? 'estilo' : 'estilos'}` };
    }
    const c = tipo === 'estilo' ? cantoresDe(l) : t && !pasta ? (await artistasNaNuvem(t)).slice(0, 5) : [];
    const soltas = tipo === 'estilo' && !t ? l.filter(g => !g.artista) : l; // no estilo, as músicas ficam dentro de cada artista
    return { linhas: c.filter(daLetra).map(a => () => linhaArtista(a)), musicas: soltas.filter(daLetra), todas: l, az: azDe(c, soltas), conta: nMusicas(l.length), titulo: c.length ? (tipo === 'estilo' && !t ? 'Sem artista' : 'Músicas') : '' };
  };
  const pintarLista = async () => {
    const [ct, todos, tem] = await Promise.all([conteudo(), gruposDaNuvem(), noApp()]);
    const el = $('#nv-lista'); if (!el || !viva) return;
    const l = ct.musicas, base = ct.todas || [], faltam = base.filter(g => !tem.has(g.chave));
    const az = $('#nv-az'); if (az) az.innerHTML = ct.az.length > 5 && (letra || ct.linhas.length + l.length > 30) ? ct.az.map(x => `<button class="${x === letra ? 'on' : ''}" data-nv="letra" data-l="${x}" aria-label="${x === '#' ? 'Números' : 'Letra ' + x}">${x}</button>`).join('') : '';
    const musicaHtml = g => itemNuvem(g, `data-nv="tocar" data-id="${esc(g.chave)}"`, tem.has(g.chave) ? '<span class="vs-ok" aria-label="Já está no aparelho">✓</span>'
      : `<button class="bt-incluir" data-nv="baixar" data-id="${esc(g.chave)}" aria-label="Baixar ${esc(g.titulo)}">${ico('baixar')}</button>`);
    const linhas = [...ct.linhas, ...(l.length && ct.titulo ? [() => `<li class="sec">${ct.titulo}</li>`] : []), ...l.map(g => () => musicaHtml(g))];
    const baixadas = base.length - faltam.length;
    el.innerHTML = !todos.length && ocupada ? '<div class="vazio"><p>Lendo a sua pasta. Com milhares de músicas, leva um minuto ou dois.</p></div>' : !todos.length ? `<div class="vazio"><p>A pasta ainda não tem músicas. Ponha os arquivos nela pelo Google Drive e toque em <b>Atualizar</b>.</p></div>`
      : `<div class="nuvem-conta"><span>${ct.conta}${baixadas ? ` · ${baixadas} no aparelho` : ''}</span>
          ${faltam.length > MUITAS ? '<small>Toque para baixar e tocar</small>' : faltam.length && !BAIXA.rodando ? `<button class="bt bt-peq" data-nv="todas">${ico('baixar')} Baixar ${faltam.length === 1 ? 'a que falta' : `as ${faltam.length}`} · ${mb(faltam.reduce((s, g) => s + g.tam, 0))}</button>` : ''}</div>
        <ul class="lista">${linhas.slice(0, mostrar).map(f => f()).join('') || '<li class="vazio-li">Nada com esse nome aqui.</li>'}</ul>
        ${linhas.length > mostrar ? `<button class="bt" data-nv="mais">Mostrar mais ${Math.min(100, linhas.length - mostrar)}</button>` : ''}`;
  };
  const quando = () => { const q = cfg().quando; if (!q) return 'Pasta ainda não lida'; const d = new Date(q); return `Lida ${d.toDateString() === new Date().toDateString() ? 'hoje' : 'em ' + d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`; };
  const pintarEstado = () => { const el = $('#nv-estado'); if (el) el.innerHTML = `<span>📁 ${esc(cfg().pasta.nome)} · ${esc(ocupada || quando())}</span><button class="bt bt-peq" data-nv="atualizar" ${ocupada ? 'disabled' : ''}>Atualizar</button>`; };
  const pintar = async () => {
    if (!viva) return;
    tela.innerHTML = `<header class="topo topo-form"><a class="bt-ic" href="${esc(volta)}" aria-label="Voltar">‹</a><h1>${esc(pasta && nuvemLigada() ? nomePasta : 'Minha nuvem')}</h1></header>
      ${erro ? `<p class="nuvem-erro" role="alert">${esc(erro)}</p>` : ''}
      ${!cliente() ? passos() : nuvemLigada() ? `
        ${pasta ? '' : `<div class="nuvem-estado" id="nv-estado"></div>
        <nav class="p-abas nuvem-abas" aria-label="Ver por">${[['musicas', 'Músicas', '#/nuvem'], ['artistas', 'Artistas', '#/nuvem/artistas'], ['estilos', 'Estilos', '#/nuvem/estilos']].map(([t, n, h]) => `<a href="${h}" class="${t === tipo ? 'on' : ''}"${t === tipo ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`}
        <div class="busca"><input type="search" id="nq" placeholder="${pasta ? 'Procurar em ' + esc(nomePasta) : tipo === 'artistas' ? 'Procurar artista' : tipo === 'estilos' ? 'Procurar estilo' : 'Procurar música ou artista'}" aria-label="Procurar" autocomplete="off" value="${esc(busca)}"></div>
        <div class="nuvem-az" id="nv-az"></div>
        <div id="nv-baixa"></div><div id="nv-lista"></div>
        ${pasta ? '' : `<details class="nuvem-dicas"><summary>Como alimentar e organizar a pasta</summary>
          <ul><li><b>Uma música:</b> <span class="copiavel">Cantor - Música.mp3</span>. Com o nome assim, o app costuma achar também a letra. Vale MP3, WAV, MP4, MIDI e outros.</li>
          <li><b>VS:</b> uma subpasta com o nome da música e dentro Bateria.wav, Baixo.wav, Voz.wav… Um ZIP por música também vale.</li>
          <li><b>Estilos:</b> subpastas como Gospel, Samba ou Sertanejo viram o estilo da música no app. Sem a pasta, o app descobre o estilo pelo cantor, quando o nome do arquivo diz quem é.</li>
          <li>Depois de pôr músicas novas, toque em <b>Atualizar</b>.</li></ul></details>
        <div class="linha-bts"><button class="bt bt-peq" data-nv="trocar-pasta">Trocar a pasta</button><button class="bt bt-peq" data-nv="sair">Sair da conta</button></div>`}`
        : acesso() ? comPasta() : comEntrar()}`;
    if (nuvemLigada()) { pintarEstado(); pintarBaixa(); await pintarLista(); }
  };

  const fazer = async (texto, fn) => {
    ocupada = texto; erro = ''; await pintar();
    try { await fn(); } catch (e) { erro = e.message; }
    ocupada = ''; await pintar();
  };
  const reler = async () => {
    const primeira = !cfg().quando;
    const novas = await atualizarNuvem(n => { ocupada = `lendo… ${n} arquivos`; pintarEstado(); });
    if (!primeira) aviso(novas ? `${novas} ${novas === 1 ? 'música nova' : 'músicas novas'} na nuvem.` : 'Nada novo na pasta.');
  };
  const usarPasta = p => { mudarCfg({ pasta: p, quando: 0 }); ARQS = []; GRUPOS = null; return fazer('lendo a pasta…', reler); };
  const procurar = async () => {
    pastas = null; await pintar();
    await garantirAcesso();
    const [raiz, palco] = await Promise.all([
      listar(`mimeType='${PASTA}' and trashed=false and 'root' in parents`, 'id,name'),
      listar(`mimeType='${PASTA}' and trashed=false and name contains 'Palco'`, 'id,name')]);
    const certa = [...palco, ...raiz].find(p => semAcento(p.name).trim() === semAcento(NOME_PASTA));
    const l = new Map([...(certa ? [certa] : []), ...palco, ...raiz.sort((a, b) => a.name.localeCompare(b.name, 'pt'))].map(p => [p.id, p]));
    pastas = [...l.values()].slice(0, 80);
  };

  BAIXA.aoMudar = () => { pintarBaixa(); pintarLista(); };
  tela.oninput = e => { if (e.target.id === 'nq') { busca = e.target.value; letra = ''; mostrar = 60; pintarLista(); } };
  tela.onclick = async e => {
    const b = e.target.closest('[data-nv]'); if (!b) return;
    const a = b.dataset.nv, g = b.dataset.id && a !== 'pasta' ? (await gruposDaNuvem()).find(x => x.chave === b.dataset.id) : null;
    if (a === 'cliente') {
      const v = $('#ncli').value.trim();
      if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(v)) { aviso(/^GOCSPX/.test(v) ? 'Essa é a chave secreta. Apague e cole o ID do cliente.' : 'O ID do cliente termina em .apps.googleusercontent.com.', 5000); return; }
      mudarCfg({ cliente: v }); prepararNuvem(); erro = ''; pintar();
    } else if (a === 'trocar-cliente') { const v = cfg().cliente; gravar('nuvem', null); await pintar(); const i = $('#ncli'); if (i) i.value = v || ''; }
    else if (a === 'entrar') {
      b.disabled = true; b.textContent = 'Esperando o Google…'; erro = '';
      try { await garantirAcesso(); await procurar(); } catch (x) { erro = x.message; pastas = pastas || []; }
      pintar();
    } else if (a === 'procurar') { erro = ''; try { await procurar(); } catch (x) { erro = x.message; pastas = pastas || []; } pintar(); }
    else if (a === 'pasta') usarPasta({ id: b.dataset.id, nome: b.dataset.nome });
    else if (a === 'link') {
      const id = ($('#nlink').value.match(/folders\/([\w-]{10,})/) || $('#nlink').value.match(/[?&]id=([\w-]{10,})/) || [])[1];
      if (!id) { aviso('Cole o link de uma pasta do Google Drive.', 3500); return; }
      let p; try { p = await pedir(`files/${id}?fields=id,name,mimeType&supportsAllDrives=true`); } catch (x) { aviso(x.message, 4500); return; }
      if (p.mimeType !== PASTA) { aviso('Esse link não é de uma pasta.', 3500); return; }
      usarPasta({ id: p.id, nome: p.name });
    } else if (a === 'atualizar') { try { await garantirAcesso(); } catch (x) { erro = x.message; pintar(); return; } fazer('lendo a pasta…', reler); }
    else if (a === 'mais') { mostrar += 100; pintarLista(); }
    else if (a === 'letra') { letra = letra === b.dataset.l ? '' : b.dataset.l; mostrar = 60; pintarLista(); }
    else if (a === 'parar') BAIXA.parar.abort();
    else if (a === 'trocar-pasta') {
      try { await garantirAcesso(); } catch (x) { erro = x.message; pintar(); return; }
      const antiga = cfg().pasta;
      mudarCfg({ pasta: null });
      try { erro = ''; await procurar(); } catch (x) { erro = x.message; mudarCfg({ pasta: antiga }); }
      pintar();
    } else if (a === 'sair') { if (await confirmar('Sair do Google Drive neste aparelho? As músicas já baixadas continuam no app.', 'Sair')) { sair(); pastas = null; erro = ''; prepararNuvem(); pintar(); } }
    else if (BAIXA.rodando && (a === 'baixar' || a === 'todas')) aviso('Espere o download atual terminar.');
    else if (a === 'todas') {
      const tem = await noApp(), l = (await filtrados()).filter(x => !tem.has(x.chave));
      if (!await confirmar(`Baixar ${l.length} ${l.length === 1 ? 'música' : 'músicas'} (${mb(l.reduce((s, x) => s + x.tam, 0))}) para tocar sem internet? Melhor no Wi-Fi.`, 'Baixar')) return;
      try { await garantirAcesso(); } catch (x) { aviso(x.message, 4500); return; }
      baixarVarias(l, trazer, aviso);
    } else if (a === 'baixar' && g) baixarVarias([g], trazer, aviso);
    else if (a === 'tocar' && g) abrir(g);
  };
  await pintar();
  scrollTo(0, v.y || 0);
  if (cliente() && acesso() && !nuvemLigada()) procurar().catch(x => { erro = x.message; pastas = []; }).then(pintar);
  else atualizarSePreciso().then(m => { if (m && viva) { pintarEstado(); pintarLista(); } });
  const rolou = () => { y = scrollY; }; let y = v.y || 0;
  addEventListener('scroll', rolou, { passive: true });
  return () => { viva = false; BAIXA.aoMudar = null; removeEventListener('scroll', rolou); VISTAS.set(aqui, { busca, letra, mostrar, y, volta }); };
}
