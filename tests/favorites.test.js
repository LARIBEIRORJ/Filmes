import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFavorites } from '../js/favorites.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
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
