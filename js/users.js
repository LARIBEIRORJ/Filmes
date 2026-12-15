// Funções puras usadas no perfil e no painel de administração.

const PROVIDERS = new Map([['password', 'E-mail e senha'], ['google.com', 'Google']]);

// A lista vem do perfil, que a própria pessoa pode alterar: valores desconhecidos
// nunca são repassados para a tela.
export function providerLabel(providerIds) {
  const ids = Array.isArray(providerIds) ? providerIds : [];
  const labels = ids.map((id) => PROVIDERS.get(id) || 'Outro');
  return labels.length ? labels.join(' e ') : '–';
}

export function firstName(name = '') {
  return String(name).trim().split(/\s+/)[0] || '';
}

export function initial(name = '') {
  return (String(name).trim().charAt(0) || '?').toUpperCase();
}

const normalize = (value) => String(value ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().trim();

// role: 'todos' | 'admin' | 'user'; status: 'todos' | 'ativos' | 'bloqueados'
export function filterUsers(users, { query = '', role = 'todos', status = 'todos' } = {}) {
  const search = normalize(query);
  return users.filter((user) =>
    (!search || normalize(`${user.name} ${user.email}`).includes(search))
    && (role === 'todos' || user.role === role)
    && (status === 'todos' || (status === 'bloqueados') === Boolean(user.blocked)));
}

export function userStats(users) {
  return {
    total: users.length,
    admins: users.filter((user) => user.role === 'admin').length,
    blocked: users.filter((user) => user.blocked).length,
  };
}

const count = (n, one, many, none) => (n === 0 && none ? none : `${n} ${n === 1 ? one : many}`);

export function describeStats({ total, admins, blocked }) {
  return [
    count(total, 'usuário', 'usuários'),
    count(admins, 'administrador', 'administradores'),
    count(blocked, 'bloqueado', 'bloqueados', 'nenhum bloqueado'),
  ].join(', ');
}

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const longDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' });

export function formatDateTime(date) {
  return date instanceof Date && !Number.isNaN(date.getTime()) ? dateTime.format(date) : '–';
}

export function formatLongDate(date) {
  return date instanceof Date && !Number.isNaN(date.getTime()) ? longDate.format(date) : '–';
}
