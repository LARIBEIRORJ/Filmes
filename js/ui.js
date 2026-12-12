// Aviso rápido no rodapé da tela (ex.: "Senha alterada.").
let timer;

export function showToast(message) {
  const toast = document.querySelector('#toast');
  if (!toast || !message) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { toast.hidden = true; }, 5000);
}
