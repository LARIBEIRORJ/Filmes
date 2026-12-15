// Telas de conta: entrar, cadastro, recuperação de senha, perfil e o menu do cabeçalho.
import * as session from './session.js';
import { renderAdmin } from './admin.js';
import { escapeHtml } from './format.js';
import { showToast } from './ui.js';
import {
  validateEmail, validateSignIn, validateSignUp, validatePasswordChange, passwordChecks, authErrorMessage,
} from './validation.js';
import { providerLabel, firstName, initial, formatLongDate } from './users.js';

export { loadFavorites, saveFavorite, saveFavorites, removeFavorite } from './session.js';

const EMAIL_HANDOFF = 'sessao:email-digitado';

/* ---------- Ícones ---------- */

const eyeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const eyeOffIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
const googleIcon = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5Z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44Z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5Z"/></svg>';

/* ---------- Comportamentos globais ---------- */

// Botão de olho: mostra ou esconde a senha do campo ao lado.
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-reveal]');
  if (!button) return;
  const input = document.getElementById(button.dataset.reveal);
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  button.setAttribute('aria-pressed', String(show));
  button.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
  button.innerHTML = show ? eyeOffIcon : eyeIcon;
  input.focus();
});

// Menu da conta: fecha ao clicar fora ou num item.
document.addEventListener('click', (event) => {
  const menu = document.querySelector('.account-menu[open]');
  if (menu && (!menu.contains(event.target) || event.target.closest('.account-panel a, .account-panel button'))) {
    menu.open = false;
  }
  if (event.target.closest('[data-logout]')) {
    session.logOut().then(() => {
      showToast('Você saiu da sua conta.');
      location.hash = '#/';
    });
  }
});

/* ---------- Menu do cabeçalho ---------- */

let menuElement = null;

export function init({ menu, onChange }) {
  menuElement = menu;
  session.onSessionChange((current, info) => {
    renderMenu(current);
    onChange(current, info);
  });
}

function renderMenu(current) {
  if (!menuElement) return;
  if (!current) {
    menuElement.innerHTML = '<a class="account-signin" href="#/entrar">Entrar</a>';
    return;
  }
  const name = current.profile?.name || current.user.displayName || current.user.email;
  menuElement.innerHTML = `
    <details class="account-menu">
      <summary aria-label="Menu da conta de ${escapeHtml(name)}">
        <span class="avatar" aria-hidden="true">${escapeHtml(initial(name))}</span>
        <span class="account-name">${escapeHtml(firstName(name))}</span>
      </summary>
      <div class="account-panel">
        <p class="account-email">${escapeHtml(current.user.email)}</p>
        <a href="#/perfil">Meu perfil</a>
        <a href="#/favoritos">Meus favoritos</a>
        ${session.isAdmin() ? '<a href="#/admin">Administração</a>' : ''}
        <button type="button" data-logout>Sair</button>
      </div>
    </details>`;
}

/* ---------- Pedaços de formulário ---------- */

function field({ id, name, label, type = 'text', autocomplete = 'off', value = '' }) {
  return `
    <div class="field">
      <label for="${id}">${label}</label>
      <input id="${id}" name="${name}" type="${type}" autocomplete="${autocomplete}" value="${escapeHtml(value)}"
        aria-describedby="${id}-error">
      <p class="field-error" id="${id}-error"></p>
    </div>`;
}

function passwordField({ id, name, label, autocomplete, extra = '' }) {
  return `
    <div class="field">
      <label for="${id}">${label}</label>
      <div class="password-wrap">
        <input id="${id}" name="${name}" type="password" autocomplete="${autocomplete}"
          aria-describedby="${id}-error${extra ? ` ${id}-checks` : ''}">
        <button class="reveal" type="button" data-reveal="${id}" aria-label="Mostrar senha" aria-pressed="false">${eyeIcon}</button>
      </div>
      ${extra}
      <p class="field-error" id="${id}-error"></p>
    </div>`;
}

const checklist = (id) => `
  <ul class="password-checks" id="${id}-checks" aria-label="Requisitos da senha">
    ${passwordChecks('').map((check) => `<li data-check="${check.id}" data-ok="false">${check.label}</li>`).join('')}
  </ul>`;

function bindChecklist(form, inputId) {
  const input = form.querySelector(`#${inputId}`);
  input.addEventListener('input', () => {
    passwordChecks(input.value).forEach((check) => {
      form.querySelector(`#${inputId}-checks [data-check="${check.id}"]`).dataset.ok = String(check.ok);
    });
  });
}

const values = (form) => Object.fromEntries(new FormData(form));

// Mostra os erros embaixo de cada campo e leva o foco ao primeiro.
function showErrors(form, errors) {
  let first = null;
  form.querySelectorAll('input[name]').forEach((input) => {
    const message = errors[input.name] || '';
    const box = input.closest('.field')?.querySelector('.field-error');
    if (box) box.textContent = message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (message && !first) first = input;
  });
  first?.focus();
  return !first;
}

function setMessage(box, text, kind = 'error') {
  box.textContent = text;
  box.dataset.kind = kind;
  box.hidden = !text;
}

async function busy(button, label, task) {
  const original = button.innerHTML;
  button.disabled = true;
  button.textContent = label;
  try {
    return await task();
  } finally {
    button.disabled = false;
    button.innerHTML = original;
  }
}

const go = (hash) => { location.hash = hash || '#/'; };

function welcome(current) {
  const name = firstName(current?.profile?.name || current?.user?.displayName || '');
  showToast(name ? `Olá, ${name}! Seus favoritos agora ficam salvos na sua conta.` : 'Você entrou na sua conta.');
}

function bindGoogle(container, message, returnTo) {
  const button = container.querySelector('[data-google]');
  button.addEventListener('click', async () => {
    setMessage(message, '');
    try {
      const current = await busy(button, 'Abrindo o Google…', () => session.signInWithGoogle());
      welcome(current);
      go(returnTo);
    } catch (error) {
      setMessage(message, authErrorMessage(error));
    }
  });
}

const googleButton = (label) =>
  `<button class="btn btn-google btn-block" type="button" data-google>${googleIcon}<span>${label}</span></button>`;

/* ---------- Telas ---------- */

export function render(name, view, { returnTo = '#/' } = {}) {
  if (!session.isReady()) {
    view.innerHTML = '<div class="status" role="status"><p>Carregando sua conta…</p></div>';
    return;
  }
  const current = session.getSession();
  switch (name) {
    case 'entrar': return current ? go(returnTo) : renderSignIn(view, returnTo);
    case 'cadastro': return current ? go(returnTo) : renderSignUp(view, returnTo);
    case 'recuperar-senha': return renderReset(view);
    case 'perfil': return current ? renderProfile(view, current) : renderNeedsLogin(view, 'ver seu perfil');
    case 'admin':
      if (!current) return renderNeedsLogin(view, 'acessar a administração');
      if (!session.isAdmin()) return renderDenied(view);
      return renderAdmin(view, current);
    default: return go('#/');
  }
}

function renderSignIn(view, returnTo) {
  view.innerHTML = `
    <section class="auth">
      <div class="auth-card">
        <h1>Entrar</h1>
        <p class="auth-lead">Entre para ver seus favoritos em qualquer aparelho.</p>
        <p class="form-message" role="alert" hidden></p>
        ${googleButton('Entrar com Google')}
        <p class="auth-divider"><span>ou com e-mail</span></p>
        <form id="signin-form" novalidate>
          ${field({ id: 'signin-email', name: 'email', label: 'E-mail', type: 'email', autocomplete: 'email' })}
          ${passwordField({ id: 'signin-password', name: 'password', label: 'Senha', autocomplete: 'current-password' })}
          <p class="auth-forgot"><a href="#/recuperar-senha" data-forgot>Esqueci minha senha</a></p>
          <button class="btn btn-block" type="submit">Entrar</button>
        </form>
        <p class="auth-switch">Ainda não tem conta? <a href="#/cadastro">Criar conta</a></p>
      </div>
    </section>`;

  const message = view.querySelector('.form-message');
  const form = view.querySelector('#signin-form');
  bindGoogle(view, message, returnTo);

  // Leva o e-mail já digitado para a tela de recuperação.
  view.querySelector('[data-forgot]').addEventListener('click', () => {
    sessionStorage.setItem(EMAIL_HANDOFF, form.email.value.trim());
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setMessage(message, '');
    const data = values(form);
    if (!showErrors(form, validateSignIn(data))) return;
    try {
      const current = await busy(form.querySelector('[type=submit]'), 'Entrando…', () => session.signIn(data.email, data.password));
      welcome(current);
      go(returnTo);
    } catch (error) {
      setMessage(message, authErrorMessage(error));
    }
  });
  form.email.focus();
}

function renderSignUp(view, returnTo) {
  view.innerHTML = `
    <section class="auth">
      <div class="auth-card">
        <h1>Criar conta</h1>
        <p class="auth-lead">Com uma conta, seus favoritos ficam salvos e aparecem em qualquer aparelho.</p>
        <p class="form-message" role="alert" hidden></p>
        ${googleButton('Cadastrar com Google')}
        <p class="auth-divider"><span>ou com e-mail</span></p>
        <form id="signup-form" novalidate>
          ${field({ id: 'signup-name', name: 'name', label: 'Nome', autocomplete: 'name' })}
          ${field({ id: 'signup-email', name: 'email', label: 'E-mail', type: 'email', autocomplete: 'email' })}
          ${passwordField({ id: 'signup-password', name: 'password', label: 'Senha', autocomplete: 'new-password', extra: checklist('signup-password') })}
          ${passwordField({ id: 'signup-confirm', name: 'confirm', label: 'Confirme a senha', autocomplete: 'new-password' })}
          <button class="btn btn-block" type="submit">Criar conta</button>
          <p class="hint">Guardamos seu nome, seu e-mail e seus favoritos. Você pode excluir a conta quando quiser, no seu perfil.</p>
        </form>
        <p class="auth-switch">Já tem conta? <a href="#/entrar">Entrar</a></p>
      </div>
    </section>`;

  const message = view.querySelector('.form-message');
  const form = view.querySelector('#signup-form');
  bindGoogle(view, message, returnTo);
  bindChecklist(form, 'signup-password');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setMessage(message, '');
    const data = values(form);
    if (!showErrors(form, validateSignUp(data))) return;
    try {
      await busy(form.querySelector('[type=submit]'), 'Criando conta…', () => session.signUp(data));
      showToast('Conta criada! Enviamos um e-mail para você confirmar seu endereço.');
      go(returnTo);
    } catch (error) {
      setMessage(message, authErrorMessage(error));
    }
  });
  form.name.focus();
}

function renderReset(view) {
  const typed = sessionStorage.getItem(EMAIL_HANDOFF) || session.getSession()?.user?.email || '';
  sessionStorage.removeItem(EMAIL_HANDOFF);

  view.innerHTML = `
    <section class="auth">
      <div class="auth-card" id="reset-card">
        <h1>Recuperar senha</h1>
        <p class="auth-lead">Informe o e-mail da sua conta. Vamos enviar um link para você criar uma senha nova.</p>
        <p class="form-message" role="alert" hidden></p>
        <form id="reset-form" novalidate>
          ${field({ id: 'reset-email', name: 'email', label: 'E-mail', type: 'email', autocomplete: 'email', value: typed })}
          <button class="btn btn-block" type="submit">Enviar link</button>
        </form>
        <p class="auth-switch">Lembrou a senha? <a href="#/entrar">Entrar</a></p>
      </div>
    </section>`;

  const card = view.querySelector('#reset-card');
  const message = view.querySelector('.form-message');
  const form = view.querySelector('#reset-form');

  async function send(email, button) {
    await busy(button, 'Enviando…', () => session.sendReset(email));
    card.innerHTML = `
      <h1>Confira seu e-mail</h1>
      <p class="auth-lead">Se existir uma conta com <strong>${escapeHtml(email)}</strong>, você vai receber um link
        para criar uma senha nova. Ele vale por 1 hora.</p>
      <p class="hint">Não chegou em alguns minutos? Veja a caixa de spam ou envie de novo.</p>
      <p class="form-message" role="alert" hidden></p>
      <div class="auth-actions">
        <a class="btn" href="#/entrar">Voltar para entrar</a>
        <button class="btn btn-outline" type="button" data-resend>Enviar de novo</button>
      </div>`;
    const resend = card.querySelector('[data-resend]');
    resend.addEventListener('click', async () => {
      try {
        await send(email, resend);
        showToast('Link enviado de novo.');
      } catch (error) {
        setMessage(card.querySelector('.form-message'), authErrorMessage(error));
      }
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setMessage(message, '');
    const { email } = values(form);
    if (!showErrors(form, { email: validateEmail(email) })) return;
    try {
      await send(email.trim(), form.querySelector('[type=submit]'));
    } catch (error) {
      setMessage(message, authErrorMessage(error));
    }
  });
  form.email.focus();
}

function renderProfile(view, current) {
  const { user, profile } = current;
  const name = profile?.name || user.displayName || '';
  const withPassword = session.hasPassword(user);

  view.innerHTML = `
    <section class="profile">
      <header class="profile-head">
        <span class="avatar avatar-large" aria-hidden="true">${escapeHtml(initial(name))}</span>
        <div>
          <h1>${escapeHtml(name)}</h1>
          <p>${escapeHtml(user.email)}${profile?.role === 'admin' ? ' <span class="tag tag-admin">Administrador</span>' : ''}</p>
        </div>
      </header>

      <div class="profile-grid">
        <section class="panel" aria-labelledby="data-title">
          <h2 id="data-title">Seus dados</h2>
          <form id="name-form" novalidate>
            ${field({ id: 'profile-name', name: 'name', label: 'Nome', autocomplete: 'name', value: name })}
            <button class="btn" type="submit">Salvar nome</button>
          </form>
          <dl class="facts">
            <div><dt>Forma de login</dt><dd>${escapeHtml(providerLabel(user.providerData.map((p) => p.providerId)))}</dd></div>
            <div><dt>Conta criada em</dt><dd>${formatLongDate(profile?.createdAt)}</dd></div>
            <div><dt>E-mail</dt><dd id="email-status">${user.emailVerified ? 'Confirmado' : 'Ainda não confirmado'}</dd></div>
          </dl>
          ${user.emailVerified ? '' : '<button class="btn btn-outline btn-small" type="button" data-verify>Reenviar e-mail de confirmação</button>'}
        </section>

        <section class="panel" aria-labelledby="password-title">
          <h2 id="password-title">Senha</h2>
          ${withPassword ? `
            <form id="password-form" novalidate>
              ${passwordField({ id: 'profile-current', name: 'current', label: 'Senha atual', autocomplete: 'current-password' })}
              ${passwordField({ id: 'profile-new', name: 'password', label: 'Nova senha', autocomplete: 'new-password', extra: checklist('profile-new') })}
              ${passwordField({ id: 'profile-confirm', name: 'confirm', label: 'Confirme a nova senha', autocomplete: 'new-password' })}
              <p class="form-message" role="alert" hidden></p>
              <button class="btn" type="submit">Trocar senha</button>
            </form>
            <p class="hint">Esqueceu a senha atual? <a href="#/recuperar-senha">Receba um link por e-mail</a>.</p>`
          : `<p>Você entra com o Google, então a senha é a da sua conta Google.</p>
             <p class="hint">Se quiser entrar também com e-mail e senha, <a href="#/recuperar-senha">crie uma senha por e-mail</a>.</p>`}
        </section>

        <section class="panel panel-danger" aria-labelledby="delete-title">
          <h2 id="delete-title">Excluir conta</h2>
          <p>Apaga sua conta e seus favoritos de forma permanente. Não dá para desfazer.</p>
          <button class="btn btn-outline btn-danger" type="button" data-delete-start>Excluir minha conta</button>
          <form id="delete-form" class="delete-confirm" novalidate hidden>
            ${withPassword
              ? passwordField({ id: 'delete-password', name: 'password', label: 'Digite sua senha para confirmar', autocomplete: 'current-password' })
              : '<p>Para confirmar, vamos pedir que você entre de novo com o Google.</p>'}
            <p class="form-message" role="alert" hidden></p>
            <div class="auth-actions">
              <button class="btn btn-danger" type="submit">Excluir definitivamente</button>
              <button class="btn btn-outline" type="button" data-delete-cancel>Cancelar</button>
            </div>
          </form>
        </section>
      </div>
    </section>`;

  // Nome
  const nameForm = view.querySelector('#name-form');
  nameForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const { name: newName } = values(nameForm);
    const trimmed = newName.trim();
    const error = !trimmed ? 'Informe seu nome.' : trimmed.length > 80 ? 'Use no máximo 80 caracteres.' : '';
    if (!showErrors(nameForm, { name: error })) return;
    try {
      await busy(nameForm.querySelector('[type=submit]'), 'Salvando…', () => session.updateName(trimmed));
      view.querySelector('.profile-head h1').textContent = trimmed;
      showToast('Nome atualizado.');
    } catch (err) {
      showToast(authErrorMessage(err));
    }
  });

  // Confirmação de e-mail
  view.querySelector('[data-verify]')?.addEventListener('click', async (event) => {
    try {
      await busy(event.currentTarget, 'Enviando…', () => session.resendVerification());
      showToast(`Enviamos o link de confirmação para ${user.email}.`);
    } catch (err) {
      showToast(authErrorMessage(err));
    }
  });
  if (!user.emailVerified) {
    session.refreshEmailVerified().then((verified) => {
      if (!verified) return;
      view.querySelector('#email-status').textContent = 'Confirmado';
      view.querySelector('[data-verify]')?.remove();
    }).catch(() => {});
  }

  // Senha
  const passwordForm = view.querySelector('#password-form');
  if (passwordForm) {
    bindChecklist(passwordForm, 'profile-new');
    passwordForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const message = passwordForm.querySelector('.form-message');
      setMessage(message, '');
      const data = values(passwordForm);
      if (!showErrors(passwordForm, validatePasswordChange(data))) return;
      try {
        await busy(passwordForm.querySelector('[type=submit]'), 'Trocando…', () => session.changePassword(data.current, data.password));
        passwordForm.reset();
        passwordForm.querySelectorAll('[data-ok]').forEach((item) => { item.dataset.ok = 'false'; });
        showToast('Senha alterada.');
      } catch (err) {
        const text = err?.code === 'auth/invalid-credential' ? 'A senha atual está incorreta.' : authErrorMessage(err);
        setMessage(message, text);
      }
    });
  }

  // Exclusão da conta
  const deleteForm = view.querySelector('#delete-form');
  const startButton = view.querySelector('[data-delete-start]');
  startButton.addEventListener('click', () => {
    deleteForm.hidden = false;
    startButton.hidden = true;
    deleteForm.querySelector('input, button[type=submit]').focus();
  });
  view.querySelector('[data-delete-cancel]').addEventListener('click', () => {
    deleteForm.hidden = true;
    startButton.hidden = false;
    startButton.focus();
  });
  deleteForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const message = deleteForm.querySelector('.form-message');
    setMessage(message, '');
    const { password = '' } = values(deleteForm);
    if (withPassword && !showErrors(deleteForm, { password: password ? '' : 'Digite sua senha.' })) return;
    try {
      await busy(deleteForm.querySelector('[type=submit]'), 'Excluindo…', () => session.deleteAccount(password));
      showToast('Sua conta foi excluída.');
      go('#/');
    } catch (err) {
      const text = err?.code === 'auth/invalid-credential' ? 'Senha incorreta.' : authErrorMessage(err);
      setMessage(message, text);
    }
  });
}

function renderNeedsLogin(view, action) {
  view.innerHTML = `
    <section class="auth">
      <div class="auth-card">
        <h1>Entre na sua conta</h1>
        <p class="auth-lead">Você precisa entrar para ${action}.</p>
        <div class="auth-actions">
          <a class="btn" href="#/entrar">Entrar</a>
          <a class="btn btn-outline" href="#/cadastro">Criar conta</a>
        </div>
      </div>
    </section>`;
}

function renderDenied(view) {
  view.innerHTML = `
    <section class="auth">
      <div class="auth-card">
        <h1>Área restrita</h1>
        <p class="auth-lead">Só administradores podem ver esta página. Se você precisa de acesso, peça a um administrador do Sessão.</p>
        <a class="btn" href="#/">Voltar ao catálogo</a>
      </div>
    </section>`;
}
