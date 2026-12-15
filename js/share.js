// Compartilha um link pelo menu do aparelho ou, se não houver, copia para a
// área de transferência. Retorna 'shared', 'cancelled', 'copied' ou 'failed'.
export async function shareLink({ title, url }, nav = globalThis.navigator) {
  if (nav.share) {
    try {
      await nav.share({ title, url });
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled'; // a pessoa só desistiu
    }
  }
  try {
    await nav.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
