import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml, releaseYear, formatRating, formatRuntime, formatDate,
  brazilianCertification, pickTrailer,
} from '../js/format.js';

test('escapeHtml neutraliza HTML vindo da API', () => {
  assert.equal(escapeHtml('<b>"Tom & Jerry"</b>'), '&lt;b&gt;&quot;Tom &amp; Jerry&quot;&lt;/b&gt;');
  assert.equal(escapeHtml(null), '');
});

test('releaseYear extrai o ano ou avisa quando não há data', () => {
  assert.equal(releaseYear('2024-03-01'), '2024');
  assert.equal(releaseYear(''), 'Sem data');
});

test('formatRating usa vírgula decimal e traço para nota zerada', () => {
  assert.equal(formatRating(7.834), '7,8');
  assert.equal(formatRating(8), '8,0');
  assert.equal(formatRating(0), '–');
});

test('formatRuntime converte minutos em horas', () => {
  assert.equal(formatRuntime(135), '2h 15min');
  assert.equal(formatRuntime(120), '2h');
  assert.equal(formatRuntime(45), '45min');
  assert.equal(formatRuntime(0), '');
});

test('formatDate escreve a data por extenso sem deslocar o dia', () => {
  assert.equal(formatDate('2024-01-01'), '1 de janeiro de 2024');
});

test('brazilianCertification pega a classificação do Brasil', () => {
  const releaseDates = { results: [
    { iso_3166_1: 'US', release_dates: [{ certification: 'PG-13' }] },
    { iso_3166_1: 'BR', release_dates: [{ certification: '' }, { certification: '14' }] },
  ] };
  assert.equal(brazilianCertification(releaseDates), '14');
  assert.equal(brazilianCertification({ results: [] }), '');
});

test('pickTrailer prefere trailer em português no YouTube', () => {
  const videos = { results: [
    { site: 'Vimeo', type: 'Trailer', iso_639_1: 'pt', key: 'v' },
    { site: 'YouTube', type: 'Teaser', iso_639_1: 'pt', key: 'teaser' },
    { site: 'YouTube', type: 'Trailer', iso_639_1: 'en', key: 'en' },
    { site: 'YouTube', type: 'Trailer', iso_639_1: 'pt', key: 'pt' },
  ] };
  assert.equal(pickTrailer(videos).key, 'pt');
  assert.equal(pickTrailer({ results: [] }), null);
});
