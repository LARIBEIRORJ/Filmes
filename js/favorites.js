const STORAGE_KEY = 'sessao:favoritos';

// Guarda só o necessário para desenhar o cartão do filme.
const summarize = ({ id, title, poster_path, release_date, vote_average }) =>
  ({ id, title, poster_path, release_date, vote_average });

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
  };
}
