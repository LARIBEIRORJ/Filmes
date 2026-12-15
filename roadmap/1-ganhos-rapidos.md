# Fase 1: ganhos rápidos

Mudanças pequenas e independentes, todas com esforço 1. [Voltar ao ranking](README.md)

## 01. Corrigir injeção de HTML no painel

**Impacto 5 · Esforço 1 · ROI 5,0 · Feito em 15/12/2026**

**Problema.** O painel escrevia a forma de login de cada usuário no HTML sem escape. O valor vem do campo `providers`, que a própria pessoa pode alterar. Um usuário comum podia gravar código no próprio perfil, e ele rodaria na sessão do administrador que abrisse o painel.

**O que foi feito**

- `providerLabel` mostra "Outro" para valores desconhecidos e aceita entradas que não sejam lista ([users.js](../js/users.js)).
- O painel e o perfil aplicam `escapeHtml` ao resultado.
- Dois testes novos cobrem esses casos.

## 02. Validar tipos e tamanhos nas regras do Firestore

**Impacto 3 · Esforço 1 · ROI 3,0 · Escrito em 15/12/2026; falta testar no simulador e publicar no console**

**Problema.** As regras conferiam quais campos existem, mas quase nunca o que há neles:

- `providers` aceita qualquer valor. O item 01 protegeu a tela, mas o dado inválido ainda pode ser gravado.
- `createdAt` e `lastLoginAt` também aceitam qualquer valor, e um objeto malformado pode impedir o painel de carregar.
- Os campos dos favoritos não têm limite de tamanho. Uma conta pode gravar documentos enormes e gastar a cota gratuita do projeto.
- `createdAt` não é obrigatório no cadastro. Como o painel ordena por esse campo, um perfil criado sem ele não aparece na lista do administrador.

**O que fazer**

- Exigir todos os campos na criação do perfil, com `createdAt == request.time`. Exigir o mesmo de `lastLoginAt`, também nas alterações.
- Exigir que `providers` seja uma lista curta.
- Nos favoritos, exigir que o `id` seja igual ao do documento e limitar tipo e tamanho dos demais campos. Aceitar `null`, que o app grava quando falta um dado.
- Publicar as regras no console do Firebase, porque o deploy do site não faz isso.

**Pronto quando** o simulador de regras do console recusar cada caso acima e o cadastro e os favoritos continuarem funcionando no site.

## 03. Incluir o logo do TMDB

**Impacto 3 · Esforço 1 · ROI 3,0**

**Problema.** Os [termos da API do TMDB](https://www.themoviedb.org/api-terms-of-use) pedem o logo deles, com menos destaque que a marca do site, além do aviso de que o produto não é endossado. O rodapé tem o aviso, mas não o logo. Todo o catálogo depende dessa API.

**O que fazer**

- Baixar um logo oficial, guardá-lo no repositório e mostrá-lo no rodapé.
- Incluir a pasta da imagem no deploy: hoje o workflow copia só `index.html`, `css` e `js`.

**Pronto quando** o logo aparecer no site publicado, no celular e no computador.

## 04. Prévia de link e ícone do site

**Impacto 2 · Esforço 1 · ROI 2,0**

**Problema.** O `index.html` não tem etiquetas Open Graph nem ícone. Um link enviado no WhatsApp ou no LinkedIn aparece sem imagem, e a aba do navegador fica com o ícone genérico.

**O que fazer**

- Criar um ícone e uma imagem de 1200 × 630 com a identidade do site.
- Adicionar `og:title`, `og:description`, `og:image`, `og:url` e `twitter:card`.

**Limite.** A prévia será a mesma para todos os filmes, porque o trecho depois do `#` não chega ao servidor.

**Pronto quando** o link do site mostrar título, descrição e imagem em uma conversa do WhatsApp.

## 05. Botão de compartilhar filme

**Impacto 2 · Esforço 1 · ROI 2,0**

**Problema.** Cada filme já tem endereço próprio, mas a tela não oferece um jeito de enviá-lo.

**O que fazer**

- Adicionar "Compartilhar" ao lado de "Salvar nos favoritos".
- Usar `navigator.share` quando existir. Nos outros navegadores, copiar o link e confirmar com o aviso rápido que o site já tem.

**Depende de.** Rende mais depois do item 09: hoje, quem recebe o link encontra o formulário de chave.

**Pronto quando** funcionar no celular e no computador, sem mostrar erro se a pessoa cancelar.

## 06. Desfazer o favorito quando a gravação falha

**Impacto 2 · Esforço 1 · ROI 2,0**

**Problema.** Com a conta aberta, o coração muda antes de o Firestore responder. Se a gravação falhar, aparece um aviso, mas o coração continua marcado ([app.js, linhas 466 a 469](../js/app.js#L466-L469)). O filme some quando a pessoa recarrega a página.

**O que fazer**

- Reverter a lista em memória quando `onAdd` ou `onRemove` falharem.
- Atualizar os botões com `syncFavoriteButtons`, que já existe.

**Pronto quando** um teste com uma gravação que falha mostrar a lista de volta ao estado anterior.

## 07. Impedir que um pull request cancele o deploy

**Impacto 2 · Esforço 1 · ROI 2,0**

**Problema.** O workflow usa o mesmo grupo de concorrência (`pages`) para pull requests e para a `main`, com `cancel-in-progress: true` ([pages.yml](../.github/workflows/pages.yml)). Abrir um pull request durante uma publicação cancela essa publicação.

**O que fazer**

- Incluir a referência no grupo, como em `pages-${{ github.ref }}`.

**Pronto quando** um pull request aberto durante um deploy não interromper a publicação.
