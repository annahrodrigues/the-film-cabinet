# The Film Cabinet

Cinemateca particular, com cara de arquivo antigo: descubra filmes, registre o que já viu num diário, guarde o que quer ver, dê notas e favorite.

## O que dá para fazer

- **Descobrir**: em alta, em cartaz no Brasil, clássicos de antes de 1980, recomendações baseadas nos seus favoritos e nas suas notas altas, e filtros por gênero, década e idioma.
- **Ficha do filme**: sinopse, elenco, equipe, trailer, onde assistir no Brasil, classificação indicativa e filmes parecidos.
- **Registrar**: marcar como visto, “quero ver”, favorito ♥ e nota de ½ a 5 estrelas.
- **Diário**: registros com data, nota, resenha e marcação de revisão, agrupados por mês.
- **Meu Gabinete**: listas de vistos, quero ver (com sorteio do “filme da noite”), favoritos, avaliações e estatísticas.
- **Pessoas**: filmografia de diretores e atores, com “você viu X de Y”.
- **Importar do Letterboxd**: envie o .zip exportado do Letterboxd para trazer diário, notas, resenhas, curtidas e watchlist.
- **Backup**: exporte e restaure tudo em JSON.

## Como funciona

- Os dados dos filmes vêm da [TMDB](https://www.themoviedb.org). Na primeira abertura, o app pede uma chave gratuita da API (Configurações → API no site da TMDB).
- Seus registros e a chave ficam **apenas no `localStorage` do navegador**. Não há servidor nem conta. Use o backup para trocar de aparelho.

## Rodando localmente

```bash
npm install
npm run dev
```

## Publicação

Cada push na branch `main` gera o build e publica no GitHub Pages (`.github/workflows/deploy.yml`).

---

Este produto usa a API da TMDB, mas não é endossado nem certificado pela TMDB.
