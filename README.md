# Sessão: catálogo de filmes

> Catálogo de filmes feito com HTML, CSS e JavaScript puro, com dados da API do [TMDB](https://www.themoviedb.org/).

[![Testes e deploy](https://github.com/LARIBEIRORJ/Filmes/actions/workflows/pages.yml/badge.svg)](https://github.com/LARIBEIRORJ/Filmes/actions/workflows/pages.yml)

**Veja online: [laribeirorj.github.io/Filmes](https://laribeirorj.github.io/Filmes/)**

No primeiro acesso, o site pede uma chave gratuita da API do TMDB ([veja como conseguir](#chave-da-api-do-tmdb)).

## Sumário

- [Sobre](#sobre)
- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Como rodar](#como-rodar)
- [Publicar no GitHub Pages](#publicar-no-github-pages)
- [Chave da API do TMDB](#chave-da-api-do-tmdb)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Testes](#testes)
- [Decisões técnicas](#decisões-técnicas)
- [Créditos](#créditos)

## Sobre

O Sessão é uma aplicação web para explorar filmes: ver o que está em alta, buscar por título, navegar por gênero e abrir uma página com sinopse, elenco, classificação indicativa e trailer. Os favoritos ficam salvos no próprio navegador.

O projeto não usa frameworks nem etapa de build. A ideia é mostrar domínio da base da web: módulos ES, `fetch`, roteamento por hash, acessibilidade e CSS responsivo sem bibliotecas.

O visual parte da sala de cinema: o fundo cinza-prata lembra a tela de projeção, o vermelho-veludo vem das poltronas e a fonte condensada dos títulos (Big Shoulders Display) remete aos letreiros.

## Funcionalidades

- Listas de filmes em alta na semana, em cartaz, populares, mais bem avaliados e em breve (no Brasil)
- Lista de filmes grátis: os que dá para ver de graça em alguma plataforma no Brasil, com ou sem anúncios
- Filmes ainda não lançados ficam num bloco separado em todas as listas, com a data de estreia no pôster
- Busca por título
- Filtro por gênero
- Página de detalhes com sinopse, direção, elenco, duração, classificação indicativa brasileira, nota, trailer e recomendações
- Onde assistir no Brasil, separando opções grátis (com ou sem anúncios) das pagas (assinatura, aluguel e compra), com dados do JustWatch. Cada plataforma é um link: abre a busca da própria plataforma com o título do filme (Netflix, Prime Video, Apple TV, Globoplay, Paramount+, Looke, MUBI) ou, quando ela não aceita busca por link, a página do TMDB com o link direto
- Favoritos salvos no `localStorage`
- Paginação com "Carregar mais filmes"
- URLs compartilháveis (`#/filme/603`, `#/busca/matrix`, `#/genero/28`)
- Conteúdo em português (`language=pt-BR`)
- Layout responsivo, navegação por teclado e suporte a `prefers-reduced-motion`

## Tecnologias

- HTML5 semântico
- CSS moderno (grid, `clamp()`, `aspect-ratio`, variáveis CSS)
- JavaScript (ES modules), sem dependências
- [API v3 do TMDB](https://developer.themoviedb.org/docs)
- Testes com o executor nativo do Node (`node --test`)

## Como rodar

Como o app usa módulos ES, ele precisa ser servido por HTTP. Abrir o `index.html` direto com duplo clique não funciona. Use qualquer uma destas opções:

```bash
git clone https://github.com/LARIBEIRORJ/Filmes.git
cd Filmes

# com Node.js
npm start              # abre em http://localhost:5500

# ou com Python
python -m http.server 5500
```

No VS Code, a extensão **Live Server** também funciona.

## Publicar no GitHub Pages

O repositório já traz o workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml). A cada push na `main`, ele roda os testes e, se passarem, publica o site. Só os arquivos do app vão para o ar (`index.html`, `css/` e `js/`), e o `js/config.js` é sempre excluído.

1. Crie um repositório no GitHub e envie o código (`git push -u origin main`).
2. No repositório, abra **Settings → Pages** e, em **Source**, escolha **GitHub Actions**.
3. Acompanhe a aba **Actions**. Ao terminar, o site fica em `https://<seu-usuario>.github.io/<nome-do-repositorio>/`.

## Chave da API do TMDB

1. Crie uma conta gratuita em [themoviedb.org](https://www.themoviedb.org/signup).
2. Gere sua chave em [Configurações → API](https://www.themoviedb.org/settings/api).
3. Escolha uma das formas:
   - **Pela tela:** abra o app e cole a chave quando ele pedir. Ela fica salva só no seu navegador.
   - **Por arquivo:** copie `js/config.example.js` para `js/config.js` e preencha `TMDB_KEY`. Esse arquivo está no `.gitignore`.

O app aceita tanto a *Chave da API* (v3) quanto o *Token de leitura da API* (v4).

> Num app sem back-end, a chave sempre fica visível para quem abre a página. Por isso, na versão publicada (GitHub Pages, por exemplo), o app pede a chave a cada visitante em vez de embutir a sua.

## Estrutura do projeto

```text
.
├── index.html            # estrutura da página
├── css/
│   └── styles.css        # tema, layout e responsividade
├── js/
│   ├── app.js            # rotas, telas e eventos
│   ├── api.js            # cliente da API do TMDB
│   ├── favorites.js      # favoritos no localStorage
│   ├── format.js         # formatação (datas, notas, duração) e escape de HTML
│   └── config.example.js # modelo do arquivo com a chave
├── tests/                # testes unitários
├── .github/workflows/    # testes e deploy no GitHub Pages
└── package.json          # scripts start e test
```

## Testes

```bash
npm test
```

Os testes cobrem a formatação dos dados (nota, duração, datas, classificação indicativa, escolha do trailer), o escape de HTML e os favoritos.

## Decisões técnicas

- **Roteamento por hash:** funciona em qualquer hospedagem estática, inclusive no GitHub Pages, sem configurar o servidor.
- **Respostas atrasadas são descartadas:** cada mudança de rota gera um token. Se o usuário trocar de página antes de a resposta chegar, ela é ignorada e não sobrescreve a tela nova.
- **Escape de todo texto vindo da API:** evita injeção de HTML ao montar as telas com template strings.
- **Erro 401 tratado em um só lugar:** se a chave for recusada, o app volta para a tela de chave com uma mensagem clara.

## Créditos

Dados e imagens fornecidos por [The Movie Database (TMDB)](https://www.themoviedb.org/). Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.
