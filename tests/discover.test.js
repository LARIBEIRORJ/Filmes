import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFilters, filtersHash, hasFilters, discoverParams, choosePlatforms, createPlatformStore, matchPlatforms, yearLabel,
} from '../js/discover.js';

const today = '2026-12-15';
const params = (query, platforms = []) => discoverParams(parseFilters(query), platforms, today);

test('parseFilters lê a URL e ignora valores inválidos', () => {
  assert.deepEqual(parseFilters('genero=35&nota=7&gratis=1&plataformas=8.1899'), {
    genero: '35', ano: '', nota: '7', duracao: '', ordem: '', gratis: true, plataformas: [8, 1899],
  });
  assert.deepEqual(parseFilters('genero=abc&ano=1&nota=99&duracao=x&ordem=y&gratis=2'), {
    genero: '', ano: '', nota: '', duracao: '', ordem: '', gratis: false, plataformas: null,
  });
  assert.equal(parseFilters('plataformas=<img>').plataformas, null);
});

test('filtersHash reproduz os mesmos filtros', () => {
  const filters = parseFilters('genero=35&ano=2010s&nota=7&duracao=90&ordem=nota&gratis=1&plataformas=8.1899');
  const hash = filtersHash(filters);
  assert.deepEqual(parseFilters(hash.split('?')[1]), filters);
  assert.equal(filtersHash(parseFilters('')), '#/descobrir');
});

test('hasFilters não conta a ordem nem as plataformas', () => {
  assert.equal(hasFilters(parseFilters('ordem=nota&plataformas=8')), false);
  assert.equal(hasFilters(parseFilters('gratis=1')), true);
});

test('sem filtros, lista só filmes já lançados, por popularidade', () => {
  assert.deepEqual(params(''), { sort_by: 'popularity.desc', 'primary_release_date.lte': today });
});

test('com plataformas, aceita assinatura e grátis, mas não aluguel', () => {
  const result = params('', [8, 1899]);
  assert.equal(result.with_watch_providers, '8|1899');
  assert.equal(result.watch_region, 'BR');
  assert.equal(result.with_watch_monetization_types, 'flatrate|free|ads');
});

test('só grátis funciona com e sem plataformas', () => {
  assert.equal(params('gratis=1').with_watch_monetization_types, 'free|ads');
  assert.equal(params('gratis=1').watch_region, 'BR');
  assert.equal(params('gratis=1', [2302]).with_watch_providers, '2302');
});

test('ano e década viram intervalo, sem passar de hoje', () => {
  assert.equal(params('ano=1999')['primary_release_date.gte'], '1999-01-01');
  assert.equal(params('ano=1999')['primary_release_date.lte'], '1999-12-31');
  assert.equal(params('ano=1990s')['primary_release_date.lte'], '1999-12-31');
  assert.equal(params('ano=2026')['primary_release_date.lte'], today);
});

test('yearLabel escreve anos e décadas', () => {
  assert.equal(yearLabel('1990s'), '1990 a 1999');
  assert.equal(yearLabel('2026'), '2026');
});

test('nota exige um mínimo de votos', () => {
  assert.equal(params('nota=7')['vote_average.gte'], '7');
  assert.ok(params('nota=7')['vote_count.gte'] >= 100);
  assert.ok(params('ordem=nota')['vote_count.gte'] >= 100);
  assert.equal(params('')['vote_count.gte'], undefined);
});

test('duração ignora filmes sem duração informada', () => {
  assert.equal(params('duracao=90')['with_runtime.lte'], 90);
  assert.ok(params('duracao=90')['with_runtime.gte'] > 0);
  assert.equal(params('duracao=longo')['with_runtime.gte'], 121);
});

const provider = (provider_id, provider_name, display_priority) =>
  ({ provider_id, provider_name, display_priority, logo_path: `/${provider_id}.jpg` });

test('choosePlatforms tira lojas e repetidas e põe as principais na frente', () => {
  const list = choosePlatforms([
    provider(2, 'Apple TV Store', 1), provider(10, 'Amazon Video', 2), provider(47, 'Looke', 3),
    provider(1796, 'Netflix Standard with Ads', 4), provider(2303, 'Paramount Plus Premium', 5),
    provider(582, 'Paramount+ Amazon Channel', 6), provider(531, 'Paramount Plus', 7),
    provider(2156, 'Telecine Amazon Channel', 8), provider(2142, 'MGM+ Apple TV Channel', 9),
    provider(2141, 'MGM Plus Amazon Channel', 10), provider(2302, 'Mercado Play', 78), provider(8, 'Netflix', 99),
  ]);
  assert.deepEqual(list.map((item) => item.id), [8, 531, 2302, 47, 2156, 2142]);
  assert.deepEqual(list[0], { id: 8, name: 'Netflix', logo: '/8.jpg' });
});

test('createPlatformStore guarda, alterna e ignora dados corrompidos', () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const store = createPlatformStore(storage);
  assert.deepEqual(store.all(), []);
  store.save([8, 337]);
  assert.deepEqual(createPlatformStore(storage).all(), [8, 337]);
  data.set('sessao:plataformas', '["<b>", 8, -1, null]');
  assert.deepEqual(store.all(), [8]);
  data.set('sessao:plataformas', '{quebrado');
  assert.deepEqual(store.all(), []);
});

test('matchPlatforms mostra só as marcadas, sem aluguel, e avisa se é grátis', () => {
  const groups = {
    free: [{ id: 2302, name: 'Mercado Play' }], subscription: [{ id: 8, name: 'Netflix' }, { id: 337, name: 'Disney Plus' }],
    rent: [{ id: 119 }], buy: [],
  };
  const both = matchPlatforms(groups, [8, 2302, 119]);
  assert.deepEqual(both.providers.map((item) => item.id), [2302, 8]);
  assert.equal(both.free, true);
  assert.equal(matchPlatforms(groups, [8]).free, false);
});
