// Regras da tela Descobrir: filtros na URL, consulta ao TMDB e plataformas da pessoa.
// Sem dependências do navegador, para poder ser testado no Node.

const STORAGE_KEY = 'sessao:plataformas';
const MIN_VOTES = 200; // sem isso, filmes com um único voto 10 sobem na lista
const MAX_PLATFORMS = 30;

export const ORDERS = {
  '': { label: 'Popularidade', sort: 'popularity.desc' },
  nota: { label: 'Melhor nota', sort: 'vote_average.desc', minVotes: MIN_VOTES },
  recentes: { label: 'Mais recentes', sort: 'primary_release_date.desc' },
};

// gte começa em 1 porque o TMDB usa 0 quando não sabe a duração.
export const DURATIONS = {
  90: { label: 'Até 1h30', gte: 1, lte: 90 },
  120: { label: 'Até 2h', gte: 1, lte: 120 },
  longo: { label: 'Mais de 2h', gte: 121 },
};

export const RATINGS = ['6', '7', '8'];

// '1990s' -> '1990 a 1999'
export function yearLabel(year) {
  const start = Number.parseInt(year, 10);
  return year.endsWith('s') ? `${start} a ${start + 9}` : year;
}

/* ---------- Filtros na URL ---------- */

const pick = (value, pattern) => (pattern.test(value ?? '') ? value : '');
const pickKey = (value, options) => (value && Object.hasOwn(options, value) ? value : '');
const validIds = (list) => [...new Set(list.filter((id) => Number.isInteger(id) && id > 0))].slice(0, MAX_PLATFORMS);

// plataformas só vem preenchido em link compartilhado; null = usar as da pessoa.
export function parseFilters(query = '') {
  const params = new URLSearchParams(query);
  const platforms = params.get('plataformas') ?? '';
  return {
    genero: pick(params.get('genero'), /^\d{1,6}$/),
    ano: pick(params.get('ano'), /^(19|20)\d\d$|^(19|20)\d0s$/),
    nota: RATINGS.includes(params.get('nota')) ? params.get('nota') : '',
    duracao: pickKey(params.get('duracao'), DURATIONS),
    ordem: pickKey(params.get('ordem'), ORDERS),
    gratis: params.get('gratis') === '1',
    plataformas: /^\d+(\.\d+)*$/.test(platforms) ? validIds(platforms.split('.').map(Number)) : null,
  };
}

export function filtersHash(filters) {
  const params = new URLSearchParams();
  for (const name of ['genero', 'ano', 'nota', 'duracao', 'ordem']) if (filters[name]) params.set(name, filters[name]);
  if (filters.gratis) params.set('gratis', '1');
  if (filters.plataformas?.length) params.set('plataformas', filters.plataformas.join('.'));
  const query = params.toString();
  return `#/descobrir${query ? `?${query}` : ''}`;
}

export const hasFilters = ({ genero, ano, nota, duracao, gratis }) => Boolean(genero || ano || nota || duracao || gratis);

/* ---------- Consulta ---------- */

const earlier = (a, b) => (a < b ? a : b);

export function discoverParams(filters, platforms, today) {
  const { sort, minVotes } = ORDERS[filters.ordem];
  const params = { sort_by: sort, 'primary_release_date.lte': today };

  if (filters.genero) params.with_genres = filters.genero;
  if (filters.ano) {
    const start = Number.parseInt(filters.ano, 10);
    const end = filters.ano.endsWith('s') ? start + 9 : start;
    params['primary_release_date.gte'] = `${start}-01-01`;
    params['primary_release_date.lte'] = earlier(`${end}-12-31`, today);
  }
  if (filters.nota) params['vote_average.gte'] = filters.nota;
  if (filters.nota || minVotes) params['vote_count.gte'] = MIN_VOTES;
  if (filters.duracao) {
    const { gte, lte } = DURATIONS[filters.duracao];
    params['with_runtime.gte'] = gte;
    if (lte) params['with_runtime.lte'] = lte;
  }
  if (platforms.length || filters.gratis) {
    params.watch_region = 'BR';
    params.with_watch_monetization_types = filters.gratis ? 'free|ads' : 'flatrate|free|ads';
  }
  if (platforms.length) params.with_watch_providers = platforms.join('|');
  return params;
}

/* ---------- Plataformas ---------- */

// Na ordem em que aparecem na barra; as outras ficam em "Ver todas".
export const FEATURED = [8, 1899, 119, 337, 531, 2302, 350, 283, 484];

// Lojas só alugam ou vendem; planos são a mesma plataforma com outro nome.
const STORES_AND_PLANS = /\bstore$|^amazon video$|^claro video$|google play|with ads$|premium$/i;
const CHANNEL = / (amazon|apple tv) channel$/i;
const baseName = (name) => name.replace(CHANNEL, '').replace(/\+/g, ' plus').replace(/\s+/g, ' ').trim().toLowerCase();

// Canais vendidos dentro do Prime Video ou da Apple TV só entram quando a
// plataforma não aparece sozinha (ex.: Telecine).
export function choosePlatforms(providers) {
  const rank = (id) => (FEATURED.includes(id) ? FEATURED.indexOf(id) : FEATURED.length);
  const candidates = providers
    .filter((item) => !STORES_AND_PLANS.test(item.provider_name))
    .sort((a, b) => CHANNEL.test(a.provider_name) - CHANNEL.test(b.provider_name) || a.display_priority - b.display_priority);
  const seen = new Set();
  return candidates
    .filter((item) => !seen.has(baseName(item.provider_name)) && seen.add(baseName(item.provider_name)))
    .sort((a, b) => rank(a.provider_id) - rank(b.provider_id))
    .map((item) => ({ id: item.provider_id, name: item.provider_name, logo: item.logo_path }));
}

// Plataformas marcadas pela pessoa: ficam no navegador.
export function createPlatformStore(storage = globalThis.localStorage) {
  return {
    all() {
      try {
        const list = JSON.parse(storage.getItem(STORAGE_KEY));
        return Array.isArray(list) ? validIds(list) : [];
      } catch {
        return [];
      }
    },
    save: (ids) => storage.setItem(STORAGE_KEY, JSON.stringify(validIds(ids))),
  };
}

// De um filme já agrupado por groupProviders, só o que está nas plataformas marcadas.
export function matchPlatforms(groups, platforms) {
  const mine = (list) => list.filter((provider) => platforms.includes(provider.id));
  const free = mine(groups.free);
  const ids = new Set(free.map((provider) => provider.id));
  return { free: free.length > 0, providers: [...free, ...mine(groups.subscription).filter((p) => !ids.has(p.id))] };
}
