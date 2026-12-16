import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../proxy/src/index.js';

const SITE = 'https://laribeirorj.github.io';
const KEY = 'chave-secreta';
let calls; // chamadas que chegaram ao "TMDB"
let store; // cache da Cloudflare
let reply; // resposta do "TMDB"

beforeEach(() => {
  calls = [];
  store = new Map();
  reply = () => Response.json({ results: [] });
  globalThis.caches = {
    default: {
      match: async (key) => store.get(key.url)?.clone(),
      put: async (key, response) => { store.set(key.url, response); },
    },
  };
  globalThis.fetch = async (url, init) => {
    calls.push({ url: new URL(url), headers: new Headers(init?.headers) });
    return reply();
  };
});

async function get(path, { origin = SITE, method = 'GET', env = {} } = {}) {
  const pending = [];
  const headers = origin ? { Origin: origin } : {};
  const response = await worker.fetch(
    new Request(`https://proxy.exemplo.dev${path}`, { method, headers }),
    { TMDB_KEY: KEY, ...env },
    { waitUntil: (promise) => pending.push(promise) },
  );
  await Promise.all(pending);
  return response;
}

test('repassa as consultas que o site usa, com a chave', async () => {
  const paths = [
    '/genre/movie/list', '/trending/movie/week?page=2', '/movie/now_playing?region=BR&page=1',
    '/movie/popular', '/movie/top_rated', '/discover/movie?with_genres=28', '/search/movie?query=matrix', '/movie/603',
  ];
  for (const path of paths) assert.equal((await get(path)).status, 200, path);
  assert.equal(calls.length, paths.length);
  for (const { url } of calls) {
    assert.equal(url.origin + url.pathname.slice(0, 3), 'https://api.themoviedb.org/3/');
    assert.equal(url.searchParams.get('api_key'), KEY);
    assert.equal(url.searchParams.get('language'), 'pt-BR');
  }
});

test('o token v4 vai no cabeçalho, não no endereço', async () => {
  await get('/movie/popular', { env: { TMDB_KEY: 'eyJabc' } });
  assert.equal(calls[0].url.searchParams.has('api_key'), false);
  assert.equal(calls[0].headers.get('authorization'), 'Bearer eyJabc');
});

test('recusa outros caminhos e métodos sem chamar o TMDB', async () => {
  for (const path of ['/account', '/movie/603/rating', '/movie/../account', '/configuration', '/movie/abc', '/3/movie/603']) {
    assert.equal((await get(path)).status, 404, path);
  }
  assert.equal((await get('/movie/603', { method: 'POST' })).status, 405);
  assert.equal(calls.length, 0);
});

test('só responde às origens do site', async () => {
  for (const origin of ['https://outro.com', 'https://laribeirorj.github.io.outro.com', null]) {
    assert.equal((await get('/movie/603', { origin })).status, 403);
  }
  assert.equal(calls.length, 0);
  const response = await get('/movie/603');
  assert.equal(response.headers.get('access-control-allow-origin'), SITE);
  assert.equal(response.headers.get('vary'), 'Origin');
});

test('descarta parâmetros desconhecidos e fixa os que não podem mudar', async () => {
  await get('/search/movie?query=a&include_adult=true&api_key=outra&language=en&callback=x');
  const params = Object.fromEntries(calls[0].url.searchParams);
  assert.deepEqual(params, { query: 'a', include_adult: 'false', language: 'pt-BR', api_key: KEY });
});

test('recusa página inválida e texto longo demais', async () => {
  for (const path of ['/movie/popular?page=0', '/movie/popular?page=501', '/movie/popular?page=x', `/search/movie?query=${'a'.repeat(201)}`]) {
    assert.equal((await get(path)).status, 400, path);
  }
  assert.equal(calls.length, 0);
});

test('a segunda consulta igual vem do cache, sem depender da ordem dos parâmetros', async () => {
  const first = await get('/discover/movie?with_genres=28&page=1');
  const second = await get('/discover/movie?page=1&with_genres=28&lixo=1');
  assert.equal(first.headers.get('x-cache'), 'MISS');
  assert.equal(second.headers.get('x-cache'), 'HIT');
  assert.equal(calls.length, 1);
  assert.deepEqual(await second.json(), { results: [] });
});

test('a chave não aparece no cache nem nas respostas', async () => {
  const response = await get('/movie/603');
  const text = JSON.stringify([...store.keys(), ...response.headers]) + await response.text();
  assert.equal(text.includes(KEY), false);
});

test('erros do TMDB não vão para o cache', async () => {
  reply = () => new Response('{}', { status: 500 });
  assert.equal((await get('/movie/603')).status, 502);
  reply = () => new Response('{}', { status: 404 });
  assert.equal((await get('/movie/999')).status, 404);
  assert.equal(store.size, 0);
});

test('chave recusada ou ausente e falta de conexão viram erro do servidor, sem detalhes', async () => {
  console.error = () => {};
  reply = () => new Response('{}', { status: 401 });
  assert.equal((await get('/movie/603')).status, 502);
  reply = () => { throw new Error(`falha em ?api_key=${KEY}`); };
  const response = await get('/movie/603');
  assert.equal(response.status, 502);
  assert.equal((await response.text()).includes(KEY), false);
  assert.equal((await get('/movie/603', { env: { TMDB_KEY: '' } })).status, 500);
});

test('o limite de chamadas responde 429 com CORS, para o site mostrar a mensagem', async () => {
  const response = await get('/movie/603', { env: { RATE_LIMITER: { limit: async () => ({ success: false }) } } });
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('access-control-allow-origin'), SITE);
  assert.equal(calls.length, 0);
});

test('aceita os filtros da tela Descobrir', async () => {
  const query = {
    with_watch_providers: '8|1899', 'primary_release_date.lte': '2026-12-15', 'vote_average.gte': '7',
    'vote_count.gte': '200', 'with_runtime.gte': '1', 'with_runtime.lte': '90',
  };
  await get('/discover/movie?' + new URLSearchParams(query));
  for (const [name, value] of Object.entries(query)) assert.equal(calls[0].url.searchParams.get(name), value);
});

test('a lista de plataformas vai só com o necessário', async () => {
  reply = () => Response.json({ results: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 0, display_priorities: { US: 1 } }] });
  const response = await get('/watch/providers/movie');
  assert.equal(calls[0].url.searchParams.get('watch_region'), 'BR');
  assert.deepEqual(await response.json(), { results: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 0 }] });
});

test('as plataformas de um filme vão só com o Brasil', async () => {
  reply = () => Response.json({ id: 603, results: { BR: { flatrate: [{ provider_id: 8 }] }, US: { rent: [] } } });
  const first = await get('/movie/603/watch/providers');
  assert.deepEqual(await first.json(), { results: { BR: { flatrate: [{ provider_id: 8 }] } } });
  assert.equal((await get('/movie/603/watch/providers')).headers.get('x-cache'), 'HIT');
  reply = () => Response.json({ id: 1, results: {} });
  assert.deepEqual(await (await get('/movie/1/watch/providers')).json(), { results: { BR: {} } });
});

test('a raiz informa que o serviço está no ar', async () => {
  const response = await get('/', { origin: null });
  assert.deepEqual(await response.json(), { status: 'ok' });
});
