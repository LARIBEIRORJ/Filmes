import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  providerLabel, firstName, initial, filterUsers, userStats, describeStats, formatDateTime,
} from '../js/users.js';

const users = [
  { id: 'a', name: 'Ana Ribeiro', email: 'ana@exemplo.com', role: 'admin', blocked: false },
  { id: 'b', name: 'João Conceição', email: 'joao@exemplo.com', role: 'user', blocked: true },
  { id: 'c', name: 'Bia', email: 'bia@outro.com', role: 'user', blocked: false },
];

test('providerLabel nomeia as formas de login', () => {
  assert.equal(providerLabel(['password']), 'E-mail e senha');
  assert.equal(providerLabel(['google.com', 'password']), 'Google e E-mail e senha');
  assert.equal(providerLabel([]), '–');
});

test('firstName e initial', () => {
  assert.equal(firstName('  Ana Ribeiro '), 'Ana');
  assert.equal(initial('ana'), 'A');
  assert.equal(initial(''), '?');
});

test('filterUsers busca por nome ou e-mail, ignorando acentos', () => {
  assert.deepEqual(filterUsers(users, { query: 'conceicao' }).map((u) => u.id), ['b']);
  assert.deepEqual(filterUsers(users, { query: 'EXEMPLO' }).map((u) => u.id), ['a', 'b']);
});

test('filterUsers filtra por papel e situação', () => {
  assert.deepEqual(filterUsers(users, { role: 'admin' }).map((u) => u.id), ['a']);
  assert.deepEqual(filterUsers(users, { status: 'bloqueados' }).map((u) => u.id), ['b']);
  assert.deepEqual(filterUsers(users, { role: 'user', status: 'ativos' }).map((u) => u.id), ['c']);
});

test('userStats e describeStats resumem a lista', () => {
  assert.deepEqual(userStats(users), { total: 3, admins: 1, blocked: 1 });
  assert.equal(describeStats(userStats(users)), '3 usuários, 1 administrador, 1 bloqueado');
  assert.equal(describeStats({ total: 1, admins: 1, blocked: 0 }), '1 usuário, 1 administrador, nenhum bloqueado');
});

test('formatDateTime trata datas ausentes', () => {
  assert.equal(formatDateTime(null), '–');
  assert.match(formatDateTime(new Date(2026, 11, 12, 14, 5)), /12\/12\/2026.*14:05/);
});

test('providerLabel não repassa valores desconhecidos, que podem conter HTML', () => {
  assert.equal(providerLabel(['<img src=x onerror=alert(1)>']), 'Outro');
  assert.equal(providerLabel(['google.com', '<b>x</b>']), 'Google e Outro');
  assert.equal(providerLabel(['constructor', '__proto__']), 'Outro e Outro');
});

test('providerLabel aceita valores que não são lista', () => {
  for (const value of ['texto', null, undefined, 42, {}]) assert.equal(providerLabel(value), '–');
});
