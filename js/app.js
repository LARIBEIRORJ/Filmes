import { tmdb, imageUrl } from './api.js';
import { createFavorites, createMemoryFavorites, mergeFavorites } from './favorites.js';
import { showToast } from './ui.js';
import { shareLink } from './share.js';
import { parseRoute, createScreens } from './screens.js';
import {
  escapeHtml, releaseYear, formatRating, formatRuntime, formatDate,
  brazilianCertification, pickTrailer, groupProviders,
  localIsoDate, addDays, isReleased, splitByRelease, formatPremiere, providerLink,
} from './format.js';
import {
  parseFilters, filtersHash, hasFilters, discoverParams, choosePlatforms, createPlatformStore, matchPlatforms,
  yearLabel, FEATURED, ORDERS, DURATIONS, RATINGS,
} from './discover.js';

const MAX_PAGES = 500; // limite imposto pela API do TMDB

const view = document.querySelector('#view');
const genreBar = document.querySelector('#genres');
const searchForm = document.querySelector('#search-form');
const searchInput = document.querySelector('#search-input');

const localFavorites = createFavorites(); // de quem não entrou na conta
let favorites = localFavorites; // troca para os favoritos da conta após o login
let currentUid; // undefined até o Firebase responder; null = ninguém logado
let lastContentHash = '#/'; // para onde voltar depois de entrar

// Telas de conta: carregadas sob demanda, para o catálogo não depender do Firebase.
const ACCOUNT_ROUTES = new Set(['entrar', 'cadastro', 'recuperar-senha', 'perfil', 'admin']);
let accountModule;
const loadAccount = () => (accountModule ??= import('./account.js'));
const movieCache = new Map(); // id -> resumo do filme, para o botão de favorito dos cartões
let genres = [];
const platformStore = createPlatformStore();
let platformList; // promessa com as plataformas do Brasil, buscada uma vez
const providerCache = new Map(); // id do filme -> promessa com onde assistir
let routeToken = 0; // descarta respostas de rotas que o usuário já deixou
const screens = createScreens(); // telas visitadas, para voltar ao mesmo ponto
let currentKey; // entrada do histórico que está na tela
let currentHash;
let keptScreen = null; // { usesPlatforms } quando a tela atual pode ser guardada; null = desenhar de novo ao voltar

const LISTS = {
  'em-alta': { title: 'Em alta nesta semana', load: (page) => tmdb.trending(page), hero: true },
  'em-cartaz': { title: 'Em cartaz', load: (page) => tmdb.list('now_playing', page) },
  'populares': { title: 'Populares', load: (page) => tmdb.list('popular', page) },
  'melhores': { title: 'Mais bem avaliados', load: (page) => tmdb.list('top_rated', page) },
  'em-breve': {
    title: 'Em breve',
    subtitle: 'Filmes que ainda vão estrear, dos mais aguardados para os menos.',
    load: (page) => tmdb.upcoming(addDays(localIsoDate(), 1), page),
    split: false,
  },
  'gratis': {
    title: 'Grátis para assistir',
    subtitle: 'Filmes que você pode ver de graça em alguma plataforma no Brasil, com ou sem anúncios.',
    load: (page) => tmdb.free(page),
  },
};

/* ---------- Ícones ---------- */

const heartIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.2 12.9A4.9 4.9 0 0 1 11.1 6l.9.9.9-.9a4.9 4.9 0 0 1 6.9 6.9Z"/></svg>';
const shareIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg>';
const starIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/></svg>';

/* ---------- Pedaços de interface ---------- */

function posterMarkup(path, title, size = 'w342') {
  const src = imageUrl(path, size);
  return src
    ? `<img src="${src}" alt="" loading="lazy" decoding="async">`
    : `<span class="poster-fallback">${escapeHtml(title)}</span>`;
}

// platforms: reserva o espaço dos logos, preenchido quando o cartão aparece na tela.
function cardMarkup(movie, { platforms = false, free = false } = {}) {
  movieCache.set(movie.id, movie);
  const saved = favorites.has(movie.id);
  const premiere = isReleased(movie.release_date)
    ? ''
    : `<span class="premiere">${escapeHtml(formatPremiere(movie.release_date))}</span>`;
  return `
    <li class="card">
      <a class="card-link" href="#/filme/${movie.id}">
        <div class="poster">${posterMarkup(movie.poster_path, movie.title)}${premiere}
          ${platforms ? `<span class="card-platforms" data-platforms="${movie.id}"></span>` : ''}
          ${free ? freeBadge : ''}</div>
        <h3 class="card-title">${escapeHtml(movie.title)}</h3>
        <p class="card-meta">
          <span>${releaseYear(movie.release_date)}</span>
          <span class="rating" aria-label="Nota ${formatRating(movie.vote_average)} de 10">${starIcon}${formatRating(movie.vote_average)}</span>
        </p>
      </a>
      <button class="fav-toggle" type="button" data-fav="${movie.id}" aria-pressed="${saved}"
        aria-label="${saved ? 'Remover dos favoritos' : 'Salvar nos favoritos'}: ${escapeHtml(movie.title)}">${heartIcon}</button>
    </li>`;
}

const freeBadge = '<span class="free-badge">Grátis</span>';

function statusMarkup(message, { retry = false } = {}) {
  return `
    <div class="status" role="status">
      <p>${escapeHtml(message)}</p>
      ${retry ? '<button class="btn" type="button" data-retry>Tentar de novo</button>' : ''}
    </div>`;
}

function heroMarkup(movie) {
  return `
    <section class="hero" aria-labelledby="hero-title">
      <img class="hero-img" src="${imageUrl(movie.backdrop_path, 'w1280')}" alt="" onerror="this.remove()">
      <div class="hero-body">
        <p class="hero-kicker">Destaque da semana</p>
        <h2 class="hero-title" id="hero-title">${escapeHtml(movie.title)}</h2>
        <p class="hero-overview">${escapeHtml(movie.overview)}</p>
        <a class="btn btn-light" href="#/filme/${movie.id}">Ver detalhes</a>
      </div>
    </section>`;
}

function providerListMarkup(providers, movie, tmdbLink) {
  const mine = new Set(platformStore.all());
  const sorted = providers.toSorted((a, b) => mine.has(b.id) - mine.has(a.id));
  return `<ul class="providers">${sorted.map((provider) => {
    const { url, search } = providerLink(provider, movie.title, tmdbLink);
    const note = (provider.withAds ? '<small>Com anúncios</small>' : '')
      + (mine.has(provider.id) ? '<small class="mine">Sua plataforma</small>' : '');
    const content = `
      ${provider.logo ? `<img src="${imageUrl(provider.logo, 'w92')}" alt="" loading="lazy">` : ''}
      <span>${escapeHtml(provider.name)}${note}</span>`;
    if (!url) return `<li class="provider">${content}</li>`;
    const label = search
      ? `Procurar “${movie.title}” em ${provider.name}`
      : `Ver no TMDB o link de ${provider.name} para “${movie.title}”`;
    return `<li><a class="provider provider-link" href="${escapeHtml(url)}" target="_blank" rel="noopener"
      title="${escapeHtml(label)}">${content}</a></li>`;
  }).join('')}
  </ul>`;
}

function watchMarkup(groups, movie) {
  const paid = [
    ['Por assinatura', groups.subscription],
    ['Para alugar', groups.rent],
    ['Para comprar', groups.buy],
  ].filter(([, providers]) => providers.length);
  const available = groups.free.length || paid.length;

  return `
    <section class="detail-section watch" aria-labelledby="watch-title">
      <h2 id="watch-title">Onde assistir no Brasil</h2>
      ${available ? `
        <div class="watch-groups">
          <div class="watch-group watch-free">
            <h3>Grátis</h3>
            ${groups.free.length
              ? providerListMarkup(groups.free, movie, groups.link)
              : '<p class="watch-empty">Nenhuma plataforma oferece este filme de graça agora.</p>'}
          </div>
          <div class="watch-group watch-paid">
            <h3>Pago</h3>
            ${paid.length
              ? paid.map(([label, providers]) => `<h4>${label}</h4>${providerListMarkup(providers, movie, groups.link)}`).join('')
              : '<p class="watch-empty">Nenhuma opção paga no momento.</p>'}
          </div>
        </div>`
        : `<p class="watch-empty">${isReleased(movie.release_date)
          ? 'Este filme não está em nenhuma plataforma de streaming no Brasil agora.'
          : `Este filme ainda não estreou${movie.release_date ? ` (estreia em ${formatDate(movie.release_date)})` : ''}. As plataformas aparecem aqui quando ele for lançado.`}</p>`}
      ${available ? `<p class="watch-hint">Toque numa plataforma para procurar o filme nela. Algumas pedem login.
        Quando a plataforma não permite busca por link, abrimos a página do TMDB com o link direto.</p>` : ''}
      <p class="watch-credit">
        Disponibilidade fornecida pelo <a href="https://www.justwatch.com/br" target="_blank" rel="noopener">JustWatch</a>.
        ${groups.link ? `<a href="${escapeHtml(groups.link)}" target="_blank" rel="noopener">Abrir os links de cada plataforma no TMDB</a>` : ''}
      </p>
    </section>`;
}

/* ---------- Telas ---------- */

// split: filmes ainda não lançados vão para um bloco separado, abaixo dos lançados.
// root: onde desenhar; a tela Descobrir usa só a parte de baixo, com título h2.
// onPage: recebe a grade depois que cada página é desenhada.
// A lista só escreve nos próprios elementos: se a pessoa sair antes da resposta,
// a página termina de carregar na tela guardada.
function renderList({
  title, subtitle = '', load, hero = false, split = true, emptyMessage, card = {}, onPage,
}, root = view) {
  const heading = root === view ? 'h1' : 'h2';
  root.innerHTML = `
    <div id="hero-slot"></div>
    <section class="listing">
      <header class="listing-head">
        <${heading}>${escapeHtml(title)}</${heading}>
        ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
      </header>
      <h2 class="listing-subhead" id="released-title" hidden>Já lançados</h2>
      <ul class="grid" id="grid"></ul>
      <section class="upcoming-block" id="upcoming" aria-labelledby="upcoming-title" hidden>
        <h2 class="listing-subhead" id="upcoming-title">Ainda não lançados</h2>
        <p class="listing-note">Filmes desta lista que ainda não estrearam.</p>
        <ul class="grid" id="grid-upcoming"></ul>
      </section>
      <div class="more" id="more"></div>
    </section>`;

  const grid = root.querySelector('#grid');
  const upcomingGrid = root.querySelector('#grid-upcoming');
  const more = root.querySelector('#more');
  const heroSlot = root.querySelector('#hero-slot');
  const upcomingBlock = root.querySelector('#upcoming');
  const releasedTitle = root.querySelector('#released-title');
  let page = 1;

  async function loadPage() {
    more.innerHTML = statusMarkup('Carregando filmes…');
    try {
      const data = await load(page);
      const today = localIsoDate();
      const { released, upcoming } = split
        ? splitByRelease(data.results, today)
        : { released: data.results, upcoming: [] };

      if (page === 1 && hero) {
        // Prefere destacar um filme que já dá para assistir.
        const featured = released.find((movie) => movie.backdrop_path)
          || data.results.find((movie) => movie.backdrop_path);
        if (featured) heroSlot.innerHTML = heroMarkup(featured);
      }
      if (page === 1 && !data.results.length) {
        more.innerHTML = statusMarkup(emptyMessage || 'Nenhum filme nesta lista por enquanto.');
        return;
      }

      grid.insertAdjacentHTML('beforeend', released.map((movie) => cardMarkup(movie, card)).join(''));
      upcomingGrid.insertAdjacentHTML('beforeend', upcoming.map((movie) => cardMarkup(movie, card)).join(''));
      const hasUpcoming = upcomingGrid.children.length > 0;
      upcomingBlock.hidden = !hasUpcoming;
      // O título "Já lançados" só faz sentido quando existem os dois blocos.
      releasedTitle.hidden = !(hasUpcoming && grid.children.length);
      const hasMore = page < Math.min(data.total_pages, MAX_PAGES);
      more.innerHTML = hasMore ? '<button class="btn" type="button" data-more>Carregar mais filmes</button>' : '';
      page += 1;
      onPage?.(grid);
    } catch (error) {
      more.innerHTML = statusMarkup(error.message, { retry: true });
    }
  }

  more.addEventListener('click', (event) => {
    if (event.target.closest('[data-more], [data-retry]')) loadPage();
  });
  loadPage();
}

/* ---------- Descobrir ---------- */

const option = (value, label, selected) =>
  `<option value="${value}"${value === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`;

function filterSelect(name, label, anyLabel, options, selected) {
  return `
    <label class="filter${selected ? ' is-on' : ''}"><span>${label}</span>
      <select name="${name}">${option('', anyLabel, selected)}${options.map(([value, text]) => option(value, text, selected)).join('')}</select>
    </label>`;
}

// selected: um ano fora da lista, vindo de um link, também aparece no filtro.
function yearOptions(selected) {
  const current = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, index) => String(current - index));
  const values = [...years, '2010s', '2000s', '1990s', '1980s', '1970s', '1960s', '1950s'];
  if (selected && !values.includes(selected)) values.push(selected);
  return values.map((value) => [value, yearLabel(value)]);
}

const genreOptions = () => genres.map((genre) => [String(genre.id), genre.name]);

function platformMarkup(platform, on) {
  return `<li><button class="platform" type="button" data-platform="${platform.id}" aria-pressed="${on}">
    <img src="${imageUrl(platform.logo, 'w92')}" alt="" width="52" height="52">
    <span>${escapeHtml(platform.name)}</span><small>${on ? 'Marcada' : 'Adicionar'}</small></button></li>`;
}

function renderDiscover(query) {
  let filters = parseFilters(query);
  // Num link compartilhado valem as plataformas do link, sem mexer nas da pessoa.
  const selected = () => filters.plataformas ?? platformStore.all();
  const years = yearOptions(filters.ano);

  view.innerHTML = `
    <section class="discover-band">
      <div class="discover-inner">
        <h1>O que tem no que você assina</h1>
        <p id="discover-lead"></p>
        <ul class="platforms" id="platforms" aria-label="Plataformas"></ul>
        <button class="more-platforms" id="more-platforms" type="button" aria-expanded="false" hidden></button>
      </div>
    </section>
    <form class="filters" id="filters" aria-label="Filtros">
      <label class="filter filter-check"><input type="checkbox" name="gratis" value="1"${filters.gratis ? ' checked' : ''}><span>Só grátis</span></label>
      ${filterSelect('genero', 'Gênero', 'Todos', genreOptions(), filters.genero)}
      ${filterSelect('ano', 'Ano', 'Qualquer', years, filters.ano)}
      ${filterSelect('nota', 'Nota', 'Qualquer', RATINGS.map((value) => [value, `${value} ou mais`]), filters.nota)}
      ${filterSelect('duracao', 'Duração', 'Qualquer', Object.entries(DURATIONS).map(([value, { label }]) => [value, label]), filters.duracao)}
      ${filterSelect('ordem', 'Ordenar por', ORDERS[''].label, Object.entries(ORDERS).filter(([value]) => value).map(([value, { label }]) => [value, label]), filters.ordem)}
      <button class="text-button" type="button" data-clear>Limpar filtros</button>
      <button class="text-button" type="button" data-share-list>Compartilhar lista</button>
    </form>
    <div id="discover-list"></div>`;

  const form = view.querySelector('#filters');
  const listRoot = view.querySelector('#discover-list');
  const platformsRoot = view.querySelector('#platforms');
  const moreButton = view.querySelector('#more-platforms');

  // O gênero do link pode chegar antes da lista de gêneros.
  if (!genres.length) view.addEventListener('genres-loaded', () => {
    form.genero.innerHTML = option('', 'Todos', filters.genero) + genreOptions().map(([value, text]) => option(value, text, filters.genero)).join('');
  }, { once: true });

  function updateControls() {
    const shared = filters.plataformas !== null;
    view.querySelector('#discover-lead').innerHTML = shared
      ? 'Esta lista foi compartilhada com você e usa outras plataformas. <button class="text-button" type="button" data-use-mine>Usar as minhas</button>'
      : 'Marque suas plataformas uma vez. A lista mostra só o que você já pode ver.';
    form.querySelectorAll('select').forEach((select) => select.closest('.filter').classList.toggle('is-on', Boolean(select.value)));
    form.gratis.closest('.filter').classList.toggle('is-on', form.gratis.checked);
    form.querySelector('[data-clear]').hidden = !hasFilters(filters);
    const ids = selected();
    platformsRoot.querySelectorAll('[data-platform]').forEach((button) => {
      const on = ids.includes(Number(button.dataset.platform));
      button.setAttribute('aria-pressed', String(on));
      button.querySelector('small').textContent = on ? 'Marcada' : 'Adicionar';
    });
  }

  function loadList() {
    const platforms = selected();
    const params = discoverParams(filters, platforms, localIsoDate());
    renderList({
      title: platforms.length ? 'Para ver agora' : filters.gratis ? 'Grátis para ver agora' : 'Todos os filmes',
      subtitle: platforms.length ? '' : filters.gratis ? 'Em qualquer plataforma, com ou sem anúncios.' : 'Nenhuma plataforma marcada ainda.',
      load: (page) => tmdb.discover(params, page),
      split: false,
      card: { platforms: platforms.length > 0, free: filters.gratis },
      onPage: (grid) => showCardPlatforms(grid, platforms),
      emptyMessage: 'Nenhum filme com essa combinação. Tire um filtro ou marque mais plataformas.',
    }, listRoot);
  }

  function apply(changes) {
    filters = { ...filters, ...changes };
    history.replaceState(history.state, '', filtersHash(filters));
    currentHash = location.hash;
    lastContentHash = location.hash;
    updateControls();
    loadList();
  }

  function togglePlatform(id) {
    const ids = selected();
    const next = ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
    if (filters.plataformas) apply({ plataformas: next.length ? next : null });
    else {
      platformStore.save(next);
      screens.forget((screen) => screen.usesPlatforms); // mostram as plataformas antigas
      apply({});
    }
  }

  async function loadPlatforms() {
    try {
      platformList ??= tmdb.platforms().then(({ results }) => choosePlatforms(results));
      const list = await platformList;
      const ids = selected();
      const isMain = (item) => FEATURED.includes(item.id) || ids.includes(item.id);
      const main = list.filter(isMain);
      const others = list.filter((item) => !isMain(item));
      platformsRoot.innerHTML = main.map((item) => platformMarkup(item, ids.includes(item.id))).join('');
      moreButton.hidden = !others.length;
      moreButton.textContent = `Ver mais ${others.length} plataformas`;
      moreButton.addEventListener('click', () => {
        const count = platformsRoot.children.length;
        platformsRoot.insertAdjacentHTML('beforeend', others.map((item) => platformMarkup(item, selected().includes(item.id))).join(''));
        moreButton.hidden = true;
        platformsRoot.children[count].querySelector('button').focus();
      }, { once: true });
    } catch (error) {
      console.error(error);
      platformList = undefined; // tenta de novo na próxima visita à tela
      platformsRoot.innerHTML = '<li class="platforms-error">Não foi possível carregar as plataformas agora. Os filtros abaixo continuam funcionando.</li>';
    }
  }

  form.addEventListener('change', () => {
    const data = Object.fromEntries(new FormData(form));
    apply({ genero: data.genero, ano: data.ano, nota: data.nota, duracao: data.duracao, ordem: data.ordem, gratis: data.gratis === '1' });
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('click', async (event) => {
    if (event.target.closest('[data-clear]')) {
      ['genero', 'ano', 'nota', 'duracao'].forEach((name) => { form[name].value = ''; });
      form.gratis.checked = false;
      apply({ genero: '', ano: '', nota: '', duracao: '', gratis: false });
      form.gratis.focus();
    }
    if (event.target.closest('[data-share-list]')) {
      const platforms = selected();
      const hash = filtersHash({ ...filters, plataformas: platforms.length ? platforms : null });
      announceShare(await shareLink({ title: 'Lista de filmes no Sessão', url: `${location.origin}${location.pathname}${hash}` }), 'Link da lista copiado.');
    }
  });
  view.querySelector('.discover-band').addEventListener('click', (event) => {
    const button = event.target.closest('[data-platform]');
    if (button) togglePlatform(Number(button.dataset.platform));
    if (event.target.closest('[data-use-mine]')) {
      apply({ plataformas: null });
      platformsRoot.querySelector('button')?.focus();
    }
  });

  updateControls();
  loadPlatforms();
  loadList();
}

// Logos das plataformas marcadas, buscados só para os cartões que aparecem na tela.
function showCardPlatforms(root, platforms) {
  const slots = root.querySelectorAll('[data-platforms]:not([data-watched])');
  const observer = new IntersectionObserver((entries) => {
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }) => {
      observer.unobserve(target);
      fillCardPlatforms(target, platforms);
    });
  }, { rootMargin: '200px' });
  slots.forEach((slot) => {
    slot.dataset.watched = '';
    observer.observe(slot);
  });
}

async function fillCardPlatforms(slot, platforms) {
  const id = Number(slot.dataset.platforms);
  if (!providerCache.has(id)) providerCache.set(id, tmdb.watchProviders(id));
  try {
    const { free, providers } = matchPlatforms(groupProviders(await providerCache.get(id)), platforms);
    slot.innerHTML = providers.slice(0, 4).map((provider) =>
      `<img src="${imageUrl(provider.logo, 'w92')}" alt="${escapeHtml(provider.name)}" title="${escapeHtml(provider.name)}">`).join('');
    if (free && !slot.parentElement.querySelector('.free-badge')) slot.insertAdjacentHTML('afterend', freeBadge);
  } catch {
    providerCache.delete(id); // o cartão continua útil sem os logos
  }
}

function renderFavorites() {
  const list = favorites.all();
  list.forEach((movie) => movieCache.set(movie.id, movie));
  view.innerHTML = `
    <section class="listing">
      <header class="listing-head">
        <h1>Favoritos</h1>
        <p>${list.length ? `${list.length} ${list.length === 1 ? 'filme salvo' : 'filmes salvos'} ${currentUid ? 'na sua conta' : 'neste navegador'}.` : ''}
          ${currentUid ? '' : ' <a href="#/entrar">Entre na sua conta</a> para ver seus favoritos em qualquer aparelho.'}</p>
      </header>
      ${list.length
        ? `<ul class="grid">${list.map((movie) => cardMarkup(movie)).join('')}</ul>`
        : `<div class="status"><p>Você ainda não salvou nenhum filme. Toque no coração de um pôster para guardá-lo aqui.</p>
           <a class="btn" href="#/">Descobrir filmes</a></div>`}
    </section>`;
}

async function renderDetail(id, token) {
  view.innerHTML = statusMarkup('Carregando filme…');
  let movie;
  try {
    movie = await tmdb.details(id);
  } catch (error) {
    if (token !== routeToken) return;
    const message = error.status === 404 ? 'Este filme não existe no TMDB.' : error.message;
    view.innerHTML = statusMarkup(message, { retry: error.status !== 404 });
    view.querySelector('[data-retry]')?.addEventListener('click', () => renderDetail(id, token));
    return;
  }
  if (token !== routeToken) return;

  movieCache.set(movie.id, movie);
  document.title = `${movie.title} · Sessão`;

  const directors = (movie.credits?.crew || []).filter((person) => person.job === 'Director');
  const cast = (movie.credits?.cast || []).slice(0, 12);
  const trailer = pickTrailer(movie.videos);
  const certification = brazilianCertification(movie.release_dates);
  const recommendations = (movie.recommendations?.results || []).slice(0, 12);
  const saved = favorites.has(movie.id);
  const backdrop = imageUrl(movie.backdrop_path, 'w1280');

  const facts = [
    releaseYear(movie.release_date),
    formatRuntime(movie.runtime),
  ].filter(Boolean);

  view.innerHTML = `
    <article class="detail">
      <div class="detail-banner">${backdrop ? `<img src="${backdrop}" alt="" onerror="this.remove()">` : ''}</div>
      <div class="detail-body">
        <div class="detail-poster poster">${posterMarkup(movie.poster_path, movie.title, 'w500')}</div>
        <div class="detail-info">
          <h1 class="detail-title">${escapeHtml(movie.title)}</h1>
          ${movie.original_title !== movie.title ? `<p class="detail-original">Título original: ${escapeHtml(movie.original_title)}</p>` : ''}
          <p class="detail-facts">
            ${certification ? `<span class="certification" title="Classificação indicativa">${escapeHtml(certification)}</span>` : ''}
            ${facts.map((fact) => `<span>${escapeHtml(fact)}</span>`).join('')}
            <span class="rating">${starIcon}${formatRating(movie.vote_average)}<small>/10 · ${movie.vote_count.toLocaleString('pt-BR')} votos</small></span>
          </p>
          ${movie.genres.length ? `<ul class="detail-genres">${movie.genres.map((genre) =>
            `<li><a class="chip" href="#/genero/${genre.id}">${escapeHtml(genre.name)}</a></li>`).join('')}</ul>` : ''}
          ${movie.tagline ? `<p class="detail-tagline">${escapeHtml(movie.tagline)}</p>` : ''}
          <p class="detail-overview">${escapeHtml(movie.overview || 'O TMDB ainda não tem sinopse em português para este filme.')}</p>
          <dl class="detail-credits">
            ${directors.length ? `<div><dt>Direção</dt><dd>${directors.map((person) => escapeHtml(person.name)).join(', ')}</dd></div>` : ''}
            ${movie.release_date ? `<div><dt>Lançamento</dt><dd>${formatDate(movie.release_date)}</dd></div>` : ''}
          </dl>
          <div class="detail-actions">
            ${trailer ? `<a class="btn" href="https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}" target="_blank" rel="noopener">Assistir ao trailer</a>` : ''}
            <button class="btn btn-outline fav-button" type="button" data-fav="${movie.id}" aria-pressed="${saved}">
              ${heartIcon}<span>${saved ? 'Remover dos favoritos' : 'Salvar nos favoritos'}</span>
            </button>
            <button class="btn btn-outline" type="button" data-share="${movie.id}">${shareIcon}<span>Compartilhar</span></button>
          </div>
        </div>
      </div>

      ${watchMarkup(groupProviders(movie['watch/providers']), movie)}

      ${cast.length ? `
        <section class="detail-section">
          <h2>Elenco</h2>
          <ul class="cast">${cast.map((person) => `
            <li>
              <div class="cast-photo">${imageUrl(person.profile_path, 'w185')
                ? `<img src="${imageUrl(person.profile_path, 'w185')}" alt="" loading="lazy">`
                : `<span aria-hidden="true">${escapeHtml(person.name.charAt(0))}</span>`}</div>
              <p class="cast-name">${escapeHtml(person.name)}</p>
              <p class="cast-role">${escapeHtml(person.character)}</p>
            </li>`).join('')}
          </ul>
        </section>` : ''}

      ${recommendations.length ? `
        <section class="detail-section">
          <h2>Quem gostou também viu</h2>
          <ul class="grid">${recommendations.map((movie) => cardMarkup(movie)).join('')}</ul>
        </section>` : ''}
    </article>`;
  keptScreen = { usesPlatforms: true };
}

/* ---------- Gêneros ---------- */

async function loadGenres() {
  try {
    ({ genres } = await tmdb.genres());
    genreBar.innerHTML = `<ul>${genres.map((genre) =>
      `<li><a class="chip" href="#/genero/${genre.id}">${escapeHtml(genre.name)}</a></li>`).join('')}</ul>`;
    genreBar.hidden = isDiscover();
    markActiveLinks();
    view.dispatchEvent(new Event('genres-loaded'));
  } catch (error) {
    console.error(error); // sem gêneros o resto do app continua funcionando
  }
}

/* ---------- Rotas ---------- */

const currentRoute = () => parseRoute(location.hash);

// A página inicial é a tela Descobrir; uma rota desconhecida também cai nela.
const KNOWN_ROUTES = new Set(['filme', 'favoritos', 'busca', 'genero', ...ACCOUNT_ROUTES, ...Object.keys(LISTS)]);
const isDiscover = () => !KNOWN_ROUTES.has(currentRoute().name);

function markActiveLinks() {
  const hash = isDiscover() ? '#/' : location.hash;
  document.querySelectorAll('.main-nav a, .genres a').forEach((link) => {
    const active = link.getAttribute('href') === hash;
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

/* ---------- Voltar para o mesmo ponto ---------- */

// O navegador mudaria a rolagem antes de a tela voltar; aqui ela é reposta à mão.
history.scrollRestoration = 'manual';

// A chave fica na entrada do histórico: um link cria uma entrada sem chave, e voltar
// encontra a chave de antes. O horário evita repetir chaves depois de recarregar.
const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const markEntry = (key) => history.replaceState({ ...history.state, key }, '');

function leaveScreen() {
  const { scrollY } = window;
  if (!keptScreen) {
    screens.save(currentKey, { scrollY });
    return;
  }
  const focused = view.contains(document.activeElement) ? document.activeElement : null;
  screens.save(currentKey, {
    ...keptScreen, scrollY, focused, title: document.title, nodes: [...view.childNodes],
  });
  view.replaceChildren();
}

function restoreScreen({ nodes, title, focused, usesPlatforms }) {
  view.replaceChildren(...nodes);
  document.title = title;
  keptScreen = { usesPlatforms };
  syncFavoriteButtons(); // os favoritos podem ter mudado em outra tela
  focused?.focus({ preventScroll: true });
}

// O navegador pode avisar a mesma mudança por popstate e hashchange. O popstate também
// cobre duas entradas vizinhas com o mesmo endereço, como a mesma busca na tela Descobrir.
function navigate() {
  const key = history.state?.key;
  if (key && key === currentKey) return;
  // Um link para a tela que já está aberta troca a entrada do histórico e apaga a chave.
  if (!key && location.hash === currentHash) markEntry(currentKey);
  else route();
}

/* ---------- Troca de tela ---------- */

function route() {
  const key = history.state?.key;
  const leaving = currentKey !== undefined && key !== currentKey; // falso ao redesenhar a mesma tela
  if (leaving) leaveScreen();
  const saved = leaving ? screens.take(key) : undefined;
  currentKey = key ?? newKey();
  currentHash = location.hash;
  if (!key) markEntry(currentKey);

  const token = ++routeToken;
  const { name, param, query } = currentRoute();
  document.title = 'Sessão · Catálogo de filmes';
  markActiveLinks();
  genreBar.hidden = isDiscover() || !genres.length; // a tela Descobrir tem o próprio filtro de gênero
  searchInput.value = name === 'busca' ? param : '';
  if (!ACCOUNT_ROUTES.has(name)) lastContentHash = location.hash || '#/';

  if (saved?.nodes) restoreScreen(saved);
  else renderRoute({ name, param, query }, token);

  // Sem a tela guardada, só os favoritos já estão completos neste momento.
  const top = saved?.nodes || name === 'favoritos' ? saved?.scrollY ?? 0 : 0;
  window.scrollTo({ top, behavior: 'instant' });
}

function renderRoute({ name, param, query }, token) {
  keptScreen = null;
  if (ACCOUNT_ROUTES.has(name)) {
    renderAccount(name, token);
  } else if (name === 'filme' && /^\d+$/.test(param)) {
    renderDetail(Number(param), token); // passa a ser guardada quando termina de carregar
  } else if (name === 'favoritos') {
    renderFavorites();
  } else if (name === 'busca' && param) {
    keptScreen = { usesPlatforms: false };
    renderList({
      title: `Resultados para “${param}”`,
      load: (page) => tmdb.search(param, page),
      emptyMessage: `Nenhum filme encontrado para “${param}”. Confira a grafia ou tente o título original.`,
    });
  } else if (name === 'genero' && param) {
    const genre = genres.find((item) => String(item.id) === param);
    keptScreen = { usesPlatforms: false };
    renderList({
      title: genre ? `Filmes de ${genre.name.toLowerCase()}` : 'Filmes por gênero',
      subtitle: 'Ordenados por popularidade.',
      load: (page) => tmdb.byGenre(param, page),
    });
  } else if (Object.hasOwn(LISTS, name)) {
    keptScreen = { usesPlatforms: false };
    renderList(LISTS[name]);
  } else {
    keptScreen = { usesPlatforms: true };
    renderDiscover(query);
  }
}

async function renderAccount(name, token) {
  view.innerHTML = statusMarkup('Carregando…');
  try {
    const account = await loadAccount();
    if (token === routeToken) account.render(name, view, { returnTo: lastContentHash });
  } catch {
    if (token === routeToken) view.innerHTML = statusMarkup('Não foi possível carregar o login agora. Verifique sua conexão e recarregue a página.');
  }
}

/* ---------- Conta e favoritos ---------- */

function syncFavoriteButtons() {
  document.querySelectorAll('[data-fav]').forEach((el) => {
    const movie = movieCache.get(Number(el.dataset.fav));
    const saved = favorites.has(Number(el.dataset.fav));
    el.setAttribute('aria-pressed', String(saved));
    const label = saved ? 'Remover dos favoritos' : 'Salvar nos favoritos';
    const text = el.querySelector('span');
    if (text) text.textContent = label;
    else if (movie) el.setAttribute('aria-label', `${label}: ${movie.title}`);
  });
}

// A lista já desfez a mudança; aqui a tela volta a mostrar o que está salvo.
function syncFailed(error) {
  console.error(error);
  showToast('Não foi possível atualizar os favoritos da sua conta. Verifique sua conexão.');
  if (currentRoute().name === 'favoritos') renderFavorites();
  else syncFavoriteButtons();
}

// Ao entrar: carrega os favoritos da conta e junta os que estavam no navegador.
async function useAccountFavorites(account, uid) {
  const cloud = await account.loadFavorites(uid);
  const local = localFavorites.all();
  const cloudIds = new Set(cloud.map((movie) => movie.id));
  const missing = local.filter((movie) => !cloudIds.has(movie.id));
  if (missing.length) await account.saveFavorites(uid, missing);
  localFavorites.clear();
  favorites = createMemoryFavorites(mergeFavorites(cloud, missing), {
    onAdd: (movie) => account.saveFavorite(uid, movie),
    onRemove: (id) => account.removeFavorite(uid, id),
    onError: syncFailed,
  });
  if (missing.length) {
    showToast(missing.length === 1
      ? '1 favorito deste navegador foi salvo na sua conta.'
      : `${missing.length} favoritos deste navegador foram salvos na sua conta.`);
  }
}

async function handleSession(account, current, info = {}) {
  const { name } = currentRoute();
  if (info.blocked && name !== 'entrar' && name !== 'cadastro') {
    showToast('Esta conta está bloqueada. Fale com o administrador do Sessão.');
  }
  const uid = current?.user?.uid ?? null;
  if (uid === currentUid) return; // mesma pessoa (ex.: trocou o nome)
  currentUid = uid;

  if (uid && current.profile) {
    try {
      await useAccountFavorites(account, uid);
    } catch (error) {
      console.error(error);
      showToast('Não foi possível carregar os favoritos da sua conta. Recarregue a página.');
    }
  } else {
    favorites = localFavorites;
  }
  if (uid !== currentUid) return; // a sessão mudou de novo enquanto carregava
  syncFavoriteButtons();
  const route_ = currentRoute().name;
  if (route_ === 'favoritos' || ACCOUNT_ROUTES.has(route_)) route();
}

function initAccount() {
  loadAccount()
    .then((account) => account.init({
      menu: document.querySelector('#account'),
      onChange: (current, info) => handleSession(account, current, info),
    }))
    .catch((error) => console.error('Login indisponível:', error));
}

/* ---------- Eventos globais ---------- */

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-fav]');
  if (!button) return;
  const movie = movieCache.get(Number(button.dataset.fav));
  if (!movie) return;

  const saved = favorites.toggle(movie);
  document.querySelectorAll(`[data-fav="${movie.id}"]`).forEach((el) => {
    el.setAttribute('aria-pressed', String(saved));
    const label = saved ? 'Remover dos favoritos' : 'Salvar nos favoritos';
    const text = el.querySelector('span');
    if (text) text.textContent = label;
    else el.setAttribute('aria-label', `${label}: ${movie.title}`);
  });
  if (!saved && currentRoute().name === 'favoritos') renderFavorites();
});

document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-share]');
  if (!button) return;
  const movie = movieCache.get(Number(button.dataset.share));
  if (!movie) return;
  const url = `${location.origin}${location.pathname}#/filme/${movie.id}`;
  announceShare(await shareLink({ title: movie.title, url }), 'Link do filme copiado.');
});

function announceShare(result, copiedMessage) {
  if (result === 'copied') showToast(copiedMessage);
  if (result === 'failed') showToast('Não foi possível copiar o link. Copie o endereço na barra do navegador.');
}

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (query) location.hash = `#/busca/${encodeURIComponent(query)}`;
});

/* ---------- Início ---------- */

// Versões antigas guardavam aqui a chave do TMDB de cada pessoa.
localStorage.removeItem('sessao:tmdb-chave');

initAccount();
window.addEventListener('popstate', navigate);
window.addEventListener('hashchange', navigate);
route();
loadGenres().then(() => {
  // O título da página de gênero depende da lista de gêneros.
  if (currentRoute().name === 'genero') route();
});
