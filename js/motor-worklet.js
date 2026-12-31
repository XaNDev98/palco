/*
 * Palco — motor de áudio (AudioWorklet).
 *
 * Mistura as pistas (volume, mudo, solo) e aplica tom e velocidade sobre a
 * mistura, em tempo real:
 *   1) WSOLA estica/encolhe o tempo do som sem mudar a altura;
 *   2) um reamostrador lê esse resultado mais rápido/devagar, o que muda a altura.
 * Tom ×p e velocidade ×t  =>  WSOLA estica por p/t e o reamostrador lê a p.
 * Com tom e velocidade normais, a mistura sai direto (sem processamento).
 */
const N = 2048;          // tamanho do quadro do WSOLA
const HS = N / 2;        // passo de saída (50% de sobreposição)
const DELTA = 400;       // busca ±DELTA amostras pelo melhor encaixe
const CORR = 768;        // trecho comparado na busca
const WIN = new Float32Array(N);
for (let i = 0; i < N; i++) WIN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);

class PalcoMotor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.tracks = [];        // {L, R, gain, target}
    this.len = 0;
    this.pos = 0;            // posição na música (amostras da fonte)
    this.playing = false;
    this.semis = 0;
    this.tempo = 1;
    this.master = 1;
    this.count = null;       // contagem antes de entrar {left, beat, beatLen, n}
    this.lastReport = 0;
    // WSOLA
    this.ola = [new Float32Array(N), new Float32Array(N)];
    this.frame = [new Float32Array(N), new Float32Array(N)];
    this.mono = new Float32Array(2 * DELTA + CORR + 8);
    this.nat = new Float32Array(CORR);
    this.fifoL = new Float32Array(16384);
    this.fifoR = new Float32Array(16384);
    this.fifoN = 0;
    this.frac = 0;
    this.resetStretch();
    this.port.onmessage = e => this.onMsg(e.data);
  }

  onMsg(m) {
    switch (m.type) {
      case 'load':
        this.tracks = m.tracks.map(t => ({ L: t.L, R: t.R || t.L, gain: t.gain, target: t.gain }));
        this.len = m.tracks.reduce((a, t) => Math.max(a, t.L.length), 0);
        this.pos = 0; this.playing = false; this.count = null;
        this.resetStretch();
        this.report(true);
        break;
      case 'gains':
        m.gains.forEach((g, i) => { if (this.tracks[i]) this.tracks[i].target = g; });
        break;
      case 'play':
        if (this.pos >= this.len - 1) this.pos = 0;
        this.resetStretch();
        if (m.countIn && m.beatSec > 0) {
          const beatLen = Math.round(m.beatSec * sampleRate);
          this.count = { left: beatLen * m.countIn, beatLen, n: m.countIn, t: 0, som: m.som };
          this.port.postMessage({ type: 'count', beat: 1, of: m.countIn });
        }
        this.playing = true;
        break;
      case 'pause': this.playing = false; this.count = null; this.report(true); break;
      case 'seek':
        this.pos = Math.max(0, Math.min(this.len - 1, Math.round(m.pos * sampleRate)));
        this.resetStretch();
        this.report(true);
        break;
      case 'params': {
        const was = this.direct();
        if (m.semis != null) this.semis = m.semis;
        if (m.tempo != null) this.tempo = m.tempo;
        if (m.master != null) this.master = m.master;
        if (was !== this.direct()) this.resetStretch();
        break;
      }
    }
  }

  direct() { return this.semis === 0 && Math.abs(this.tempo - 1) < 1e-4; }

  resetStretch() {
    this.inPos = this.pos;      // posição do próximo quadro na fonte
    this.prevAct = -1;          // onde o quadro anterior foi realmente lido
    this.ola[0].fill(0); this.ola[1].fill(0);
    this.fifoN = 0; this.frac = 0;
  }

  report(force) {
    const now = currentTime;
    if (!force && now - this.lastReport < 0.05) return;
    this.lastReport = now;
    this.port.postMessage({ type: 'pos', pos: this.pos / sampleRate, dur: this.len / sampleRate, playing: this.playing });
  }

  /* soma das pistas em [start, start+n) num buffer (estéreo ou mono) */
  mixInto(start, n, outL, outR) {
    outL.fill(0, 0, n); if (outR) outR.fill(0, 0, n);
    for (const t of this.tracks) {
      const g = t.gain;
      if (g < 1e-5) continue;
      const L = t.L, R = t.R, len = L.length;
      const a = Math.max(0, -start), b = Math.min(n, len - start);
      if (outR) {
        for (let i = a; i < b; i++) { outL[i] += L[start + i] * g; outR[i] += R[start + i] * g; }
      } else {
        for (let i = a; i < b; i++) outL[i] += (L[start + i] + R[start + i]) * 0.5 * g;
      }
    }
  }

  /* gera mais HS amostras do sinal esticado no FIFO */
  wsolaStep() {
    const p = Math.pow(2, this.semis / 12);
    const ha = HS * this.tempo / p;     // passo de leitura na fonte
    let act = Math.round(this.inPos);
    if (this.prevAct >= 0) {
      // continuação natural do quadro anterior
      const natStart = this.prevAct + HS;
      this.mixInto(natStart, CORR, this.nat, null);
      const s0 = act - DELTA;
      const span = 2 * DELTA + CORR;
      this.mixInto(s0, span, this.mono, null);
      let best = 0, bestV = -Infinity;
      const nat = this.nat, mono = this.mono;
      for (let d = 0; d <= 2 * DELTA; d += 2) {
        let v = 0, e = 1e-9;
        for (let i = 0; i < CORR; i += 4) { const x = mono[d + i]; v += x * nat[i]; e += x * x; }
        v /= Math.sqrt(e);
        if (v > bestV) { bestV = v; best = d; }
      }
      // refino fino ao redor do melhor
      const lo = Math.max(0, best - 2), hi = Math.min(2 * DELTA, best + 2);
      for (let d = lo; d <= hi; d++) {
        let v = 0, e = 1e-9;
        for (let i = 0; i < CORR; i += 2) { const x = mono[d + i]; v += x * nat[i]; e += x * x; }
        v /= Math.sqrt(e);
        if (v > bestV) { bestV = v; best = d; }
      }
      act = s0 + best;
    }
    // suaviza mudanças de volume quadro a quadro
    for (const t of this.tracks) t.gain += (t.target - t.gain) * 0.5;
    const [fL, fR] = this.frame;
    this.mixInto(act, N, fL, fR);
    const [oL, oR] = this.ola;
    for (let i = 0; i < N; i++) { oL[i] += fL[i] * WIN[i]; oR[i] += fR[i] * WIN[i]; }
    // os primeiros HS estão completos
    if (this.fifoN + HS > this.fifoL.length) this.fifoN = 0; // proteção
    this.fifoL.set(oL.subarray(0, HS), this.fifoN);
    this.fifoR.set(oR.subarray(0, HS), this.fifoN);
    this.fifoN += HS;
    oL.copyWithin(0, HS); oR.copyWithin(0, HS);
    oL.fill(0, N - HS); oR.fill(0, N - HS);
    this.prevAct = act;
    this.inPos += ha;
  }

  process(_in, outputs) {
    const out = outputs[0];
    const L = out[0], R = out[1] || out[0];
    const n = L.length;
    if (this.count) { this.renderCount(L, R, n); this.report(); return true; }
    if (!this.playing || !this.tracks.length) { L.fill(0); R.fill(0); this.report(); return true; }

    const m = this.master;
    if (this.direct()) {
      this.mixDirect(L, R, n);
      this.pos += n;
    } else {
      const p = Math.pow(2, this.semis / 12);
      const need = Math.ceil(n * p + this.frac) + 4;
      while (this.fifoN < need) this.wsolaStep();
      let fr = this.frac;
      const fl = this.fifoL, fR = this.fifoR;
      for (let i = 0; i < n; i++) {
        const j = fr | 0, x = fr - j;
        // Hermite cúbico
        L[i] = herm(fl, j, x); R[i] = herm(fR, j, x);
        fr += p;
      }
      const k = Math.max(0, (fr | 0) - 1);
      fl.copyWithin(0, k, this.fifoN); fR.copyWithin(0, k, this.fifoN);
      this.fifoN -= k; this.frac = fr - k;
      this.pos += n * this.tempo;
    }
    if (m !== 1) for (let i = 0; i < n; i++) { L[i] *= m; R[i] *= m; }
    if (this.pos >= this.len) {
      this.pos = this.len; this.playing = false;
      this.port.postMessage({ type: 'ended' });
      this.report(true);
    }
    this.report();
    return true;
  }

  mixDirect(L, R, n) {
    L.fill(0); R.fill(0);
    const start = Math.floor(this.pos);
    for (const t of this.tracks) {
      const g0 = t.gain, g1 = t.target;
      t.gain = g1;
      if (g0 < 1e-5 && g1 < 1e-5) continue;
      const tl = t.L, tr = t.R, len = tl.length, dg = (g1 - g0) / n;
      let g = g0;
      for (let i = 0; i < n; i++, g += dg) {
        const j = start + i;
        if (j >= len) break;
        L[i] += tl[j] * g; R[i] += tr[j] * g;
      }
    }
  }

  renderCount(L, R, n) {
    const c = this.count;
    for (let i = 0; i < n; i++) {
      const inBeat = c.t % c.beatLen;
      const beat = (c.t / c.beatLen) | 0;
      if (inBeat === 0 && beat > 0 && beat < c.n) this.port.postMessage({ type: 'count', beat: beat + 1, of: c.n });
      const sec = inBeat / sampleRate;
      const f = beat === 0 ? 1600 : 1100;
      const v = c.som && sec < 0.06 ? Math.sin(2 * Math.PI * f * sec) * Math.exp(-sec * 70) * 0.6 : 0;
      L[i] = v; R[i] = v;
      c.t++;
      if (c.t >= c.left) {
        this.count = null;
        this.port.postMessage({ type: 'count', beat: 0, of: c.n });
        for (let k = i + 1; k < n; k++) { L[k] = 0; R[k] = 0; }
        return;
      }
    }
  }
}

function herm(a, j, x) {
  const y0 = a[j - 1 < 0 ? 0 : j - 1], y1 = a[j], y2 = a[j + 1], y3 = a[j + 2];
  const c1 = 0.5 * (y2 - y0);
  const c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3;
  const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
  return ((c3 * x + c2) * x + c1) * x + y1;
}

registerProcessor('palco-motor', PalcoMotor);
