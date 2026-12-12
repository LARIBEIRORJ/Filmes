// Conexão com o Firebase (login e banco de dados).
// Esta configuração é pública por natureza: ela só identifica o projeto.
// Quem protege os dados são as regras em firestore.rules.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyD3KqRLNeCBaOXI-nmt2yzouQvxud-M0vo',
  authDomain: 'sessao-filmes-3e443.firebaseapp.com',
  projectId: 'sessao-filmes-3e443',
  storageBucket: 'sessao-filmes-3e443.firebasestorage.app',
  messagingSenderId: '352727514300',
  appId: '1:352727514300:web:6ea971de73e6140dabe4b9',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'pt-BR'; // e-mails de recuperação e janela do Google em português
export const db = getFirestore(app);

export const CONSOLE_USERS_URL =
  `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/users`;
