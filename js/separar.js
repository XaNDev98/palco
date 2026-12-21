/* Palco — separação por IA (lado da página): decodifica, manda ao worker e guarda as pistas. */
import { codificar } from './codificar.js';
import { audios } from './db.js';

const SR = 44100;
const NOMES = { bateria: ['Bateria', 'bateria'], baixo: ['Baixo', 'baixo'], outros: ['Harmonia (violão, teclado…)', 'resto'], voz: ['Voz guia', 'voz'] };

/** decodifica qualquer áudio em estéreo 44,1 kHz */
export async function decodificar44(blob) {
  const ab = await blob.arrayBuffer();
  const ctx = new OfflineAudioContext(2, 1, SR);
  const b = await ctx.decodeAudioData(ab);
  const L = b.getChannelData(0);
  const R = b.numberOfChannels > 1 ? b.getChannelData(1) : L;
  return { L: L.slice(), R: R.slice(), dur: b.duration };
}

/**
 * Separa o arquivo em 4 pistas e guarda cada uma no banco.
 * eventos: {status(texto), download(feito,total), progresso(feito,total,resta,provedor)}
 * Devolve [{id, nome, tipo, audio}]
 */
export function separarArquivo(blob, eventos = {}) {
  let worker = null, rejeitar = null, cancelado = false;
  const promessa = (async () => {
    eventos.status && eventos.status('Lendo o áudio…');
    const { L, R } = await decodificar44(blob);
    if (cancelado) throw new Error('Cancelado.');
    worker = new Worker(new URL('./separar-worker.js', import.meta.url), { type: 'module' });
    const res = await new Promise((ok, erro) => {
      rejeitar = erro;
      worker.onmessage = e => {
        const m = e.data;
        if (m.type === 'status') eventos.status && eventos.status(m.texto);
        else if (m.type === 'download') eventos.download && eventos.download(m.feito, m.total);
        else if (m.type === 'progresso') eventos.progresso && eventos.progresso(m.feito, m.total, m.resta, m.provedor);
        else if (m.type === 'pronto') ok(m);
        else if (m.type === 'erro') erro(new Error(m.texto));
      };
      worker.onerror = e => erro(new Error(e.message || 'Falha no processo de separação.'));
      worker.postMessage({ type: 'separar', L, R }, [L.buffer, R.buffer]);
    });
    worker.terminate(); worker = null;
    const pistas = [];
    // ordem no mixer: voz, bateria, baixo, harmonia
    const ordem = ['voz', 'bateria', 'baixo', 'outros'];
    for (const f of ordem) {
      const i = res.fontes.indexOf(f);
      const [l, r] = res.pistas[i];
      eventos.status && eventos.status(`Guardando a pista ${NOMES[f][0].toLowerCase()}…`);
      const b = await codificar(l, r, SR);
      const audio = await audios.salvar(b);
      pistas.push({ id: 'p' + f, nome: NOMES[f][0], tipo: NOMES[f][1], audio });
    }
    return pistas;
  })();
  return { promessa, cancelar: () => { cancelado = true; if (worker) { worker.terminate(); worker = null; } if (rejeitar) rejeitar(new Error('Cancelado.')); } };
}

/** baixa o modelo antes (para separar depois sem internet) */
export function baixarModelo(aoProgresso) {
  return new Promise((ok, erro) => {
    const w = new Worker(new URL('./separar-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = e => {
      const m = e.data;
      if (m.type === 'download') aoProgresso && aoProgresso(m.feito, m.total);
      else if (m.type === 'baixado') { w.terminate(); ok(); }
      else if (m.type === 'erro') { w.terminate(); erro(new Error(m.texto)); }
    };
    w.postMessage({ type: 'baixar' });
  });
}

export async function modeloNoAparelho() {
  try {
    caches.delete('palco-modelo-v1');
    const c = await caches.open('palco-modelo-v2');
    return !!(await c.match('https://huggingface.co/Ghilda/htdemucs-onnx/resolve/main/htdemucs.onnx'));
  } catch { return false; }
}
