import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateEmail, passwordChecks, validateSignUp, validateSignIn, validatePasswordChange, authErrorMessage,
} from '../js/validation.js';

test('validateEmail exige e-mail com @ e domínio', () => {
  assert.equal(validateEmail(''), 'Informe seu e-mail.');
  assert.match(validateEmail('ana@'), /precisa ter @ e domínio/);
  assert.equal(validateEmail(' ana@exemplo.com '), '');
});

test('passwordChecks indica cada regra atendida', () => {
  assert.deepEqual(passwordChecks('abc').map((c) => c.ok), [false, true, false]);
  assert.deepEqual(passwordChecks('ação2026x').map((c) => c.ok), [true, true, true]);
});

test('validateSignUp aponta todos os campos com problema', () => {
  const errors = validateSignUp({ name: ' ', email: 'x', password: 'abcdefgh', confirm: 'outra' });
  assert.deepEqual(Object.keys(errors).sort(), ['confirm', 'email', 'name', 'password']);
  assert.match(errors.password, /um número/);
  assert.equal(errors.confirm, 'As senhas não são iguais.');
});

test('validateSignUp aceita cadastro completo', () => {
  assert.deepEqual(validateSignUp({ name: 'Ana', email: 'ana@exemplo.com', password: 'filmes2026', confirm: 'filmes2026' }), {});
});

test('validateSignIn só exige e-mail válido e senha preenchida', () => {
  assert.deepEqual(validateSignIn({ email: 'ana@exemplo.com', password: 'x' }), {});
  assert.deepEqual(Object.keys(validateSignIn({ email: '', password: '' })).sort(), ['email', 'password']);
});

test('validatePasswordChange não aceita a mesma senha', () => {
  const errors = validatePasswordChange({ current: 'filmes2026', password: 'filmes2026', confirm: 'filmes2026' });
  assert.equal(errors.password, 'A nova senha precisa ser diferente da atual.');
});

test('authErrorMessage traduz códigos do Firebase e ignora janela fechada', () => {
  assert.equal(authErrorMessage({ code: 'auth/invalid-credential' }), 'E-mail ou senha incorretos.');
  assert.equal(authErrorMessage({ code: 'auth/popup-closed-by-user' }), '');
  assert.match(authErrorMessage({ code: 'sessao/blocked' }), /bloqueada/);
  assert.match(authErrorMessage(new Error('qualquer')), /Não foi possível/);
});
