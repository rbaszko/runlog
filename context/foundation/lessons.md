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
- **Rule**: Przeciw produkcji (`https://runlog.rbaszko.workers.dev`) uruchamiaj wyłącznie `SMOKE_MODE=readonly BASE_URL=https://runlog.rbaszko.workers.dev npm run smoke`. Pełny smoke tylko lokalnie lub w CI z lokalnym Supabase. Od 2026-12-02 pełny smoke, scenariusz i e2e same odmawiają (kod 2, przed żądaniami) nielokalnego celu (`src/lib/local-target.ts`) — to druga linia, nie zamiennik tej reguły. Nowy skrypt zapisujący wywołuje `checkWriteTarget` jako pierwszą instrukcję.
- **Applies to**: implement, impl-review

## Workers Builds deploys every push to main; the ruleset guards the merge, `build:gated` guards the deploy

- **Context**: Auto-deploy RunLog przez Cloudflare Workers Builds; GitHub Actions (`ci`, `smoke`) działa równolegle. Repo jest publiczne, a ruleset na `main` wymaga PR i zielonych checków `ci` + `smoke`.
- **Problem**: Workers Builds nie czeka na GitHub Actions — deployuje każdy push na `main`. Ruleset blokuje merge z czerwonym CI, ale nie widzi deployu; `build:gated` widzi deploy, ale nie uruchamia testów wymagających Dockera. (Do 2026-12-02 repo było prywatne bez ochrony gałęzi i `build:gated` było jedyną bramką.)
- **Rule**: Każdy merge na `main` to deploy na produkcję — pracuj przez PR-y, merguj tylko przy zielonym `ci` + `smoke`. Nowa obowiązkowa kontrola bez Dockera trafia do `build:gated` **i** CI `ci`; z Dockerem (pgTAP, smoke, scenariusz, e2e) — do joba `smoke` (chroni ją ruleset). Po deployu uruchom readonly smoke; przy awarii `wrangler rollback` (za zgodą człowieka), potem fix forward.
- **Applies to**: plan, implement, impl-review

## Local full smoke: own port, `.dev.vars` swapped before build, prove the target is local

- **Context**: Pełny `npm run smoke` lokalnie, przeciw `npm run preview` z lokalnym Supabase. Lokalny `.dev.vars` człowieka wskazuje produkcyjny Supabase, a jego `npm run dev` zwykle działa na porcie 4321.
- **Problem**: Agent podmienił `.dev.vars` dopiero po buildzie i uruchomił smoke z `BASE_URL=http://localhost:4321`. Build kopiuje `.dev.vars` do `dist/server/.dev.vars`, a `astro preview` przy zajętym 4321 po cichu przechodzi na 4322. Smoke trafiał więc w serwer dev człowieka z produkcyjnym Supabase (zużyty limit SMTP), a sprzątanie „procesu na 4321” wyłączało ten serwer dev.
- **Rule**: (1) Podmień `.dev.vars` na lokalny Supabase **przed** `npm run build` i sprawdź, że `dist/server/.dev.vars` wskazuje `127.0.0.1`. (2) Uruchom preview na wolnym, sprawdzonym porcie innym niż 4321 i ustaw `BASE_URL` na ten port; przerwij, jeśli log preview zawiera „is in use”. (3) Przed smoke wyślij próbne logowanie i potwierdź w `docker logs supabase_auth_*`, że lokalny auth je dostał. (4) Zatrzymuj tylko własny proces (PID z `.astro/preview.json`), nigdy „cokolwiek na porcie”. Na koniec przywróć `.dev.vars` i przebuduj.
- **Applies to**: implement, impl-review
