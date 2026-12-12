const ratingFormat = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

export function releaseYear(date) {
  return date ? date.slice(0, 4) : 'Sem data';
}

export function formatRating(vote) {
  return vote ? ratingFormat.format(vote) : '–';
}

export function formatRuntime(minutes) {
  if (!minutes) return '';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}min`;
  return rest ? `${hours}h ${rest}min` : `${hours}h`;
}

export function formatDate(date) {
  return date ? dateFormat.format(new Date(`${date}T00:00:00Z`)) : '';
}

/* ---------- Lançamento ---------- */

const premiereFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const premiereFormatWithYear = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Data de hoje no fuso de quem está usando, no formato da API (AAAA-MM-DD).
export function localIsoDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Usa a data de estreia original do filme, a mesma mostrada nos cartões.
// Filme sem data ainda não foi lançado.
export function isReleased(releaseDate, today = localIsoDate()) {
  return Boolean(releaseDate) && releaseDate <= today;
}

export function splitByRelease(movies, today = localIsoDate()) {
  return {
    released: movies.filter((movie) => isReleased(movie.release_date, today)),
    upcoming: movies.filter((movie) => !isReleased(movie.release_date, today)),
  };
}

export function formatPremiere(releaseDate, today = localIsoDate()) {
  if (!releaseDate) return 'Sem data de estreia';
  const date = new Date(`${releaseDate}T00:00:00Z`);
  const format = releaseDate.slice(0, 4) === today.slice(0, 4) ? premiereFormat : premiereFormatWithYear;
  return `Estreia ${format.format(date)}`;
}

// Classificação indicativa brasileira, quando o TMDB tiver.
export function brazilianCertification(releaseDates) {
  const br = releaseDates?.results?.find((entry) => entry.iso_3166_1 === 'BR');
  return br?.release_dates?.find((release) => release.certification)?.certification || '';
}

// Organiza as plataformas de streaming de um país (dados do JustWatch via TMDB)
// em grátis (com ou sem anúncios) e pago (assinatura, aluguel, compra).
export function groupProviders(watchProviders, country = 'BR') {
  const region = watchProviders?.results?.[country] || {};

  const read = (key, extra = {}) => (region[key] || []).map((provider) => ({
    id: provider.provider_id,
    name: provider.provider_name,
    logo: provider.logo_path,
    priority: provider.display_priority,
    ...extra,
  }));

  // Uma plataforma pode aparecer em "free" e "ads"; fica a primeira ocorrência.
  const unique = (providers) => {
    const seen = new Set();
    return providers
      .filter((provider) => !seen.has(provider.id) && seen.add(provider.id))
      .sort((a, b) => a.priority - b.priority);
  };

  return {
    link: region.link || '',
    free: unique([...read('free'), ...read('ads', { withAds: true })]),
    subscription: unique(read('flatrate')),
    rent: unique(read('rent')),
    buy: unique(read('buy')),
  };
}

// O TMDB não fornece links diretos para o filme em cada plataforma (são do
// JustWatch, sob contrato). Para as que aceitam busca por endereço, o link abre
// a busca já com o título. A ordem importa: canais vendidos dentro do Prime
// Video ("Paramount+ Amazon Channel") precisam cair na regra da Amazon.
const SEARCH_LINKS = [
  [/amazon|prime video/i, 'https://www.primevideo.com/search?phrase='],
  [/^netflix/i, 'https://www.netflix.com/search?q='],
  [/apple tv/i, 'https://tv.apple.com/br/search?term='],
  [/^globoplay/i, 'https://globoplay.globo.com/busca/?q='],
  [/^paramount/i, 'https://www.paramountplus.com/br/search/?q='],
  [/^looke$/i, 'https://www.looke.com.br/busca?q='],
  [/^mubi$/i, 'https://mubi.com/pt/search/films?query='],
];

// Sem busca por endereço, cai na página do TMDB, que lista os links diretos.
export function providerLink(provider, title, fallbackUrl = '') {
  const match = SEARCH_LINKS.find(([pattern]) => pattern.test(provider.name));
  return match
    ? { url: match[1] + encodeURIComponent(title), search: true }
    : { url: fallbackUrl, search: false };
}

// Prefere trailer dublado/legendado em português; senão, o primeiro do YouTube.
export function pickTrailer(videos) {
  const youtube = (videos?.results || []).filter((video) => video.site === 'YouTube');
  const trailers = youtube.filter((video) => video.type === 'Trailer');
  const pool = trailers.length ? trailers : youtube;
  return pool.find((video) => video.iso_639_1 === 'pt') || pool[0] || null;
}
