// Painel de administração: lista, busca, papel e bloqueio de usuários.
import { listUsers, setRole, setBlocked, removeUserRecord } from './session.js';
import { CONSOLE_USERS_URL } from './firebase.js';
import { escapeHtml } from './format.js';
import { showToast } from './ui.js';
import { authErrorMessage } from './validation.js';
import { filterUsers, userStats, describeStats, providerLabel, formatDateTime } from './users.js';

export function renderAdmin(view, current) {
  const myId = current.user.uid;
  view.innerHTML = `
    <section class="admin">
      <header class="listing-head">
        <h1>Usuários</h1>
        <p id="admin-stats" role="status">Carregando usuários…</p>
      </header>

      <form class="admin-filters" id="admin-filters" role="search" novalidate>
        <div class="field">
          <label for="admin-query">Buscar</label>
          <input id="admin-query" name="query" type="search" placeholder="Nome ou e-mail" autocomplete="off">
        </div>
        <div class="field">
          <label for="admin-role">Papel</label>
          <select id="admin-role" name="role">
            <option value="todos">Todos</option>
            <option value="admin">Administradores</option>
            <option value="user">Usuários</option>
          </select>
        </div>
        <div class="field">
          <label for="admin-status">Situação</label>
          <select id="admin-status" name="status">
            <option value="todos">Todas</option>
            <option value="ativos">Ativos</option>
            <option value="bloqueados">Bloqueados</option>
          </select>
        </div>
        <button class="btn btn-outline" type="button" data-reload>Atualizar lista</button>
      </form>

      <div class="table-wrap">
        <table class="users-table">
          <thead>
            <tr>
              <th scope="col">Usuário</th>
              <th scope="col">Login</th>
              <th scope="col">Cadastro</th>
              <th scope="col">Último acesso</th>
              <th scope="col">Papel</th>
              <th scope="col">Situação</th>
              <th scope="col"><span class="visually-hidden">Ações</span></th>
            </tr>
          </thead>
          <tbody id="admin-rows"></tbody>
        </table>
      </div>

      <p class="admin-note">
        Para excluir uma conta de vez: bloqueie o usuário aqui, exclua a conta no
        <a href="${CONSOLE_USERS_URL}" target="_blank" rel="noopener">console do Firebase</a>
        e depois use "Apagar registro" para tirá-lo desta lista. Se você apagar o registro sem excluir a conta,
        a pessoa consegue entrar de novo como usuário comum.
      </p>
    </section>`;

  const stats = view.querySelector('#admin-stats');
  const rows = view.querySelector('#admin-rows');
  const filters = view.querySelector('#admin-filters');
  let users = [];

  const rowMarkup = (user) => {
    const isMe = user.id === myId;
    const isAdmin = user.role === 'admin';
    const who = escapeHtml(user.name || user.email);
    const actions = isMe
      ? '<span class="muted">Você</span>'
      : `
        <button class="btn btn-outline btn-small" type="button" data-action="role" data-id="${user.id}">
          ${isAdmin ? 'Remover administrador' : 'Tornar administrador'}<span class="visually-hidden">: ${who}</span>
        </button>
        <button class="btn btn-outline btn-small${user.blocked ? '' : ' btn-danger'}" type="button" data-action="block" data-id="${user.id}">
          ${user.blocked ? 'Desbloquear' : 'Bloquear'}<span class="visually-hidden">: ${who}</span>
        </button>
        ${user.blocked ? `<button class="btn btn-small btn-danger" type="button" data-action="remove" data-id="${user.id}">
          Apagar registro<span class="visually-hidden">: ${who}</span></button>` : ''}`;
    return `
      <tr${user.blocked ? ' class="is-blocked"' : ''}>
        <td><strong>${escapeHtml(user.name || '–')}</strong>${isMe ? ' <span class="tag">Você</span>' : ''}
          <span class="muted user-email">${escapeHtml(user.email)}</span></td>
        <td>${escapeHtml(providerLabel(user.providers))}</td>
        <td>${formatDateTime(user.createdAt)}</td>
        <td>${formatDateTime(user.lastLoginAt)}</td>
        <td><span class="tag${isAdmin ? ' tag-admin' : ''}">${isAdmin ? 'Administrador' : 'Usuário'}</span></td>
        <td><span class="tag ${user.blocked ? 'tag-blocked' : 'tag-active'}">${user.blocked ? 'Bloqueado' : 'Ativo'}</span></td>
        <td class="actions">${actions}</td>
      </tr>`;
  };

  function renderRows() {
    const visible = filterUsers(users, Object.fromEntries(new FormData(filters)));
    stats.textContent = describeStats(userStats(users));
    rows.innerHTML = visible.length
      ? visible.map(rowMarkup).join('')
      : '<tr><td colspan="7" class="empty">Nenhum usuário encontrado com esses filtros.</td></tr>';
  }

  async function load() {
    stats.textContent = 'Carregando usuários…';
    try {
      users = await listUsers();
      renderRows();
    } catch (error) {
      stats.textContent = authErrorMessage(error);
      rows.innerHTML = '';
    }
  }

  filters.addEventListener('input', renderRows);
  filters.addEventListener('submit', (event) => event.preventDefault());
  view.querySelector('[data-reload]').addEventListener('click', load);

  rows.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const user = users.find((item) => item.id === button.dataset.id);
    if (!user) return;
    const label = user.name || user.email;

    try {
      if (button.dataset.action === 'role') {
        const role = user.role === 'admin' ? 'user' : 'admin';
        if (role === 'admin' && !confirm(`Tornar ${label} administrador? A pessoa poderá ver e gerenciar todos os usuários.`)) return;
        button.disabled = true;
        await setRole(user.id, role);
        user.role = role;
        showToast(role === 'admin' ? `${label} agora é administrador.` : `${label} deixou de ser administrador.`);
      }

      if (button.dataset.action === 'block') {
        const blocked = !user.blocked;
        if (blocked && !confirm(`Bloquear ${label}? A pessoa perde o acesso à conta até ser desbloqueada.`)) return;
        button.disabled = true;
        await setBlocked(user.id, blocked);
        user.blocked = blocked;
        showToast(blocked ? `${label} foi bloqueado.` : `${label} foi desbloqueado.`);
      }

      if (button.dataset.action === 'remove') {
        if (!confirm(`Apagar o registro e os favoritos de ${label}?\n\nFaça isso só depois de excluir a conta no console do Firebase. Não dá para desfazer.`)) return;
        button.disabled = true;
        await removeUserRecord(user.id);
        users = users.filter((item) => item.id !== user.id);
        showToast(`Registro de ${label} apagado.`);
      }
      renderRows();
    } catch (error) {
      button.disabled = false;
      showToast(authErrorMessage(error));
    }
  });

  load();
}
