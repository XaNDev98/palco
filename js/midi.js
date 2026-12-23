/* Palco — MIDI (lado da página): o arquivo é guardado pequeno; na primeira vez que a música abre,
   cada instrumento vira uma pista de áudio e a música passa a funcionar como qualquer VS. */
import { musicas, audios, uid } from './db.js';
import { codificar } from './codificar.js';
import { escreverLRC, ordemPista } from './musica.js';
import { volumeDo } from './catalogo.js';

export const EXT_MIDI = /\.(mid|midi|kar|rmi)$/i;
export const ehMidi = m => !!(m && m.pistas && m.pistas.length === 1 && m.pistas[0].tipo === 'midi');

const novoWorker = () => new Worker(new URL('./midi-worker.js', import.meta.url), { type: 'module' });

/* ---------- leitura (na hora de importar) ---------- */
let leitor = null, pedidos = new Map(), nPedido = 0;
export async function lerMidi(blob) {
  if (!leitor) {
    leitor = novoWorker();
    leitor.onmessage = e => { const p = pedidos.get(e.data.n); if (!p) return; pedidos.delete(e.data.n); if (e.data.type === 'erro') p.erro(new Error('não é um MIDI válido')); else p.ok(e.data); };
    leitor.onerror = () => { for (const p of pedidos.values()) p.erro(new Error('não deu para abrir o leitor de MIDI')); pedidos.clear(); leitor = null; };
  }
  const dados = await blob.arrayBuffer(), n = ++nPedido;
  return new Promise((ok, erro) => { pedidos.set(n, { ok, erro }); leitor.postMessage({ type: 'ler', n, dados }, [dados]); });
}
export function fecharLeitor() { if (leitor && !pedidos.size) { leitor.terminate(); leitor = null; } }

/** põe o MIDI na música: a letra de dentro do arquivo já vem no tempo certo */
export async function porMidi(m, blob, info, nova) {
  const audio = await audios.salvar(blob);
  m.pistas = [{ id: uid('p'), nome: 'MIDI', tipo: 'midi', audio }];
  m.medida = { de: audio, dur: info.dur };
  if (info.linhas.length) { m.lrc = escreverLRC(info.linhas); m.letra = info.linhas.map(l => l.txt).join('\n'); }
  else if (nova) m.lrc = ''; // a letra da internet segue a gravação original, não este MIDI: fica sem tempo
  if (!m.bpm) m.bpm = info.bpm;
}

/* ---------- gravação das pistas ---------- */
const andando = new Map(); // id da música -> {promessa, ouvintes}
export const preparandoMidi = () => andando.size > 0;
let trabalho = Promise.resolve();
const celular = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

function gravarPistas(blob, eventos) {
  return new Promise((ok, erro) => {
    const w = novoWorker(), salvas = [];
    let guardando = Promise.resolve();
    const falhar = async e => { w.terminate(); await guardando.catch(() => { }); for (const p of salvas) await audios.apagar(p.audio); erro(e); };
    w.onerror = e => falhar(new Error(e.message || 'Falha ao preparar o MIDI.'));
    w.onmessage = e => {
      const m = e.data;
      if (m.type === 'status') eventos(m.texto, 0);
      else if (m.type === 'download') eventos(`Baixando os sons dos instrumentos (só na primeira vez): ${(m.feito / 1048576).toFixed(0)} de ${(m.total / 1048576).toFixed(0)} MB`, m.feito / m.total);
      else if (m.type === 'progresso') eventos(`Preparando os instrumentos: ${m.nome.toLowerCase()}…`, m.feito / m.total);
      else if (m.type === 'pista') guardando = guardando.then(async () => {
        const audio = await audios.salvar(await codificar(m.L, m.R, 44100, 96000));
        salvas.push({ id: uid('p'), nome: m.nome, tipo: m.tipo, audio });
      });
      else if (m.type === 'pronto') { w.terminate(); guardando.then(() => ok({ pistas: salvas.sort((a, b) => ordemPista(a.tipo) - ordemPista(b.tipo)), pico: m.pico }), falhar); }
      else if (m.type === 'erro') falhar(new Error(m.texto));
    };
    blob.arrayBuffer().then(dados => w.postMessage({ type: 'gravar', dados, max: celular ? 6 : 8 }, [dados]), falhar);
  });
}

/** transforma o MIDI da música em pistas; devolve a música atualizada. Uma por vez; pedidos repetidos se juntam. */
export function prepararMidi(id, aoAndar) {
  let a = andando.get(id);
  if (!a) {
    a = { ouvintes: new Set() };
    a.promessa = trabalho.then(async () => {
      const m = await musicas.pegar(id);
      if (!ehMidi(m)) return m;
      const origem = m.pistas[0].audio, blob = await audios.pegar(origem);
      if (!blob) throw new Error('O arquivo MIDI não está mais no aparelho.');
      const { pistas, pico } = await gravarPistas(blob, (t, f) => { for (const o of a.ouvintes) o(t, f); });
      const agora = await musicas.pegar(id);
      if (!ehMidi(agora) || agora.pistas[0].audio !== origem) { for (const p of pistas) await audios.apagar(p.audio); return agora; } // trocada ou apagada no meio
      agora.pistas = pistas; agora.origem = 'midi'; delete agora.medida;
      // MIDIs saem muito altos ou baixos: o volume inicial deixa a soma perto do máximo sem estourar
      const v = volumeDo(Math.min(1, Math.max(0.2, 0.95 / (pico || 1))));
      agora.volBase = Object.fromEntries(pistas.map(p => [p.id, v]));
      agora.ajustes = Object.assign({}, agora.ajustes, { vol: { ...agora.volBase }, mudo: {}, solo: {} });
      await musicas.salvar(agora);
      await audios.apagar(origem);
      return agora;
    });
    trabalho = a.promessa.catch(() => { });
    andando.set(id, a);
    const fim = () => andando.delete(id);
    a.promessa.then(fim, fim);
  }
  if (aoAndar) a.ouvintes.add(aoAndar);
  return a.promessa;
}
