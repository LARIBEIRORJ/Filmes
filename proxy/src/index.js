// Intermediário entre o site e a API do TMDB (Cloudflare Workers).
// Guarda a chave em segredo e repassa só as consultas que o site usa.

const TMDB_URL = 'https://api.themoviedb.org/3';

// Outros sites não conseguem usar este serviço pelo navegador. Fora dele a
// origem pode ser falsificada: quem contém o abuso é o limite de chamadas.
const ORIGINS = new Set([
  'https://laribeirorj.github.io',
  'http://localhost:5500',
  'http://127.0.0.1:5500',
]);

const HOUR = 3600;
const BROWSER_CACHE = 300; // segundos no navegador de cada pessoa
const TIMEOUT = 8000;
const MAX_PAGE = 500; // limite da API do TMDB
const MAX_VALUE_LENGTH = 200;

// allow: parâmetros aceitos do site. fixed: valores que o site não pode mudar.
// ttl: por quanto tempo a resposta fica no cache da Cloudflare.
// reduce: descarta o que o site não usa, quando a resposta do TMDB é grande.
const ROUTES = [
  { path: /^\/genre\/movie\/list$/, ttl: 24 * HOUR },
  { path: /^\/trending\/movie\/week$/, allow: ['page'], ttl: HOUR },
  { path: /^\/movie\/(now_playing|popular|top_rated)$/, allow: ['page', 'region'], ttl: HOUR },
  {
    path: /^\/discover\/movie$/,
    allow: [
      'page', 'sort_by', 'with_genres', 'watch_region', 'with_watch_monetization_types', 'with_watch_providers',
      'primary_release_date.gte', 'primary_release_date.lte', 'vote_average.gte', 'vote_count.gte',
      'with_runtime.gte', 'with_runtime.lte',
    ],
    fixed: { include_adult: 'false' },
    ttl: HOUR,
  },
  { path: /^\/search\/movie$/, allow: ['page', 'query'], fixed: { include_adult: 'false' }, ttl: HOUR },
  {
    path: /^\/movie\/\d{1,10}$/,
    fixed: {
      append_to_response: 'credits,videos,release_dates,recommendations,watch/providers',
      include_video_language: 'pt,en',
    },
    ttl: 6 * HOUR,
  },
  {
    path: /^\/watch\/providers\/movie$/,
    fixed: { watch_region: 'BR' },
    ttl: 24 * HOUR,
    reduce: ({ results }) => ({
      results: results.map(({ provider_id, provider_name, logo_path, display_priority }) =>
        ({ provider_id, provider_name, logo_path, display_priority })),
    }),
  },
  {
    path: /^\/movie\/\d{1,10}\/watch\/providers$/,
    ttl: 6 * HOUR,
    reduce: ({ results }) => ({ results: { BR: results.BR ?? {} } }),
  },
];

// Monta os parâmetros sempre na mesma ordem, para consultas iguais dividirem o cache.
// Retorna null se algum valor for inválido.
function buildParams(route, received) {
  const params = new URLSearchParams();
  for (const name of route.allow ?? []) {
    const value = received.get(name);
    if (!value) continue;
    if (value.length > MAX_VALUE_LENGTH) return null;
    if (name === 'page' && !(/^\d{1,3}$/.test(value) && value >= 1 && value <= MAX_PAGE)) return null;
    params.set(name, value);
  }
  for (const [name, value] of Object.entries({ language: 'pt-BR', ...route.fixed })) params.set(name, value);
  return params;
}

function fetchTmdb(path, params, key) {
  const url = new URL(TMDB_URL + path);
  url.search = params;
  const headers = { accept: 'application/json' };
  // O token v4 começa com "eyJ"; a chave v3 só funciona no endereço.
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  else url.searchParams.set('api_key', key);
  return fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT) });
}

const json = (status, body, headers = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

async function handle(request, env, ctx, url) {
  const route = ROUTES.find(({ path }) => path.test(url.pathname));
  if (!route) return json(404, { error: 'Consulta não disponível.' });
  const params = buildParams(route, url.searchParams);
  if (!params) return json(400, { error: 'Parâmetro inválido.' });

  if (env.RATE_LIMITER) {
    const ip = request.headers.get('cf-connecting-ip') ?? 'desconhecido';
    const { success } = await env.RATE_LIMITER.limit({ key: ip });
    if (!success) return json(429, { error: 'Muitas consultas seguidas.' }, { 'Retry-After': '60' });
  }

  // A chave de cache não leva a chave do TMDB.
  const cacheKey = new Request(`${url.origin}${url.pathname}?${params}`);
  const cached = await caches.default.match(cacheKey);
  if (cached) return publicResponse(cached, 'HIT');

  const key = (env.TMDB_KEY ?? '').trim();
  if (!key) {
    console.error('TMDB_KEY não foi cadastrada.');
    return json(500, { error: 'Serviço sem configuração.' });
  }

  let upstream;
  try {
    upstream = await fetchTmdb(url.pathname, params, key);
  } catch (error) {
    console.error('TMDB inacessível:', error.name); // a mensagem poderia conter o endereço com a chave
    return json(502, { error: 'O TMDB não respondeu.' });
  }
  if (!upstream.ok) {
    if (upstream.status === 404) return json(404, { error: 'Não encontrado no TMDB.' });
    console.error('TMDB respondeu', upstream.status);
    return json(502, { error: 'O TMDB respondeu com erro.' });
  }

  const body = route.reduce ? JSON.stringify(route.reduce(await upstream.json())) : upstream.body;
  const response = new Response(body, {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${route.ttl}` },
  });
  ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
  return publicResponse(response, 'MISS');
}

function publicResponse(response, cacheStatus) {
  const copy = new Response(response.body, response);
  copy.headers.set('Cache-Control', `public, max-age=${BROWSER_CACHE}`);
  copy.headers.set('X-Cache', cacheStatus);
  return copy;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/') return json(200, { status: 'ok' });

    const origin = request.headers.get('Origin');
    if (!ORIGINS.has(origin)) return json(403, { error: 'Origem não autorizada.' });

    const response = request.method === 'GET'
      ? await handle(request, env, ctx, url)
      : json(405, { error: 'Método não permitido.' }, { Allow: 'GET' });
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Vary', 'Origin');
    return response;
  },
};
