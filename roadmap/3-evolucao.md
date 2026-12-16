# Fase 3: evolução

Melhorias que rendem mais depois das fases anteriores. [Voltar ao ranking](README.md)

## 14. Testar e publicar as regras automaticamente

**Impacto 4 · Esforço 3 · ROI 1,3**

**Problema.** As regras do Firestore são a única proteção dos dados das contas. Elas não têm testes e são publicadas à mão, então a versão do repositório e a do console podem divergir sem ninguém notar.

**O que fazer**

- Testar as regras com o emulador do Firebase: perfil próprio e de terceiros, autopromoção, conta bloqueada e os casos do item 02.
- Rodar esses testes no GitHub Actions.
- Publicar as regras pelo workflow quando os testes passarem, com uma credencial restrita a isso.

**Atenção.** Será a primeira dependência de desenvolvimento do projeto. O site publicado continua sem nenhuma.

**Pronto quando** uma regra afrouxada de propósito fizer o workflow falhar.

## 15. Separar "quero ver" de "já vi"

**Impacto 4 · Esforço 3 · ROI 1,3**

**Problema.** Os favoritos misturam o que a pessoa quer assistir com o que já assistiu. A lista cresce e perde a utilidade.

**O que fazer**

- Adicionar uma situação a cada filme salvo e abas na tela de favoritos.
- Permitir ordenar por data em que foi salvo, nota e ano.
- Tratar os favoritos existentes como "quero ver", sem migrar dados.
- Incluir o campo novo nas regras do Firestore, que hoje recusam campos desconhecidos, e publicá-las antes do site.

**Depende de.** Fica mais seguro depois do item 14.

**Pronto quando** a situação sincronizar entre dois aparelhos e os favoritos antigos continuarem aparecendo.

## 16. Mostrar quais favoritos estão de graça

**Impacto 4 · Esforço 3 · ROI 1,3**

**Problema.** A disponibilidade muda com o tempo. Para saber se um filme salvo ficou grátis, a pessoa precisa abrir um por um.

**O que fazer**

- Na tela de favoritos, marcar com "Grátis agora" os filmes disponíveis sem custo e oferecer um filtro.
- Consultar a disponibilidade aos poucos, com cache de um dia, porque é uma chamada ao TMDB por filme.

**Já ajuda.** O cache do item 09 é compartilhado entre visitantes.

**Fora do escopo.** Avisos por e-mail ou notificação exigem uma tarefa agendada no servidor. Só valem a pena se a marcação for usada.

**Pronto quando** uma lista com 50 favoritos mostrar as marcações sem travar a tela.

## 17. Testes de ponta a ponta

**Impacto 3 · Esforço 3 · ROI 1,0**

**Problema.** Os 78 testes cobrem só funções isoladas e o intermediário do TMDB. Rotas, telas e login não são testados, e o deploy é automático: um erro em `app.js` pode ir ao ar com todos os testes passando.

**O que fazer**

- Usar o Playwright com respostas simuladas do TMDB.
- Cobrir poucos fluxos: abrir a lista, buscar, abrir um filme, favoritar, voltar e entrar na conta com o emulador do Firebase.

**Pronto quando** um erro proposital em `app.js` impedir o deploy.

## 18. Instalar como aplicativo (PWA)

**Impacto 2 · Esforço 2 · ROI 1,0**

**Problema.** O site não pode ser instalado com identidade própria e não abre sem internet.

**O que fazer**

- Adicionar o manifesto e os ícones, aproveitando o item 04.
- Criar um service worker que guarde os arquivos do site e mostre os favoritos locais sem conexão.
- Garantir que uma versão nova substitua a antiga, para ninguém ficar preso a arquivos desatualizados.

**Pronto quando** o site puder ser instalado no celular e abrir em modo avião.
