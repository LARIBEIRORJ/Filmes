// Cliente mínimo da API v3 do TMDB.
// Aceita tanto a "Chave da API" (v3) quanto o "Token de leitura" (v4, começa com "eyJ").

const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_URL = 'https://image.tmdb.org/t/p';

let credential = '';

export function setCredential(value) {
  credential = String(value || '').trim();
}

export const isBearerToken = (value) => value.startsWith('eyJ');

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
  const query = { language: 'pt-BR', ...params };
  const headers = { accept: 'application/json' };

  if (isBearerToken(credential)) {
    headers.Authorization = `Bearer ${credential}`;
  } else {
    query.api_key = credential;
  }

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  }

  let response;
  try {
    response = await fetch(url, { headers });
  } catch {
    throw new ApiError(0, 'Sem conexão com o TMDB. Verifique sua internet e tente de novo.');
  }

  if (!response.ok) {
    const message = response.status === 401
      ? 'A chave da API foi recusada pelo TMDB.'
      : `O TMDB respondeu com erro ${response.status}.`;
    throw new ApiError(response.status, message);
  }
  return response.json();
}

export const tmdb = {
  validate: () => request('/configuration'),
  genres: () => request('/genre/movie/list'),
  trending: (page = 1) => request('/trending/movie/week', { page }),
  list: (kind, page = 1) => request(`/movie/${kind}`, { page, region: 'BR' }),
  byGenre: (genreId, page = 1) =>
    request('/discover/movie', { with_genres: genreId, sort_by: 'popularity.desc', include_adult: false, page }),
  // Disponíveis de graça (com ou sem anúncios) em alguma plataforma no Brasil.
  free: (page = 1) =>
    request('/discover/movie', {
      watch_region: 'BR', with_watch_monetization_types: 'free|ads',
      sort_by: 'popularity.desc', include_adult: false, page,
    }),
  // Ainda não lançados: estreia original a partir de `fromDate` (AAAA-MM-DD).
  upcoming: (fromDate, page = 1) =>
    request('/discover/movie', {
      'primary_release_date.gte': fromDate,
      sort_by: 'popularity.desc', include_adult: false, page,
    }),
  search: (query, page = 1) => request('/search/movie', { query, include_adult: false, page }),
  details: (id) =>
    request(`/movie/${id}`, {
      append_to_response: 'credits,videos,release_dates,recommendations,watch/providers',
      include_video_language: 'pt,en',
    }),
};
