/* Palco — fila de quem vai cantar (layout Karaokê). Fica neste aparelho. */
import { uid } from './db.js';

const pegar = (k, d) => { try { return JSON.parse(localStorage.getItem('palco.' + k)) || d; } catch { return d; } };
const gravar = l => localStorage.setItem('palco.fila', JSON.stringify(l));

export const fila = {
  /** [{ id, m: música, quem, feito }] na ordem de cantar */
  ler: () => pegar('fila', []),
  espera: () => fila.ler().filter(x => !x.feito),
  por(m, quem) {
    gravar([...fila.ler(), { id: uid('f-'), m, quem, feito: false }]);
    if (quem) localStorage.setItem('palco.cantores', JSON.stringify([quem, ...fila.nomes().filter(n => n !== quem)].slice(0, 12)));
    return fila.espera().length;
  },
  mudar: (id, dados) => gravar(fila.ler().map(x => (x.id === id ? { ...x, ...dados } : x))),
  tirar: id => gravar(fila.ler().filter(x => x.id !== id)),
  ordenar(ids) { const l = fila.ler(); gravar([...l.filter(x => x.feito), ...ids.map(i => l.find(x => x.id === i)).filter(Boolean), ...l.filter(x => !x.feito && !ids.includes(x.id))]); },
  limparFeitos: () => gravar(fila.espera()),
  nomes: () => pegar('cantores', []),
};

export const quemTxt = quem => quem || 'Sem nome';
export const inicial = quem => ([...(quem || '♪').trim()][0] || '♪').toUpperCase();

/** arrastar pela alça (dedo ou mouse) ou mover com as setas do teclado; os vizinhos é que mudam de lugar, para não perder o toque */
export function arrastavel(lista, aoMudar) {
  const pronto = () => aoMudar([...lista.children].map(x => x.dataset.fila));
  lista.addEventListener('pointerdown', e => {
    const alca = e.target.closest('.alca'); if (!alca || e.button) return;
    e.preventDefault();
    const li = alca.closest('li'), inicio = [...lista.children].indexOf(li);
    let y0 = e.clientY;
    li.classList.add('indo'); alca.setPointerCapture(e.pointerId);
    const mover = ev => {
      let d = ev.clientY - y0;
      for (;;) { // um movimento rápido pode passar por vários lugares
        const v = d > 0 ? li.nextElementSibling : li.previousElementSibling, h = v ? v.offsetHeight : 0;
        if (!v || Math.abs(d) <= h / 2) break;
        const s = Math.sign(d);
        if (s > 0) li.before(v); else li.after(v);
        y0 += s * h; d -= s * h;
      }
      li.style.transform = `translateY(${d}px)`;
    };
    const fim = () => {
      alca.removeEventListener('pointermove', mover);
      for (const t of ['pointerup', 'pointercancel']) alca.removeEventListener(t, fim);
      li.classList.remove('indo'); li.style.transform = '';
      if ([...lista.children].indexOf(li) !== inicio) pronto();
    };
    alca.addEventListener('pointermove', mover);
    for (const t of ['pointerup', 'pointercancel']) alca.addEventListener(t, fim);
  });
  lista.addEventListener('keydown', e => {
    const alca = e.target.closest('.alca'); if (!alca || !/^Arrow(Up|Down)$/.test(e.key)) return;
    e.preventDefault();
    const li = alca.closest('li'), v = e.key === 'ArrowUp' ? li.previousElementSibling : li.nextElementSibling;
    if (!v) return;
    if (e.key === 'ArrowUp') li.after(v); else li.before(v);
    pronto();
  });
}
