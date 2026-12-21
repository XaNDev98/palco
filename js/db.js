/* Palco — banco de dados no aparelho (IndexedDB): músicas, áudios das pistas e repertórios. */
const NOME = 'palco', VERSAO = 1;
let dbp = null;

function abrir() {
  if (dbp) return dbp;
  dbp = new Promise((ok, erro) => {
    const r = indexedDB.open(NOME, VERSAO);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('musicas')) db.createObjectStore('musicas', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('audios')) db.createObjectStore('audios', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('repertorios')) db.createObjectStore('repertorios', { keyPath: 'id' });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
  return dbp;
}

async function tx(store, modo, fn) {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const t = db.transaction(store, modo);
    const s = t.objectStore(store);
    let res;
    Promise.resolve(fn(s)).then(v => { res = v; });
    t.oncomplete = () => ok(res);
    t.onerror = () => erro(t.error);
    t.onabort = () => erro(t.error || new Error('Transação cancelada'));
  });
}
const req = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });

export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const db = {
  todas: store => tx(store, 'readonly', s => req(s.getAll())),
  pegar: (store, id) => tx(store, 'readonly', s => req(s.get(id))),
  salvar: (store, obj) => tx(store, 'readwrite', s => req(s.put(obj))),
  apagar: (store, id) => tx(store, 'readwrite', s => req(s.delete(id))),
};

/* músicas */
export const musicas = {
  async todas() {
    const l = await db.todas('musicas');
    return l.sort((a, b) => (a.titulo || '').localeCompare(b.titulo || '', 'pt'));
  },
  pegar: id => db.pegar('musicas', id),
  salvar: m => { m.alterado = Date.now(); return db.salvar('musicas', m); },
  async apagar(id) {
    const m = await db.pegar('musicas', id);
    if (m) for (const p of m.pistas || []) await db.apagar('audios', p.audio);
    await db.apagar('musicas', id);
    // tira dos repertórios
    for (const r of await db.todas('repertorios')) {
      if (r.musicas.includes(id)) { r.musicas = r.musicas.filter(x => x !== id); await db.salvar('repertorios', r); }
    }
  },
};

/* áudios: guardados como Blob decodificável (arquivo original, Ogg Opus ou WAV) */
export const audios = {
  async salvar(blob, id = uid('a-')) { await db.salvar('audios', { id, blob }); return id; },
  async pegar(id) { const r = await db.pegar('audios', id); return r && r.blob; },
  apagar: id => db.apagar('audios', id),
};

export const repertorios = {
  async todos() { return (await db.todas('repertorios')).sort((a, b) => (b.alterado || 0) - (a.alterado || 0)); },
  pegar: id => db.pegar('repertorios', id),
  salvar: r => { r.alterado = Date.now(); return db.salvar('repertorios', r); },
  apagar: id => db.apagar('repertorios', id),
};

/* pede ao navegador para não apagar o banco quando faltar espaço */
export async function pedirPersistencia() {
  try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch { }
  return false;
}
export async function espaco() {
  try { return await navigator.storage.estimate(); } catch { return null; }
}
