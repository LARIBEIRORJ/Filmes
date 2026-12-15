import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFavorites, createMemoryFavorites, mergeFavorites } from '../js/favorites.js';

test('createMemoryFavorites avisa cada inclusão e remoção', () => {
  const calls = [];
  const favorites = createMemoryFavorites([], {
    onAdd: (movie) => calls.push(['add', movie.id, movie.overview]),
    onRemove: (id) => calls.push(['remove', id]),
  });
  assert.equal(favorites.toggle({ id: 1, title: 'A', overview: 'não guarda' }), true);
  assert.equal(favorites.has(1), true);
  assert.equal(favorites.toggle({ id: 1 }), false);
  assert.deepEqual(calls, [['add', 1, undefined], ['remove', 1]]);
});

test('resumo troca campos ausentes por null (o Firestore recusa undefined)', () => {
  const favorites = createMemoryFavorites();
  favorites.toggle({ id: 7, title: 'Sem pôster' });
  assert.deepEqual(favorites.all()[0], { id: 7, title: 'Sem pôster', poster_path: null, release_date: null, vote_average: null });
});

test('mergeFavorites junta sem repetir, mantendo a ordem da primeira lista', () => {
  const cloud = [{ id: 1 }, { id: 2 }];
  const local = [{ id: 3 }, { id: 2 }];
  assert.deepEqual(mergeFavorites(cloud, local).map((m) => m.id), [1, 2, 3]);
});

test('clear apaga os favoritos do navegador', () => {
  const favorites = createFavorites(memoryStorage());
  favorites.toggle(movie);
  favorites.clear();
  assert.deepEqual(favorites.all(), []);
});

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

const movie = { id: 603, title: 'Matrix', poster_path: '/p.jpg', release_date: '1999-03-31', vote_average: 8.2, overview: 'longo' };

test('toggle adiciona e remove um filme', () => {
  const favorites = createFavorites(memoryStorage());
  assert.equal(favorites.toggle(movie), true);
  assert.equal(favorites.has(603), true);
  assert.equal(favorites.toggle(movie), false);
  assert.equal(favorites.has(603), false);
});

test('guarda só os campos do cartão, mais recente primeiro', () => {
  const favorites = createFavorites(memoryStorage());
  favorites.toggle(movie);
  favorites.toggle({ ...movie, id: 1, title: 'Outro' });
  const [first, second] = favorites.all();
  assert.equal(first.id, 1);
  assert.deepEqual(Object.keys(second).sort(), ['id', 'poster_path', 'release_date', 'title', 'vote_average']);
});

test('ignora dados corrompidos no armazenamento', () => {
  const storage = memoryStorage();
  storage.setItem('sessao:favoritos', '{quebrado');
  assert.deepEqual(createFavorites(storage).all(), []);
});

const tick = () => new Promise((resolve) => setTimeout(resolve));
const refuse = async () => { throw new Error('sem permissão'); };

test('desfaz a inclusão quando a gravação falha', async () => {
  const errors = [];
  const favorites = createMemoryFavorites([], { onAdd: refuse, onError: (error) => errors.push(error.message) });
  assert.equal(favorites.toggle(movie), true);
  assert.equal(favorites.has(603), true);
  await tick();
  assert.equal(favorites.has(603), false);
  assert.deepEqual(errors, ['sem permissão']);
});

test('desfaz a remoção quando a gravação falha, na mesma posição', async () => {
  const list = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const favorites = createMemoryFavorites(list, { onRemove: refuse });
  assert.equal(favorites.toggle({ id: 2 }), false);
  await tick();
  assert.deepEqual(favorites.all(), list);
});

test('uma falha antiga não desfaz a escolha mais recente', async () => {
  let failFirst;
  const pending = [new Promise((_, reject) => { failFirst = () => reject(new Error('falhou')); }), Promise.resolve()];
  const favorites = createMemoryFavorites([], { onAdd: () => pending.shift(), onRemove: async () => {} });
  favorites.toggle(movie); // vai falhar depois
  favorites.toggle(movie);
  favorites.toggle(movie); // gravação que deu certo
  failFirst();
  await tick();
  assert.equal(favorites.has(603), true);
});
