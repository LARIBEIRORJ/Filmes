// Cliente da API do TMDB. As consultas passam pelo intermediário da pasta proxy/,
// que guarda a chave em segredo e fixa o idioma em português.

const BASE_URL = 'https://sessao-tmdb.sessao-filmes.workers.dev';
const IMAGE_URL = 'https://image.tmdb.org/t/p';

export function imageUrl(path, size = 'w500') {
  return path ? `${IMAGE_URL}/${size}${path}` : null;
}

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(path, params = {}) {
  const url = new URL(BASE_URL + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  }

  let response;
  try {
    response = await fetch(url, { headers: { accept: 'application/json' } });
  } catch {
    throw new ApiError(0, 'Não foi possível carregar os filmes. Verifique sua internet e tente de novo.');
  }

  if (!response.ok) {
    const message = response.status === 429
      ? 'Muitas consultas seguidas. Espere um minuto e tente de novo.'
      : 'O catálogo está indisponível agora. Tente de novo em instantes.';
    throw new ApiError(response.status, message);
  }
  return response.json();
}

export const tmdb = {
  genres: () => request('/genre/movie/list'),
  trending: (page = 1) => request('/trending/movie/week', { page }),
  list: (kind, page = 1) => request(`/movie/${kind}`, { page, region: 'BR' }),
  byGenre: (genreId, page = 1) =>
    request('/discover/movie', { with_genres: genreId, sort_by: 'popularity.desc', page }),
  // Disponíveis de graça (com ou sem anúncios) em alguma plataforma no Brasil.
  free: (page = 1) =>
    request('/discover/movie', {
      watch_region: 'BR', with_watch_monetization_types: 'free|ads',
      sort_by: 'popularity.desc', page,
    }),
  // Ainda não lançados: estreia original a partir de `fromDate` (AAAA-MM-DD).
  upcoming: (fromDate, page = 1) =>
    request('/discover/movie', {
      'primary_release_date.gte': fromDate,
      sort_by: 'popularity.desc', page,
    }),
  // Filtros montados por discoverParams, em discover.js.
  discover: (params, page = 1) => request('/discover/movie', { ...params, page }),
  platforms: () => request('/watch/providers/movie'),
  watchProviders: (id) => request(`/movie/${id}/watch/providers`),
  search: (query, page = 1) => request('/search/movie', { query, page }),
  // O intermediário já pede junto elenco, vídeos, recomendações e onde assistir.
  details: (id) => request(`/movie/${id}`),
};
