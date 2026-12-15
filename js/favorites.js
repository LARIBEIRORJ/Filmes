const STORAGE_KEY = 'sessao:favoritos';

// Guarda só o necessário para desenhar o cartão do filme.
// Campos ausentes viram null (o Firestore não aceita undefined).
export const summarize = ({ id, title, poster_path, release_date, vote_average }) => ({
  id,
  title: title ?? null,
  poster_path: poster_path ?? null,
  release_date: release_date ?? null,
  vote_average: vote_average ?? null,
});

// Favoritos de quem não entrou na conta: ficam no navegador.
export function createFavorites(storage = globalThis.localStorage) {
  function read() {
    try {
      const list = JSON.parse(storage.getItem(STORAGE_KEY));
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  const write = (list) => storage.setItem(STORAGE_KEY, JSON.stringify(list));

  return {
    all: read,
    has: (id) => read().some((movie) => movie.id === id),
    // Retorna true se o filme passou a ser favorito, false se foi removido.
    toggle(movie) {
      const list = read();
      const index = list.findIndex((item) => item.id === movie.id);
      if (index >= 0) {
        list.splice(index, 1);
        write(list);
        return false;
      }
      write([summarize(movie), ...list]);
      return true;
    },
    clear: () => storage.removeItem(STORAGE_KEY),
  };
}

// Favoritos de quem entrou na conta: lista em memória; cada mudança
// é repassada para onAdd/onRemove, que gravam no Firestore. Se a gravação
// falhar, a mudança é desfeita e onError é chamado.
export function createMemoryFavorites(initial = [], { onAdd = () => {}, onRemove = () => {}, onError = () => {} } = {}) {
  let list = [...initial];
  const lastChange = new Map(); // id -> última mudança, para uma falha antiga não desfazer uma escolha nova

  async function persist(id, write, undo) {
    const change = Symbol(id);
    lastChange.set(id, change);
    try {
      await write();
    } catch (error) {
      if (lastChange.get(id) === change) undo();
      onError(error);
    }
  }

  return {
    all: () => [...list],
    has: (id) => list.some((movie) => movie.id === id),
    toggle(movie) {
      const index = list.findIndex((item) => item.id === movie.id);
      if (index >= 0) {
        const removed = list[index];
        list = list.filter((item) => item.id !== movie.id);
        persist(movie.id, () => onRemove(movie.id), () => { list = list.toSpliced(index, 0, removed); });
        return false;
      }
      const summary = summarize(movie);
      list = [summary, ...list];
      persist(movie.id, () => onAdd(summary), () => { list = list.filter((item) => item.id !== movie.id); });
      return true;
    },
    clear() { list = []; },
  };
}

// Junta duas listas sem repetir filmes; a primeira tem prioridade na ordem.
export function mergeFavorites(primary, extra) {
  const ids = new Set(primary.map((movie) => movie.id));
  return [...primary, ...extra.filter((movie) => !ids.has(movie.id))];
}
