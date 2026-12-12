// Validação dos formulários de conta e tradução dos erros do Firebase.
// Sem dependências do navegador, para poder ser testado no Node.

export const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email) {
  const value = String(email ?? '').trim();
  if (!value) return 'Informe seu e-mail.';
  if (!EMAIL_PATTERN.test(value)) return 'Confira o e-mail: ele precisa ter @ e domínio, como nome@exemplo.com.';
  return '';
}

export function passwordChecks(password) {
  const value = String(password ?? '');
  return [
    { id: 'length', label: `Pelo menos ${MIN_PASSWORD_LENGTH} caracteres`, ok: value.length >= MIN_PASSWORD_LENGTH },
    { id: 'letter', label: 'Uma letra', ok: /\p{L}/u.test(value) },
    { id: 'number', label: 'Um número', ok: /\d/.test(value) },
  ];
}

function passwordError(password) {
  if (!password) return 'Crie uma senha.';
  const missing = passwordChecks(password).filter((check) => !check.ok).map((check) => check.label.toLowerCase());
  return missing.length ? `A senha precisa ter ${missing.join(', ')}.` : '';
}

function confirmError(password, confirm) {
  if (!confirm) return 'Repita a senha para confirmar.';
  return confirm === password ? '' : 'As senhas não são iguais.';
}

const compact = (errors) => Object.fromEntries(Object.entries(errors).filter(([, message]) => message));

export function validateSignUp({ name, email, password, confirm }) {
  return compact({
    name: String(name ?? '').trim() ? '' : 'Informe seu nome.',
    email: validateEmail(email),
    password: passwordError(password),
    confirm: confirmError(password, confirm),
  });
}

export function validateSignIn({ email, password }) {
  return compact({
    email: validateEmail(email),
    password: password ? '' : 'Informe sua senha.',
  });
}

export function validatePasswordChange({ current, password, confirm }) {
  return compact({
    current: current ? '' : 'Informe sua senha atual.',
    password: passwordError(password) || (password === current ? 'A nova senha precisa ser diferente da atual.' : ''),
    confirm: confirmError(password, confirm),
  });
}

const AUTH_ERRORS = {
  'sessao/blocked': 'Esta conta está bloqueada. Fale com o administrador do Sessão.',
  'auth/email-already-in-use': 'Já existe uma conta com este e-mail. Entre com ele ou recupere a senha.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/invalid-login-credentials': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'Senha incorreta.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'Confira o e-mail: ele precisa ter @ e domínio, como nome@exemplo.com.',
  'auth/weak-password': `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres, com letra e número.`,
  'auth/missing-password': 'Informe sua senha.',
  'auth/too-many-requests': 'Muitas tentativas seguidas. Espere alguns minutos ou recupere a senha.',
  'auth/user-disabled': 'Esta conta foi desativada. Fale com o administrador do Sessão.',
  'auth/network-request-failed': 'Sem conexão. Verifique sua internet e tente de novo.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.',
  'auth/account-exists-with-different-credential': 'Este e-mail já tem conta com outra forma de login. Entre com e-mail e senha.',
  'auth/requires-recent-login': 'Por segurança, entre de novo e repita a operação.',
  'auth/unauthorized-domain': 'Este endereço não está autorizado no Firebase. Adicione o domínio em Authentication → Configurações.',
  'auth/operation-not-allowed': 'Esta forma de login não está ativada no Firebase.',
  'permission-denied': 'Sem permissão para esta ação. Confira se as regras do Firestore foram publicadas.',
};

// Fechar a janela do Google não é erro: a pessoa só desistiu.
const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

export function authErrorMessage(error) {
  const code = error?.code || '';
  if (SILENT.has(code)) return '';
  return AUTH_ERRORS[code] || 'Não foi possível concluir agora. Tente de novo em instantes.';
}
