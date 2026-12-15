# Roadmap do Sessão

Melhorias para o projeto, ordenadas pelo retorno sobre o esforço (ROI). A lista parte da leitura do código em 15/12/2026 e do objetivo descrito no [PROJETO.md](../PROJETO.md): ajudar a pessoa a descobrir o que ver, se vale a pena e onde assistir, de preferência de graça.

## Como o ROI foi calculado

**ROI = impacto ÷ esforço**, cada um numa escala de 1 a 5.

| Nota | Impacto | Esforço |
| --- | --- | --- |
| 1 | Quase ninguém percebe | Poucas linhas, em um ou dois arquivos |
| 3 | Melhora clara para parte das pessoas | Vários arquivos ou um serviço novo e simples |
| 5 | Muda o uso do site ou evita um dano sério | Muda a arquitetura |

As notas de impacto são estimativas: o site ainda não mede o uso. O item 12 resolve isso, e as notas devem ser revistas depois dele.

## Ranking

| Nº | Melhoria | Tipo | Impacto | Esforço | ROI | Fase |
| --- | --- | --- | :-: | :-: | :-: | --- |
| 01 | [Corrigir injeção de HTML no painel](1-ganhos-rapidos.md#01-corrigir-injeção-de-html-no-painel) (feito) | Segurança | 5 | 1 | **5,0** | 1 |
| 02 | [Validar tipos e tamanhos nas regras do Firestore](1-ganhos-rapidos.md#02-validar-tipos-e-tamanhos-nas-regras-do-firestore) (falta testar e publicar) | Segurança | 3 | 1 | **3,0** | 1 |
| 03 | [Incluir o logo do TMDB](1-ganhos-rapidos.md#03-incluir-o-logo-do-tmdb) | Conformidade | 3 | 1 | **3,0** | 1 |
| 04 | [Prévia de link e ícone do site](1-ganhos-rapidos.md#04-prévia-de-link-e-ícone-do-site) | Divulgação | 2 | 1 | **2,0** | 1 |
| 05 | [Botão de compartilhar filme](1-ganhos-rapidos.md#05-botão-de-compartilhar-filme) | Produto | 2 | 1 | **2,0** | 1 |
| 06 | [Desfazer o favorito quando a gravação falha](1-ganhos-rapidos.md#06-desfazer-o-favorito-quando-a-gravação-falha) | Correção | 2 | 1 | **2,0** | 1 |
| 07 | [Impedir que um pull request cancele o deploy](1-ganhos-rapidos.md#07-impedir-que-um-pull-request-cancele-o-deploy) | Infraestrutura | 2 | 1 | **2,0** | 1 |
| 08 | [Voltar para o mesmo ponto da lista](2-apostas-principais.md#08-voltar-para-o-mesmo-ponto-da-lista) | Produto | 4 | 2 | **2,0** | 2 |
| 09 | [Acabar com a chave do TMDB por visitante](2-apostas-principais.md#09-acabar-com-a-chave-do-tmdb-por-visitante) | Produto | 5 | 3 | **1,7** | 2 |
| 10 | [Filtros combinados](2-apostas-principais.md#10-filtros-combinados) | Produto | 5 | 3 | **1,7** | 2 |
| 11 | [Minhas plataformas](2-apostas-principais.md#11-minhas-plataformas) | Produto | 4 | 2 | **2,0** | 2 |
| 12 | [Medir o uso do site](2-apostas-principais.md#12-medir-o-uso-do-site) | Dados | 3 | 2 | **1,5** | 2 |
| 13 | [Política de segurança de conteúdo (CSP)](2-apostas-principais.md#13-política-de-segurança-de-conteúdo-csp) | Segurança | 3 | 2 | **1,5** | 2 |
| 14 | [Testar e publicar as regras automaticamente](3-evolucao.md#14-testar-e-publicar-as-regras-automaticamente) | Segurança | 4 | 3 | **1,3** | 3 |
| 15 | [Separar "quero ver" de "já vi"](3-evolucao.md#15-separar-quero-ver-de-já-vi) | Produto | 4 | 3 | **1,3** | 3 |
| 16 | [Mostrar quais favoritos estão de graça](3-evolucao.md#16-mostrar-quais-favoritos-estão-de-graça) | Produto | 4 | 3 | **1,3** | 3 |
| 17 | [Testes de ponta a ponta](3-evolucao.md#17-testes-de-ponta-a-ponta) | Qualidade | 3 | 3 | **1,0** | 3 |
| 18 | [Instalar como aplicativo (PWA)](3-evolucao.md#18-instalar-como-aplicativo-pwa) | Produto | 2 | 2 | **1,0** | 3 |

O item 11 aparece depois do 10, apesar do ROI maior, porque depende dele.

## Por onde começar

1. **Item 01.** Corrigido em 15/12/2026.
2. **O restante da fase 1, começando pelo item 02.** São mudanças pequenas e independentes.
3. **Item 09.** Não tem o maior ROI, mas tem o maior impacto: hoje quem abre o site publicado só vê um formulário de chave. Enquanto isso não mudar, poucas pessoas chegam a usar as outras melhorias. Se possível, faça o item 12 antes, para comparar o uso antes e depois.

## Fases

- [Fase 1: ganhos rápidos](1-ganhos-rapidos.md)
- [Fase 2: apostas principais](2-apostas-principais.md)
- [Fase 3: evolução](3-evolucao.md)

## O que não vale a pena agora

| Ideia | ROI | Por que esperar | Quando reconsiderar |
| --- | :-: | --- | --- |
| Páginas próprias por filme, para aparecer no Google | 0,6 | Exige trocar as rotas com `#` e gerar páginas no servidor ou em um build | Se a busca virar o principal canal de divulgação |
| Paginar o painel de usuários | 0,5 | Só pesa com muitas contas. Cada abertura do painel lê todos os perfis, e a cota gratuita é de [50 mil leituras por dia](https://firebase.google.com/docs/firestore/pricing) | Quando houver algumas centenas de contas |
| Excluir contas de terceiros pelo painel | 0,5 | Precisa de uma função no servidor, que [exige o plano Blaze](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans). O bloqueio já resolve o caso urgente | Se os pedidos de exclusão forem frequentes |
| Migrar para um framework | 0,2 | Contraria o objetivo do projeto e não resolve nenhum problema atual | Só se o objetivo mudar |
