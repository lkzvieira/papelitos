# Papelitos

Jogo de papelitos (fishbowl) presencial no estilo Jackbox: a TV mostra o jogo e
cada pessoa joga pelo navegador do celular. Quatro rounds com os mesmos papelitos:
Descrever, Uma palavra, Mímica e Barulho.

## Estrutura

| Pasta | O que é |
|---|---|
| `supabase/functions/_shared/engine.ts` | Motor do jogo (regras). Código puro, usado pelo servidor e pela demo. |
| `supabase/functions/game/` | Edge Function: o servidor que valida todas as jogadas. |
| `supabase/migrations/` | Tabelas, permissões (RLS) e a função de commit atômico. |
| `app/` | Front-end React (telas da TV e do celular, e a demo). |
| `.github/workflows/pages.yml` | Publica o site no GitHub Pages a cada push. |
| `.github/workflows/keepalive.yml` | Mantém o Supabase grátis acordado. |

O servidor é a autoridade: o celular só pede "acertei", "pulei" etc., e quem decide
é a Edge Function. As palavras ficam numa tabela que nenhum cliente consegue ler; a
TV e os celulares só recebem o que podem ver.

## Rodar a demo (sem servidor)

```bash
cd app
npm install
npm run dev        # abre http://localhost:5173/#/demo
npm test           # testes do motor do jogo
```

## Colocar online (Supabase)

1. Crie um projeto grátis em https://supabase.com.
2. Em **Authentication > Sign In / Providers**, ative **Allow anonymous sign-ins**.
3. Conecte o projeto com a CLI do Supabase (precisa de Node):
   ```bash
   npx supabase login
   npx supabase link --project-ref SEU_PROJECT_REF
   ```
4. Crie as tabelas e publique o servidor:
   ```bash
   npx supabase db push
   npx supabase functions deploy game
   ```
5. Configure o front: copie `app/.env.example` para `app/.env.local` e preencha a URL e
   a chave anon/publishable (em **Project Settings > API**).
6. Gere o site e hospede a pasta `app/dist` (Netlify, Vercel, Cloudflare Pages,
   GitHub Pages…):
   ```bash
   cd app && npm run build
   ```
7. (Opcional) No GitHub, crie os secrets `SUPABASE_URL` e `SUPABASE_ANON_KEY` para o
   workflow que mantém o projeto acordado.

## Como jogar

- No notebook/TV: abra o site e toque em **Criar sala nesta tela (TV)**.
- Nos celulares: leiam o QR code ou entrem com o código de 4 letras.
- O primeiro celular a entrar vira o host (👑). O host e a TV controlam o jogo.
