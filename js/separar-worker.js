/*
 * Palco — separação de um áudio em 4 pistas (bateria, baixo, outros, voz)
 * com o modelo aberto HT-Demucs v4 (Meta, licença MIT), exportado para ONNX
 * para rodar no navegador (build do YouStem, licença MIT), no próprio aparelho
 * com o ONNX Runtime Web (WebGPU ou WebAssembly).
 *
 * O modelo recebe o áudio e o espectrograma (STFT) e devolve os dois ramos do
 * HT-Demucs: o de frequência (espectrograma por fonte) e o de tempo (onda por
 * fonte). Aqui fazemos o STFT, o STFT inverso e a soma, como no Demucs:
 * n_fft 4096, hop 1024, janela de Hann, normalized=True, preenchimento por reflexão.
 */
const ORT_VER = '1.31.1';
const ORT = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VER}/dist/`;
const MODELO_URL = 'https://huggingface.co/Ghilda/htdemucs-onnx/resolve/main/htdemucs.onnx';
const MODELO_MB = 174268612;
const CACHE = 'palco-modelo-v2';
const SEG = 343980, OVERLAP = SEG >> 2, STRIDE = SEG - OVERLAP;
const FONTES = ['bateria', 'baixo', 'outros', 'voz'];

/* ---------------- FFT (radix 2, N = 4096) ---------------- */
const N = 4096, HOP = 1024, FR = 2048, T = 336, TT = 340;
const PAD1 = HOP / 2 * 3;              // 1536 (Demucs)
const LEN1 = HOP * T + 2 * PAD1;       // 347136
const LEN2 = LEN1 + N;                 // 351232 (center=True)
const REV = new Uint16Array(N);
for (let i = 0, b = Math.log2(N); i < N; i++) { let r = 0; for (let k = 0; k < b; k++) r |= ((i >> k) & 1) << (b - 1 - k); REV[i] = r; }
const COS = new Float64Array(N / 2), SIN = new Float64Array(N / 2);
for (let i = 0; i < N / 2; i++) { COS[i] = Math.cos(2 * Math.PI * i / N); SIN[i] = Math.sin(2 * Math.PI * i / N); }
const W = new Float64Array(N);
for (let i = 0; i < N; i++) W[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); // periódica (torch.hann_window)

function fft(re, im, inversa) {
  for (let i = 0; i < N; i++) {
    const j = REV[i];
    if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  const sg = inversa ? 1 : -1;
  for (let tam = 2; tam <= N; tam <<= 1) {
    const meio = tam >> 1, passo = N / tam;
    for (let i = 0; i < N; i += tam) {
      for (let j = 0, k = 0; j < meio; j++, k += passo) {
        const wr = COS[k], wi = sg * SIN[k];
        const a = i + j, b = a + meio;
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
}
const reflete = (i, n) => { while (i < 0 || i >= n) { if (i < 0) i = -i; if (i >= n) i = 2 * (n - 1) - i; } return i; };

// índice no segmento para cada posição do sinal duplamente preenchido (Demucs + center)
const MAPA = new Int32Array(LEN2);
for (let j = 0; j < LEN2; j++) MAPA[j] = reflete(reflete(j - N / 2, LEN1) - PAD1, SEG);
// envelope da janela² do STFT inverso (todas as 340 janelas)
const ENV = new Float64Array(LEN2);
for (let t = 0; t < TT; t++) for (let n = 0; n < N; n++) ENV[t * HOP + n] += W[n] * W[n];

const re = new Float64Array(N), im = new Float64Array(N);

/** espectrograma complexo [L.re, L.im, R.re, R.im] x 2048 x 336 (sem normalizar) */
function stft(L, R, mag) {
  const s = 1 / Math.sqrt(N);
  for (let t = 2; t < 2 + T; t++) {
    const ini = t * HOP;
    for (let n = 0; n < N; n++) { const k = MAPA[ini + n]; re[n] = L[k] * W[n]; im[n] = R[k] * W[n]; }
    fft(re, im, false);
    const c = t - 2;
    for (let f = 0; f < FR; f++) {
      const g = f ? N - f : 0;
      const zr = re[f], zi = im[f], cr = re[g], ci = im[g];
      mag[(0 * FR + f) * T + c] = (zr + cr) * 0.5 * s;
      mag[(1 * FR + f) * T + c] = (zi - ci) * 0.5 * s;
      mag[(2 * FR + f) * T + c] = (zi + ci) * 0.5 * s;
      mag[(3 * FR + f) * T + c] = (cr - zr) * 0.5 * s;
    }
  }
}

/** STFT inverso da fonte s (ramo de frequência), somado em outL/outR */
const olaL = new Float64Array(LEN2), olaR = new Float64Array(LEN2);
function istft(freq, s, n, outL, outR) {
  olaL.fill(0); olaR.fill(0);
  const sc = Math.sqrt(N) / N;   // normalized=True e 1/N da transformada inversa
  const base = s * 4 * FR * T;
  for (let t = 2; t < 2 + T; t++) {
    const c = t - 2;
    for (let k = 0; k <= N / 2; k++) {
      let ar = 0, ai = 0, br = 0, bi = 0;
      if (k < FR) {
        ar = freq[base + (0 * FR + k) * T + c]; ai = freq[base + (1 * FR + k) * T + c];
        br = freq[base + (2 * FR + k) * T + c]; bi = freq[base + (3 * FR + k) * T + c];
        if (k === 0) { ai = 0; bi = 0; }
      }
      re[k] = ar - bi; im[k] = ai + br;
      if (k > 0 && k < N / 2) { re[N - k] = ar + bi; im[N - k] = br - ai; }
    }
    fft(re, im, true);
    const ini = t * HOP;
    for (let i = 0; i < N; i++) { olaL[ini + i] += re[i] * sc * W[i]; olaR[ini + i] += im[i] * sc * W[i]; }
  }
  const off = N / 2 + PAD1;
  for (let i = 0; i < n; i++) { const e = ENV[off + i]; outL[i] += olaL[off + i] / e; outR[i] += olaR[off + i] / e; }
}

/* ---------------- modelo ---------------- */
let ort = null, sessao = null, provedor = '';
const msg = (m, t) => self.postMessage(m, t || []);

async function baixarModelo() {
  const cache = await caches.open(CACHE);
  let r = await cache.match(MODELO_URL);
  if (r) return new Uint8Array(await r.arrayBuffer());
  msg({ type: 'status', texto: 'Baixando o modelo de IA (uma vez só)…' });
  r = await fetch(MODELO_URL);
  if (!r.ok) throw new Error('Não foi possível baixar o modelo (HTTP ' + r.status + ').');
  const total = +r.headers.get('content-length') || MODELO_MB;
  const leitor = r.body.getReader();
  const partes = [];
  let n = 0, ultimo = 0;
  for (; ;) {
    const { done, value } = await leitor.read();
    if (done) break;
    partes.push(value); n += value.length;
    const agora = Date.now();
    if (agora - ultimo > 200) { ultimo = agora; msg({ type: 'download', feito: n, total }); }
  }
  const dados = new Uint8Array(n);
  let o = 0; for (const p of partes) { dados.set(p, o); o += p.length; }
  try { await cache.put(MODELO_URL, new Response(dados, { headers: { 'content-type': 'application/octet-stream' } })); }
  catch { msg({ type: 'status', texto: 'Sem espaço para guardar o modelo; ele será baixado de novo na próxima vez.' }); }
  msg({ type: 'download', feito: n, total: n });
  return dados;
}

async function carregar(preferir) {
  if (sessao) return;
  if (!ort) {
    ort = await import(ORT + 'ort.webgpu.min.mjs');
    ort.env.wasm.wasmPaths = ORT;
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(8, navigator.hardwareConcurrency || 4) : 1;
  }
  const dados = await baixarModelo();
  const tentativas = [];
  if (preferir !== 'wasm' && self.navigator.gpu) tentativas.push('webgpu');
  tentativas.push('wasm');
  let erro = null;
  for (const ep of tentativas) {
    try {
      msg({ type: 'status', texto: ep === 'webgpu' ? 'Preparando a IA na placa de vídeo…' : 'Preparando a IA no processador…' });
      sessao = await ort.InferenceSession.create(dados, { executionProviders: [ep], graphOptimizationLevel: 'all' });
      provedor = ep;
      return;
    } catch (e) { erro = e; console.warn('Falhou em', ep, e); }
  }
  throw erro || new Error('Não foi possível iniciar a IA neste aparelho.');
}

function janela(n) {
  const w = new Float32Array(n).fill(1);
  for (let i = 0; i < OVERLAP; i++) { const f = (i + 1) / (OVERLAP + 1); w[i] = f; w[n - 1 - i] = f; }
  return w;
}

async function rodar(mixT, magT) {
  try { return await sessao.run({ mix: mixT, mag: magT }); }
  catch (e) {
    if (provedor !== 'webgpu') throw e;
    msg({ type: 'status', texto: 'A placa de vídeo não deu conta; continuando no processador…' });
    sessao = null; await carregar('wasm');
    return await sessao.run({ mix: mixT, mag: magT });
  }
}

async function separar(L, R) {
  const total = L.length;
  const nTrechos = Math.max(1, Math.ceil((total - OVERLAP) / STRIDE));
  const out = FONTES.map(() => [new Float32Array(total), new Float32Array(total)]);
  const peso = new Float32Array(total);
  const win = janela(SEG);
  const mix = new Float32Array(2 * SEG);
  const mag = new Float32Array(4 * FR * T);
  const fL = new Float32Array(SEG), fR = new Float32Array(SEG);
  const t0 = Date.now();
  for (let c = 0; c < nTrechos; c++) {
    const ini = c * STRIDE, fim = Math.min(ini + SEG, total), n = fim - ini;
    mix.fill(0);
    mix.set(L.subarray(ini, fim), 0);
    mix.set(R.subarray(ini, fim), SEG);
    stft(mix.subarray(0, SEG), mix.subarray(SEG), mag);
    const res = await rodar(new ort.Tensor('float32', mix, [1, 2, SEG]), new ort.Tensor('float32', mag, [1, 4, FR, T]));
    const freq = res.freq.data, tempo = res.time.data;
    for (let s = 0; s < 4; s++) {
      fL.set(tempo.subarray((s * 2) * SEG, (s * 2) * SEG + SEG));
      fR.set(tempo.subarray((s * 2 + 1) * SEG, (s * 2 + 1) * SEG + SEG));
      istft(freq, s, n, fL, fR);
      const [dL, dR] = out[s];
      for (let i = 0; i < n; i++) { dL[ini + i] += fL[i] * win[i]; dR[ini + i] += fR[i] * win[i]; }
    }
    for (let i = 0; i < n; i++) peso[ini + i] += win[i];
    for (const k of Object.keys(res)) res[k].dispose && res[k].dispose();
    const passou = (Date.now() - t0) / 1000;
    msg({ type: 'progresso', feito: c + 1, total: nTrechos, resta: passou / (c + 1) * (nTrechos - c - 1), provedor });
  }
  for (let i = 0; i < total; i++) peso[i] = 1 / Math.max(peso[i], 1e-8);
  for (const [a, b] of out) for (let i = 0; i < total; i++) { a[i] *= peso[i]; b[i] *= peso[i]; }
  return out;
}

self.onmessage = async e => {
  const m = e.data;
  try {
    if (m.type === 'separar') {
      await carregar(m.preferir);
      msg({ type: 'status', texto: provedor === 'webgpu' ? 'Separando com a placa de vídeo…' : 'Separando com o processador (pode demorar)…' });
      const out = await separar(m.L, m.R);
      msg({ type: 'pronto', fontes: FONTES, pistas: out, provedor }, out.flatMap(([a, b]) => [a.buffer, b.buffer]));
    } else if (m.type === 'baixar') {
      msg({ type: 'status', texto: 'Baixando o modelo…' });
      await baixarModelo();
      msg({ type: 'baixado' });
    }
  } catch (err) {
    msg({ type: 'erro', texto: String(err && err.message || err) });
  }
};
