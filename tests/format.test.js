import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeHtml, releaseYear, formatRating, formatRuntime, formatDate,
  brazilianCertification, pickTrailer, groupProviders,
  localIsoDate, addDays, isReleased, splitByRelease, formatPremiere, providerLink,
} from '../js/format.js';

test('providerLink abre a busca da plataforma com o título do filme', () => {
  const tmdbPage = 'https://www.themoviedb.org/movie/238/watch?locale=BR';
  const link = (name) => providerLink({ name }, 'O Poderoso Chefão', tmdbPage);

  assert.deepEqual(link('Netflix'), { url: 'https://www.netflix.com/search?q=O%20Poderoso%20Chef%C3%A3o', search: true });
  assert.equal(link('Netflix Standard with Ads').url.startsWith('https://www.netflix.com/search?q='), true);
  assert.equal(link('Amazon Prime Video').url.startsWith('https://www.primevideo.com/search?phrase='), true);
  // Canais vendidos pela Amazon abrem no Prime Video, mesmo com o nome de outra plataforma.
  assert.equal(link('Paramount+ Amazon Channel').url.startsWith('https://www.primevideo.com/'), true);
  assert.equal(link('Apple TV Store').url.startsWith('https://tv.apple.com/br/search?term='), true);
  assert.equal(link('Globoplay').url.startsWith('https://globoplay.globo.com/busca/?q='), true);
  assert.equal(link('Paramount Plus Premium').url.startsWith('https://www.paramountplus.com/br/search/?q='), true);
});

test('providerLink usa a página do TMDB quando a plataforma não tem busca por link', () => {
  const tmdbPage = 'https://www.themoviedb.org/movie/238/watch?locale=BR';
  assert.deepEqual(providerLink({ name: 'Disney Plus' }, 'Filme', tmdbPage), { url: tmdbPage, search: false });
  assert.deepEqual(providerLink({ name: 'Plataforma Nova' }, 'Filme', ''), { url: '', search: false });
});

test('localIsoDate usa a data local no formato AAAA-MM-DD', () => {
  assert.equal(localIsoDate(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
});

test('addDays avança dias, virando mês e ano', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
});

test('isReleased: lançado até hoje; sem data conta como não lançado', () => {
  assert.equal(isReleased('2026-12-12', '2026-12-12'), true);
  assert.equal(isReleased('1999-03-31', '2026-12-12'), true);
  assert.equal(isReleased('2026-12-13', '2026-12-12'), false);
  assert.equal(isReleased('', '2026-12-12'), false);
  assert.equal(isReleased(undefined, '2026-12-12'), false);
});

test('splitByRelease separa mantendo a ordem original', () => {
  const movies = [
    { id: 1, release_date: '2026-12-15' },
    { id: 2, release_date: '2024-01-01' },
    { id: 3, release_date: '' },
    { id: 4, release_date: '2026-12-12' },
  ];
  const { released, upcoming } = splitByRelease(movies, '2026-12-12');
  assert.deepEqual(released.map((m) => m.id), [2, 4]);
  assert.deepEqual(upcoming.map((m) => m.id), [1, 3]);
});

test('formatPremiere mostra o ano só quando a estreia é em outro ano', () => {
  assert.equal(formatPremiere('2026-12-15', '2026-12-12'), 'Estreia 15 de dez.');
  assert.equal(formatPremiere('2027-03-11', '2026-12-12'), 'Estreia 11 de mar. de 2027');
  assert.equal(formatPremiere('', '2026-12-12'), 'Sem data de estreia');
});

test('groupProviders separa grátis de pago, no Brasil', () => {
  const provider = (id, name, priority) => ({ provider_id: id, provider_name: name, logo_path: `/${id}.png`, display_priority: priority });
  const watch = { results: {
    US: { flatrate: [provider(9, 'Só nos EUA', 1)] },
    BR: {
      link: 'https://www.themoviedb.org/movie/1/watch?locale=BR',
      free: [provider(1, 'Grátis TV', 5)],
      ads: [provider(2, 'Pluto TV', 2), provider(1, 'Grátis TV', 5)],
      flatrate: [provider(8, 'Netflix', 3), provider(119, 'Prime Video', 1)],
      rent: [provider(2, 'Apple TV', 4)],
      buy: [provider(3, 'Amazon Video', 6)],
    },
  } };

  const groups = groupProviders(watch);
  assert.equal(groups.link, 'https://www.themoviedb.org/movie/1/watch?locale=BR');
  assert.deepEqual(groups.free.map((p) => [p.name, Boolean(p.withAds)]), [['Pluto TV', true], ['Grátis TV', false]]);
  assert.deepEqual(groups.subscription.map((p) => p.name), ['Prime Video', 'Netflix']);
  assert.deepEqual(groups.rent.map((p) => p.name), ['Apple TV']);
  assert.deepEqual(groups.buy.map((p) => p.logo), ['/3.png']);
});

test('groupProviders devolve listas vazias quando não há dados do país', () => {
  assert.deepEqual(groupProviders({ results: {} }), { link: '', free: [], subscription: [], rent: [], buy: [] });
  assert.deepEqual(groupProviders(undefined).free, []);
});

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
