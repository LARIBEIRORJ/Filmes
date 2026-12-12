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

// Classificação indicativa brasileira, quando o TMDB tiver.
export function brazilianCertification(releaseDates) {
  const br = releaseDates?.results?.find((entry) => entry.iso_3166_1 === 'BR');
  return br?.release_dates?.find((release) => release.certification)?.certification || '';
}

// Prefere trailer dublado/legendado em português; senão, o primeiro do YouTube.
export function pickTrailer(videos) {
  const youtube = (videos?.results || []).filter((video) => video.site === 'YouTube');
  const trailers = youtube.filter((video) => video.type === 'Trailer');
  const pool = trailers.length ? trailers : youtube;
  return pool.find((video) => video.iso_639_1 === 'pt') || pool[0] || null;
}
