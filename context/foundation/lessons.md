# Lessons Learned

> Append-only register of recurring rules and patterns. Re-read at start by /10x-frame, /10x-research, /10x-plan, /10x-plan-review, /10x-implement, /10x-impl-review.

## Use native JS/TS APIs, not lodash

- **Context**: Implementacja funkcji w aplikacji TypeScript po stronie frontendu i backendu.
- **Problem**: Agent użył `_.filter()`, mimo że lodash nie jest częścią projektu. To dodałoby niepotrzebną zależność i rozjechało lokalną konwencję pracy z natywnymi API.
- **Rule**: Nie dodawaj lodash bez jasnego wskazania. Projekt preferuje natywne funkcje JS/TS w standardzie 2026+.
- **Applies to**: plan, implement, impl-review

## Never `wrangler pages deploy` — RunLog is a Worker

- **Context**: Deploy aplikacji Astro na Cloudflare (`@astrojs/cloudflare` v14, Worker `runlog`, Static Assets).
- **Problem**: Starsze poradniki i wcześniejszy `tech-stack.md` (`cloudflare-pages`) prowadzą do Cloudflare Pages. Adapter porzucił Pages w v13, więc `wrangler pages deploy` utworzyłby osobny, nieskonfigurowany projekt Pages bez sekretów.
- **Rule**: Deploy wyłącznie przez Workers Builds (push na `main`) albo, wyjątkowo i za zgodą człowieka, `npx wrangler deploy`. Nigdy `wrangler pages deploy` ani `wrangler pages project create`.
- **Applies to**: plan, implement, impl-review

## Never run the full smoke test against production

- **Context**: `scripts/smoke.mjs` testuje cały flow auth (signup → signin → dashboard → signout).
- **Problem**: Na produkcji pełny smoke tworzy użytkowników `smoke-*@example.com` w produkcyjnym Supabase, zużywa limit maili wbudowanego SMTP (~2/h) na odbite wiadomości i i tak pada na „signin accepts correct password”, bo potwierdzanie e-maila jest włączone.
- **Rule**: Przeciw produkcji (`https://runlog.rbaszko.workers.dev`) uruchamiaj wyłącznie `SMOKE_MODE=readonly npm run smoke`. Pełny smoke tylko lokalnie lub w CI z lokalnym Supabase.
- **Applies to**: implement, impl-review

## Workers Builds deploys every push to main; `build:gated` is the only gate

- **Context**: Auto-deploy RunLog przez Cloudflare Workers Builds; GitHub Actions (`ci`, `smoke`) działa równolegle.
- **Problem**: Workers Builds nie czeka na GitHub Actions, a w prywatnym repo na darmowym koncie GitHub nie wymusza ochrony gałęzi. Commit z zepsutym flow auth, który przechodzi lint i build, trafia na produkcję mimo czerwonego smoke.
- **Rule**: Każdy push na `main` to deploy na produkcję. Pracuj przez PR-y i merguj dopiero przy zielonym CI. Nowe obowiązkowe kontrole dodawaj do `build:gated` w `package.json`, nie tylko do `ci.yml`. Po deployu uruchom readonly smoke; przy awarii `wrangler rollback` (za zgodą człowieka), potem fix forward.
- **Applies to**: plan, implement, impl-review

## Local full smoke: own port, `.dev.vars` swapped before build, prove the target is local

- **Context**: Pełny `npm run smoke` lokalnie, przeciw `npm run preview` z lokalnym Supabase. Lokalny `.dev.vars` człowieka wskazuje produkcyjny Supabase, a jego `npm run dev` zwykle działa na porcie 4321.
- **Problem**: Agent podmienił `.dev.vars` dopiero po buildzie i uruchomił smoke z `BASE_URL=http://localhost:4321`. Build kopiuje `.dev.vars` do `dist/server/.dev.vars`, a `astro preview` przy zajętym 4321 po cichu przechodzi na 4322. Smoke trafiał więc w serwer dev człowieka z produkcyjnym Supabase (zużyty limit SMTP), a sprzątanie „procesu na 4321” wyłączało ten serwer dev.
- **Rule**: (1) Podmień `.dev.vars` na lokalny Supabase **przed** `npm run build` i sprawdź, że `dist/server/.dev.vars` wskazuje `127.0.0.1`. (2) Uruchom preview na wolnym, sprawdzonym porcie innym niż 4321 i ustaw `BASE_URL` na ten port; przerwij, jeśli log preview zawiera „is in use”. (3) Przed smoke wyślij próbne logowanie i potwierdź w `docker logs supabase_auth_*`, że lokalny auth je dostał. (4) Zatrzymuj tylko własny proces (PID z `.astro/preview.json`), nigdy „cokolwiek na porcie”. Na koniec przywróć `.dev.vars` i przebuduj.
- **Applies to**: implement, impl-review
