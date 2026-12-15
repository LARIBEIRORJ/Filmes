# Fase 2: apostas principais

As melhorias que mais mudam a experiência de quem usa o site. [Voltar ao ranking](README.md)

## 08. Voltar para o mesmo ponto da lista

**Impacto 4 · Esforço 2 · ROI 2,0**

**Problema.** Toda troca de tela recarrega a lista da página 1 e rola para o topo ([app.js, linha 429](../js/app.js#L429)). Quem carrega quatro páginas, abre um filme e volta perde o lugar. Abrir e voltar é o gesto mais comum em um catálogo.

**O que fazer**

- Guardar em memória, por entrada do histórico, os filmes carregados, a próxima página e a posição da rolagem.
- Restaurar esse estado só ao voltar ou avançar. Um clique no menu continua abrindo a lista do início.
- Aproveitar para tratar endereços malformados: `#/busca/100%` causa um erro em `decodeURIComponent` e deixa a tela vazia ([app.js, linha 385](../js/app.js#L385)).

**Pronto quando** a pessoa voltar de um filme da quarta página e encontrar a lista onde a deixou, sem nova chamada ao TMDB.

## 09. Acabar com a chave do TMDB por visitante

**Impacto 5 · Esforço 3 · ROI 1,7**

**Problema.** No site publicado, a primeira tela pede uma chave de API. Para ver qualquer filme, a pessoa precisa criar uma conta no TMDB e gerar a chave. É provável que a maioria desista ali, inclusive quem abre o projeto como portfólio.

**O que fazer**

- Criar um pequeno intermediário que guarde a chave em segredo e repasse as chamadas ao TMDB.
- Aceitar só os caminhos que o site usa, para ele não virar um acesso aberto à API.
- Guardar as respostas em cache por algumas horas. Os termos do TMDB proíbem cache por mais de seis meses.
- Trocar o endereço em [api.js](../js/api.js) e remover o formulário de chave e o botão "Trocar chave da API".
- Atualizar o README e o PROJETO.md.

**Opção recomendada.** Cloudflare Workers: o plano gratuito permite [100 mil chamadas por dia](https://developers.cloudflare.com/workers/platform/limits/) e não exige mudar a hospedagem do site. O Cloud Functions do Firebase manteria tudo em um só lugar, mas exige o plano Blaze.

**Riscos**

- O projeto passa a ter um serviço a mais para manter.
- A restrição por origem não impede o abuso fora do navegador. Vale adicionar um limite de chamadas por IP.
- A licença gratuita do TMDB não cobre uso comercial.

**Pronto quando** uma janela anônima abrir o site já com os filmes e a chave não aparecer no código nem nas chamadas do navegador.

## 10. Filtros combinados

**Impacto 5 · Esforço 3 · ROI 1,7**

**Problema.** Hoje só dá para usar um critério por vez: ou gênero, ou grátis. Não é possível pedir "comédias grátis com nota acima de 7", que é a pergunta central do projeto.

**O que fazer**

- Criar uma tela "Descobrir" com gênero, preço (grátis ou assinatura), ano, nota mínima e duração.
- Usar o `/discover/movie`, que o site já chama e que aceita esses critérios juntos.
- Exigir um mínimo de votos quando houver filtro de nota. Sem isso, filmes com um único voto 10 sobem na lista.
- Guardar os filtros na URL, para que a busca possa ser compartilhada.

**Limite.** A busca por título do TMDB não aceita esses filtros, então eles não valem para a tela de resultados.

**Pronto quando** a combinação do exemplo funcionar e o link reproduzir a mesma lista em outro navegador.

## 11. Minhas plataformas

**Impacto 4 · Esforço 2 · ROI 2,0**

**Problema.** "Onde assistir" mostra todas as plataformas, inclusive as que a pessoa não assina.

**O que fazer**

- Deixar a pessoa marcar as plataformas que tem, com a lista que o TMDB oferece para o Brasil.
- Adicionar o filtro "Só nas minhas plataformas" e destacá-las na página do filme.
- Guardar a escolha no navegador. A sincronização com a conta pode vir depois e exige mudar as regras do Firestore.

**Depende de.** Item 10.

**Pronto quando** o filtro trouxer apenas filmes disponíveis nas plataformas marcadas.

## 12. Medir o uso do site

**Impacto 3 · Esforço 2 · ROI 1,5**

**Problema.** Não há dados sobre quantas pessoas passam da tela da chave nem sobre quais telas são usadas. As prioridades deste roadmap são, por isso, estimativas.

**O que fazer**

- Adotar uma ferramenta de métricas sem cookies e sem dados pessoais, como GoatCounter ou Plausible.
- Registrar as trocas de tela manualmente, porque as rotas com `#` não contam como páginas novas.
- Não enviar o texto das buscas.
- Acompanhar poucos números: visitas, pessoas que chegam a ver um filme e cliques em "onde assistir".
- Explicar a coleta em uma nota de privacidade.

**Pronto quando** for possível responder quantos visitantes abriram pelo menos um filme na semana.

## 13. Política de segurança de conteúdo (CSP)

**Impacto 3 · Esforço 2 · ROI 1,5**

**Problema.** As telas são montadas como texto HTML, então um único escape esquecido vira uma falha, como no item 01. Não há uma segunda barreira.

**O que fazer**

- Trocar os dois `onerror` escritos no HTML ([linha 95](../js/app.js#L95) e [linha 279](../js/app.js#L279) do app.js) por um ouvinte no JavaScript.
- Adicionar a política em uma etiqueta `<meta>`, já que o GitHub Pages não permite configurar cabeçalhos.
- Liberar só as origens usadas: TMDB, Firebase, login do Google e Google Fonts.

**Pronto quando** o site e o login com Google funcionarem sem erros de CSP no console e um script injetado for bloqueado.
