// Endereço das telas e memória das que a pessoa já visitou.
// Sem dependências do navegador, para poder ser testado no Node.

// Um "%" solto, como em #/busca/100%, não é um código válido: usa o texto como veio.
function decode(text) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export function parseRoute(hash) {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const [name = '', param = ''] = path.split('/');
  return { name, param: decode(param), query };
}

// Guarda as últimas telas, uma por entrada do histórico do navegador.
export function createScreens(limit = 20) {
  const screens = new Map(); // da mais antiga para a mais recente
  return {
    save(key, screen) {
      screens.delete(key);
      screens.set(key, screen);
      if (screens.size > limit) screens.delete(screens.keys().next().value);
    },
    take(key) {
      const screen = screens.get(key);
      screens.delete(key);
      return screen;
    },
    forget(matches) {
      for (const [key, screen] of screens) if (matches(screen)) screens.delete(key);
    },
  };
}
