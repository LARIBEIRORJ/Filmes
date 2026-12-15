# Intermediário do TMDB

Pequeno serviço na Cloudflare que guarda a chave do TMDB em segredo. O site pede os filmes a ele, e ele consulta o TMDB.

- Aceita só as consultas que o site usa e só a partir dos endereços listados em `ORIGINS`.
- Guarda as respostas por 1 a 24 horas. O cabeçalho `X-Cache` mostra se a resposta veio do cache (`HIT`) ou do TMDB (`MISS`).
- Limita cada IP a cerca de 120 consultas por minuto.

## Publicar

Com uma conta gratuita na Cloudflare e o Node 22.19 ou mais novo, rode nesta pasta:

```bash
npx wrangler login                 # autoriza no navegador
npx wrangler deploy                # publica e mostra o endereço
npx wrangler secret put TMDB_KEY   # pede a chave (v3) ou o token (v4) do TMDB
```

Abra o endereço mostrado: a resposta deve ser `{"status":"ok"}`.

Repita o `deploy` quando o código mudar. A chave continua cadastrada.

## Testar localmente

Crie o arquivo `.dev.vars` nesta pasta com `TMDB_KEY="sua-chave"` e rode `npx wrangler dev`. Esse arquivo está no `.gitignore`.

Os testes automatizados rodam com `npm test`, na raiz do projeto, sem acessar o TMDB.
