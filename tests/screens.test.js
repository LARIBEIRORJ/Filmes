import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, createScreens } from '../js/screens.js';

test('parseRoute separa tela, parâmetro e filtros', () => {
  assert.deepEqual(parseRoute('#/filme/603'), { name: 'filme', param: '603', query: '' });
  assert.deepEqual(parseRoute('#/descobrir?genero=35&nota=7'), { name: 'descobrir', param: '', query: 'genero=35&nota=7' });
  assert.deepEqual(parseRoute('#/busca/cidade%20de%20deus'), { name: 'busca', param: 'cidade de deus', query: '' });
  assert.deepEqual(parseRoute(''), { name: '', param: '', query: '' });
});

test('parseRoute aceita um endereço malformado', () => {
  assert.equal(parseRoute('#/busca/100%').param, '100%');
  assert.equal(parseRoute('#/busca/%E0%A4%A').param, '%E0%A4%A');
});

test('createScreens devolve cada tela uma única vez', () => {
  const screens = createScreens();
  screens.save('a', { scrollY: 900 });
  assert.deepEqual(screens.take('a'), { scrollY: 900 });
  assert.equal(screens.take('a'), undefined);
  assert.equal(screens.take(undefined), undefined);
});

test('createScreens descarta a tela guardada há mais tempo', () => {
  const screens = createScreens(2);
  screens.save('a', 1);
  screens.save('b', 2);
  screens.save('a', 3); // volta a ser a mais recente
  screens.save('c', 4);
  assert.equal(screens.take('b'), undefined);
  assert.equal(screens.take('a'), 3);
  assert.equal(screens.take('c'), 4);
});

test('createScreens esquece só as telas que atendem à condição', () => {
  const screens = createScreens();
  screens.save('lista', { usesPlatforms: false });
  screens.save('descobrir', { usesPlatforms: true });
  screens.forget((screen) => screen.usesPlatforms);
  assert.equal(screens.take('descobrir'), undefined);
  assert.deepEqual(screens.take('lista'), { usesPlatforms: false });
});
