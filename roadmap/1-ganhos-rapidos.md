# Fase 1: ganhos rápidos

Mudanças pequenas e independentes, todas com esforço 1. **Fase concluída em 15/12/2026.** [Voltar ao ranking](README.md)

## 01. Corrigir injeção de HTML no painel

**Impacto 5 · Esforço 1 · ROI 5,0 · Feito em 15/12/2026**

**Problema.** O painel escrevia a forma de login de cada usuário no HTML sem escape. O valor vem do campo `providers`, que a própria pessoa pode alterar. Um usuário comum podia gravar código no próprio perfil, e ele rodaria na sessão do administrador que abrisse o painel.

**O que foi feito**

- `providerLabel` mostra "Outro" para valores desconhecidos e aceita entradas que não sejam lista ([users.js](../js/users.js)).
- O painel e o perfil aplicam `escapeHtml` ao resultado.
- Dois testes novos cobrem esses casos.

## 02. Validar tipos e tamanhos nas regras do Firestore

**Impacto 3 · Esforço 1 · ROI 3,0 · Feito em 15/12/2026**

**Problema.** As regras conferiam quais campos existiam, mas quase nunca o que havia neles. Uma pessoa podia gravar dados malformados que impediam o painel de carregar, favoritos enormes que gastavam a cota gratuita ou um perfil sem data de cadastro, que não aparecia na lista do administrador.

**O que foi feito**

- O cadastro exige todos os campos, com as datas do servidor.
- A forma de login aceita só e-mail e senha ou Google. Ao ativar outra no Firebase, inclua-a em `validProviders` ([firestore.rules](../firestore.rules)).
- Nos favoritos, o `id` precisa ser igual ao do documento, e os demais campos têm tipo e tamanho limitados.
- O site envia os favoritos do navegador em lotes de 10, para não passar do limite de expressões do Firestore.
- As regras foram publicadas no console do Firebase e conferidas no site. Os testes automatizados ficam para o [item 14](3-evolucao.md#14-testar-e-publicar-as-regras-automaticamente).

## 03. Incluir o logo do TMDB

**Impacto 3 · Esforço 1 · ROI 3,0 · Feito em 15/12/2026**

**Problema.** Os [termos da API do TMDB](https://www.themoviedb.org/api-terms-of-use) pedem o logo deles, com menos destaque que a marca do site. O rodapé tinha só o aviso em texto.

**O que foi feito**

- O rodapé mostra o [logo oficial](https://www.themoviedb.org/about/logos-attribution), sem alterações e com link para o TMDB.
- A pasta `img` entrou no deploy.

## 04. Prévia de link e ícone do site

**Impacto 2 · Esforço 1 · ROI 2,0 · Feito em 15/12/2026**

**Problema.** Um link do site enviado em uma conversa aparecia sem imagem, e a aba do navegador ficava com o ícone genérico.

**O que foi feito**

- O [index.html](../index.html) tem etiquetas Open Graph, imagem de 1200 × 630 e ícones.

**Limite.** A prévia é a mesma para todos os filmes, porque o trecho depois do `#` não chega ao servidor. Quem publicar uma cópia do projeto precisa trocar o endereço em `og:url` e `og:image`.

## 05. Botão de compartilhar filme

**Impacto 2 · Esforço 1 · ROI 2,0 · Feito em 15/12/2026**

**Problema.** Cada filme já tinha endereço próprio, mas a tela não oferecia um jeito de enviá-lo.

**O que foi feito**

- A página do filme tem o botão "Compartilhar". Ele abre o menu do aparelho ou, se não houver, copia o link ([share.js](../js/share.js)).

**Limite.** Até o item 09, quem recebe o link e ainda não tem chave do TMDB encontra o formulário de chave.

## 06. Desfazer o favorito quando a gravação falha

**Impacto 2 · Esforço 1 · ROI 2,0 · Feito em 15/12/2026**

**Problema.** Quando o Firestore recusava a gravação, o coração continuava marcado, e o filme sumia ao recarregar a página.

**O que foi feito**

- A lista desfaz a mudança que falhou e a tela é atualizada, com um aviso ([favorites.js](../js/favorites.js)).
- Se a pessoa já tiver mudado de ideia, uma falha antiga não desfaz a escolha mais recente.

**Limite.** Sem internet, o Firestore espera a conexão voltar em vez de recusar. Nesse caso o coração continua marcado até a resposta chegar.

## 07. Impedir que um pull request cancele o deploy

**Impacto 2 · Esforço 1 · ROI 2,0 · Feito em 15/12/2026**

**Problema.** Pull requests e a `main` usavam o mesmo grupo de concorrência. Abrir um pull request durante uma publicação a cancelava.

**O que foi feito**

- Cada branch ou pull request tem o próprio grupo ([pages.yml](../.github/workflows/pages.yml)).
