# Projeto Sessão

O Sessão é um site de catálogo de filmes em português, feito com HTML, CSS e JavaScript puro. Os dados dos filmes vêm do TMDB; as contas de usuário e os favoritos sincronizados usam o Firebase.

- **Site:** [laribeirorj.github.io/Filmes](https://laribeirorj.github.io/Filmes/)
- **Repositório:** [github.com/LARIBEIRORJ/Filmes](https://github.com/LARIBEIRORJ/Filmes)
- **Situação em 15/12/2026:** versão 1.0.0, com 78 testes automatizados passando

Este documento explica o que o projeto faz e como funciona por dentro. Para instalar, configurar as chaves e publicar, siga o [README](README.md).

## Objetivo

O site responde a três perguntas de quem quer ver um filme: o que há para assistir, se vale a pena e onde assistir no Brasil, de preferência de graça.

Também serve como demonstração dos fundamentos da web. Por isso não usa framework, etapa de build nem dependências instaladas.

## Quem usa

| Perfil | O que pode fazer |
| --- | --- |
| Visitante | Explorar o catálogo e salvar favoritos no próprio navegador |
| Usuário com conta | Tudo do visitante, com favoritos sincronizados entre aparelhos e gestão do próprio perfil |
| Administrador | Tudo do usuário, mais o painel para buscar, promover e bloquear contas |

Ninguém precisa de chave do TMDB para usar o site.

## Telas e rotas

A navegação usa o trecho da URL depois do `#`, o que funciona em hospedagem estática sem configurar o servidor.

| Rota | Tela |
| --- | --- |
| `#/`, `#/descobrir` | Descobrir: plataformas da pessoa e filtros combinados. Os filtros ficam na URL, como em `#/descobrir?genero=35&nota=7&gratis=1` |
| `#/em-alta` | Em alta na semana, com um filme em destaque |
| `#/em-cartaz` | Em cartaz |
| `#/populares` | Populares |
| `#/melhores` | Mais bem avaliados |
| `#/em-breve` | Filmes que ainda vão estrear |
| `#/gratis` | Filmes disponíveis de graça no Brasil, com ou sem anúncios |
| `#/genero/{id}` | Filmes de um gênero |
| `#/busca/{texto}` | Resultados da busca por título |
| `#/filme/{id}` | Detalhes: sinopse, elenco, trailer, onde assistir e recomendações |
| `#/favoritos` | Filmes salvos |
| `#/entrar`, `#/cadastro`, `#/recuperar-senha` | Acesso à conta |
| `#/perfil` | Nome, senha, confirmação de e-mail e exclusão da conta |
| `#/admin` | Painel de administração |

Uma rota desconhecida mostra a tela Descobrir. Populares, mais bem avaliados e grátis não aparecem no menu, mas os endereços continuam funcionando.

## Arquitetura

O navegador conversa direto com o Firebase. As consultas ao TMDB passam por um intermediário na Cloudflare, que guarda a chave em segredo.

```mermaid
flowchart LR
  subgraph Navegador
    app[app.js<br>rotas e catálogo]
    api[api.js]
    conta[account.js e admin.js<br>telas de conta]
    sessao[session.js]
    local[(localStorage)]
  end
  app --> api --> proxy[Intermediário<br>Cloudflare Workers] --> tmdb[API do TMDB]
  app --> local
  app -. carrega sob demanda .-> conta
  conta --> sessao
  sessao --> auth[Firebase Authentication]
  sessao --> banco[(Cloud Firestore)]
```

| Arquivo | Responsabilidade |
| --- | --- |
| `js/app.js` | Rotas, telas do catálogo, botões de favorito e início do app |
| `js/api.js` | Consultas ao intermediário e tratamento dos erros de resposta |
| `proxy/` | Intermediário do TMDB: chave, cache e limite de chamadas |
| `js/format.js` | Datas, notas, plataformas, trailer e escape de HTML |
| `js/discover.js` | Filtros, plataformas marcadas e sua conversão em consulta ao TMDB |
| `js/favorites.js` | Favoritos no navegador e em memória |
| `js/firebase.js` | Conexão com o projeto do Firebase |
| `js/session.js` | Login, perfil, favoritos da conta e operações de administração |
| `js/account.js` | Telas de conta e menu do cabeçalho |
| `js/admin.js` | Painel de administração |
| `js/validation.js` | Validação de formulários e mensagens de erro em português |
| `js/users.js` | Filtros e textos usados no perfil e no painel |
| `js/ui.js` | Avisos rápidos na tela |
| `js/screens.js` | Leitura do endereço e memória das telas visitadas |
| `js/share.js` | Compartilhar ou copiar o link de um filme |
| `css/styles.css` | Tema, layout e responsividade |
| `img/` | Ícones, imagem da prévia de link e logo do TMDB |
| `firestore.rules` | Regras de acesso ao banco |

## Como as partes principais funcionam

### Catálogo

- As listas carregam uma página por vez, com o botão "Carregar mais filmes".
- Filmes ainda não lançados ficam em um bloco separado, com a data de estreia no pôster.
- Voltar ou avançar repõe a tela como estava, com filmes, filtros e rolagem, sem consultar a lista de novo. As últimas 20 telas ficam em memória e se perdem ao recarregar a página.
- Se a pessoa sai de uma lista antes de a resposta chegar, ela termina de carregar na tela guardada. Na página do filme, a resposta antiga é descartada.
- Mudar as plataformas marcadas descarta as telas guardadas que dependem delas: a Descobrir e as páginas de filme.
- O intermediário guarda as respostas por 1 a 24 horas, então uma mudança no TMDB pode demorar a aparecer.

### Descobrir

- As plataformas marcadas ficam no `localStorage`, na chave `sessao:plataformas`. Elas ainda não acompanham a conta.
- Com plataformas marcadas, a lista mostra filmes incluídos na assinatura ou grátis. Aluguel e compra ficam de fora.
- O filtro de nota exige pelo menos 200 votos, para que um filme com um único voto 10 não suba na lista.
- O link compartilhado leva as plataformas de quem enviou. Quem abre vê a mesma lista e pode voltar para as próprias plataformas.
- A lista do TMDB não informa as plataformas de cada filme. Para mostrar os logos, o site faz uma consulta por pôster visível, e só quando há plataformas marcadas.

### Onde assistir

A disponibilidade vem do JustWatch, por meio do TMDB, e é dividida em grátis e pago (assinatura, aluguel e compra). O TMDB não fornece o link direto de cada plataforma. O site então abre a busca da própria plataforma com o título do filme ou, quando ela não aceita busca por link, a página do TMDB.

### Favoritos

Sem conta, os favoritos ficam no `localStorage`. Quando a pessoa entra, o app carrega os favoritos da conta, acrescenta os que estavam no navegador e limpa a cópia local. Depois disso, cada mudança é gravada no Firestore. Se a gravação for recusada, a mudança é desfeita na tela.

### Contas

- Entrada por e-mail e senha ou pelo Google.
- O cadastro pede senha com pelo menos 8 caracteres, uma letra e um número. Essa verificação é feita no navegador.
- Trocar a senha ou excluir a conta exige confirmar a identidade de novo.
- Uma conta bloqueada é desconectada ao tentar entrar.

O módulo de conta é separado do catálogo: se o Firebase não carregar, o catálogo continua funcionando.

## Dados

### Firestore

```text
users/{uid}
├── name, email, providers, role, blocked,
│   emailVerified, createdAt, lastLoginAt
└── favoritos/{id do filme}
    └── id, title, poster_path, release_date, vote_average, addedAt
```

`role` vale `user` ou `admin`. O primeiro administrador é definido manualmente no console do Firebase; os seguintes são promovidos pelo painel.

### Permissões

| Dado | Ação | Dono da conta | Administrador |
| --- | --- | --- | --- |
| Perfil | Ler | O próprio | Todos |
| Perfil | Criar | O próprio, sempre como usuário comum | Não cria o de outros |
| Perfil | Alterar | Nome e dados de acesso, se não estiver bloqueado | Papel e bloqueio de outras contas |
| Perfil | Excluir | O próprio, se não estiver bloqueado | O de outras contas |
| Favoritos | Ler e excluir | Os próprios | De todos |
| Favoritos | Criar e alterar | Os próprios, se não estiver bloqueado | Só os próprios |

### No navegador

| Chave | Conteúdo |
| --- | --- |
| `sessao:favoritos` | Favoritos de quem não entrou na conta |
| `sessao:email-digitado` | E-mail levado da tela de entrar para a de recuperar senha, só durante a sessão |

## Visual e acessibilidade

O tema parte da sala de cinema: fundo prateado como a tela de projeção (`#e8eaee`), vermelho-veludo das poltronas (`#8f1d2c`) e títulos em Big Shoulders Display, que lembra letreiros. Os textos usam Instrument Sans.

O layout se adapta ao celular. O site tem link para pular ao conteúdo, foco visível no teclado, rótulos para leitores de tela e respeita a preferência por menos animação.

## Testes e publicação

Os testes rodam com `npm test` e cobrem formatação, favoritos, compartilhamento, validação, filtros do painel e o intermediário do TMDB. As telas, as chamadas ao Firebase e as regras do Firestore não têm testes automatizados.

A cada push na `main`, o GitHub Actions roda os testes e, se passarem, publica `index.html`, `css/`, `img/` e `js/` no GitHub Pages. As regras do Firestore ficam fora desse processo: qualquer mudança em `firestore.rules` precisa ser publicada manualmente no console do Firebase. O intermediário também é publicado à parte, com os comandos do [README dele](proxy/README.md).

## Limitações conhecidas

- **Dependência do intermediário:** se ele sair do ar ou passar da cota gratuita da Cloudflare, o catálogo não carrega.
- **Exclusão de contas de terceiros:** o painel bloqueia a conta e apaga o registro, mas a exclusão do login é feita no console do Firebase.
- **Painel sem paginação:** todos os usuários são carregados de uma vez, o que pode pesar com uma base grande.
- **Disponibilidade só do Brasil:** a região está fixa no código.

## Próximos passos sugeridos

Ideias ainda não planejadas nem iniciadas:

1. Criar testes automatizados para as regras do Firestore com o emulador do Firebase.
2. Permitir a exclusão completa de contas pelo painel, com uma função no servidor.
3. Paginar a lista de usuários do painel.

## Histórico

| Data | Entrega |
| --- | --- |
| 11/12/2026 | Primeira versão do catálogo com a API do TMDB |
| 12/12/2026 | Onde assistir, com opções grátis e pagas |
| 12/12/2026 | Lista de filmes grátis e separação dos não lançados |
| 12/12/2026 | Links para as plataformas |
| 12/12/2026 | Contas de usuário e painel de administração |
| 15/12/2026 | Correções de segurança no painel e nas regras do Firestore |
| 15/12/2026 | Compartilhamento de filmes, prévia de link, ícone e logo do TMDB |
| 15/12/2026 | Catálogo sem chave por visitante, com intermediário na Cloudflare |
| 15/12/2026 | Tela Descobrir, com plataformas da pessoa e filtros combinados |
| 15/12/2026 | Voltar de um filme para o mesmo ponto da lista |

## Créditos

Dados e imagens do [The Movie Database (TMDB)](https://www.themoviedb.org/) e disponibilidade do [JustWatch](https://www.justwatch.com/br). Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.
