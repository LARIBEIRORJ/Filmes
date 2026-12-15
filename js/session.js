// Sessão do usuário: login, perfil no Firestore, favoritos da conta e
// operações do painel de administração.
import { auth, db } from './firebase.js';
import {
  onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  GoogleAuthProvider, signInWithPopup, reauthenticateWithPopup, reauthenticateWithCredential,
  EmailAuthProvider, sendPasswordResetEmail, sendEmailVerification, updateProfile,
  updatePassword, deleteUser, signOut,
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {
  doc, getDoc, getDocs, setDoc, updateDoc, collection, query, orderBy, writeBatch, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';

export class AccountBlockedError extends Error {
  constructor() {
    super('Conta bloqueada');
    this.code = 'sessao/blocked';
  }
}

let current = null; // { user, profile } de quem está logado, ou null
let ready = false; // vira true na primeira resposta do Firebase
let pendingName = ''; // nome digitado no cadastro, usado ao criar o perfil
let signOutReason = '';
const listeners = new Set();
let waiters = [];

export const getSession = () => current;
export const isReady = () => ready;
export const isAdmin = () => current?.profile?.role === 'admin';

// listener(session, info): info.blocked indica que a conta foi barrada.
export function onSessionChange(listener) {
  listeners.add(listener);
  if (ready) listener(current, {});
  return () => listeners.delete(listener);
}

function publish(value, info = {}) {
  current = value;
  ready = true;
  listeners.forEach((listener) => listener(current, info));
  waiters.splice(0).forEach((resolve) => resolve(info));
}

const nextPublish = () => new Promise((resolve) => waiters.push(resolve));

const toDate = (value) => (value?.toDate ? value.toDate() : value ?? null);
const normalizeProfile = (id, data) =>
  ({ id, ...data, createdAt: toDate(data.createdAt), lastLoginAt: toDate(data.lastLoginAt) });

const homeUrl = (hash) => `${location.origin}${location.pathname}${hash}`;

async function loadOrCreateProfile(user) {
  const ref = doc(db, 'users', user.uid);
  const snapshot = await getDoc(ref);
  const providers = user.providerData.map((provider) => provider.providerId);

  if (!snapshot.exists()) {
    const profile = {
      name: (pendingName || user.displayName || user.email.split('@')[0]).slice(0, 80),
      email: user.email,
      providers,
      role: 'user',
      blocked: false,
      emailVerified: user.emailVerified,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return { ...profile, id: user.uid, createdAt: new Date(), lastLoginAt: new Date() };
  }

  const profile = normalizeProfile(snapshot.id, snapshot.data());
  if (profile.blocked) return profile;
  await updateDoc(ref, { lastLoginAt: serverTimestamp(), providers, emailVerified: user.emailVerified });
  return { ...profile, providers, emailVerified: user.emailVerified, lastLoginAt: new Date() };
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    const info = signOutReason === 'blocked' ? { blocked: true } : {};
    signOutReason = '';
    publish(null, info);
    return;
  }
  try {
    const profile = await loadOrCreateProfile(user);
    pendingName = '';
    if (profile.blocked) {
      signOutReason = 'blocked';
      await signOut(auth); // o Firebase chama este listener de novo, com user = null
      return;
    }
    publish({ user, profile });
  } catch (error) {
    console.error('Não foi possível carregar o perfil.', error);
    publish({ user, profile: null }, { error });
  }
});

// Espera o perfil ser carregado depois do login, para saber se a conta está bloqueada.
async function finishSignIn(action) {
  const published = nextPublish();
  await action();
  const info = await published;
  if (info.blocked) throw new AccountBlockedError();
  if (info.error) throw info.error;
  return current;
}

/* ---------- Entrar, cadastrar, sair ---------- */

export async function signUp({ name, email, password }) {
  const cleanName = name.trim();
  pendingName = cleanName;
  const session = await finishSignIn(() => createUserWithEmailAndPassword(auth, email.trim(), password));
  await updateProfile(auth.currentUser, { displayName: cleanName });
  sendEmailVerification(auth.currentUser, { url: homeUrl('#/perfil') }).catch(() => {});
  return session;
}

export const signIn = (email, password) =>
  finishSignIn(() => signInWithEmailAndPassword(auth, email.trim(), password));

const googleProvider = () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
};

export const signInWithGoogle = () => finishSignIn(() => signInWithPopup(auth, googleProvider()));

export const sendReset = (email) => sendPasswordResetEmail(auth, email.trim(), { url: homeUrl('#/entrar') });

export const logOut = () => signOut(auth);

/* ---------- Perfil ---------- */

export const hasPassword = (user = auth.currentUser) =>
  Boolean(user?.providerData.some((provider) => provider.providerId === 'password'));

function updateCurrentProfile(changes) {
  if (!current) return;
  current = { ...current, profile: { ...current.profile, ...changes } };
  listeners.forEach((listener) => listener(current, {}));
}

export async function updateName(name) {
  const cleanName = name.trim();
  await updateProfile(auth.currentUser, { displayName: cleanName });
  await updateDoc(doc(db, 'users', auth.currentUser.uid), { name: cleanName });
  updateCurrentProfile({ name: cleanName });
}

export const resendVerification = () => sendEmailVerification(auth.currentUser, { url: homeUrl('#/perfil') });

// Atualiza a informação de e-mail confirmado (a pessoa pode ter clicado no link em outra aba).
export async function refreshEmailVerified() {
  const user = auth.currentUser;
  if (!user || user.emailVerified) return Boolean(user?.emailVerified);
  await user.reload();
  if (auth.currentUser.emailVerified) {
    await updateDoc(doc(db, 'users', user.uid), { emailVerified: true });
    updateCurrentProfile({ emailVerified: true });
  }
  return auth.currentUser.emailVerified;
}

// Operações sensíveis exigem confirmar a identidade de novo.
function reauthenticate(password) {
  const user = auth.currentUser;
  if (hasPassword(user)) {
    return reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  }
  return reauthenticateWithPopup(user, googleProvider());
}

export async function changePassword(currentPassword, newPassword) {
  await reauthenticate(currentPassword);
  await updatePassword(auth.currentUser, newPassword);
}

async function deleteUserData(uid) {
  const favorites = await getDocs(collection(db, 'users', uid, 'favoritos'));
  const batch = writeBatch(db);
  favorites.forEach((item) => batch.delete(item.ref));
  batch.delete(doc(db, 'users', uid));
  await batch.commit();
}

export async function deleteAccount(password) {
  await reauthenticate(password);
  const user = auth.currentUser;
  await deleteUserData(user.uid);
  await deleteUser(user);
}

/* ---------- Favoritos da conta ---------- */

const favoritesOf = (uid) => collection(db, 'users', uid, 'favoritos');

export async function loadFavorites(uid) {
  const snapshot = await getDocs(query(favoritesOf(uid), orderBy('addedAt', 'desc')));
  return snapshot.docs.map((item) => {
    const { addedAt, ...movie } = item.data();
    return movie;
  });
}

export const saveFavorite = (uid, movie) =>
  setDoc(doc(favoritesOf(uid), String(movie.id)), { ...movie, addedAt: serverTimestamp() });

// Em lotes pequenos, para a validação das regras não passar do limite de
// expressões por requisição do Firestore. Se um lote falhar, quem chamou mantém
// a cópia local e tenta de novo no próximo acesso.
const FAVORITES_PER_BATCH = 10;

export async function saveFavorites(uid, movies) {
  for (let start = 0; start < movies.length; start += FAVORITES_PER_BATCH) {
    const batch = writeBatch(db);
    movies.slice(start, start + FAVORITES_PER_BATCH).forEach((movie) =>
      batch.set(doc(favoritesOf(uid), String(movie.id)), { ...movie, addedAt: serverTimestamp() }));
    await batch.commit();
  }
}

export async function removeFavorite(uid, movieId) {
  const batch = writeBatch(db);
  batch.delete(doc(favoritesOf(uid), String(movieId)));
  await batch.commit();
}

/* ---------- Administração ---------- */

export async function listUsers() {
  const snapshot = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc')));
  return snapshot.docs.map((item) => normalizeProfile(item.id, item.data()));
}

export const setRole = (uid, role) => updateDoc(doc(db, 'users', uid), { role });
export const setBlocked = (uid, blocked) => updateDoc(doc(db, 'users', uid), { blocked });
export const removeUserRecord = (uid) => deleteUserData(uid);
