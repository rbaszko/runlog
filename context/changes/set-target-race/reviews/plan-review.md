<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Bieg docelowy (S-02)

- **Plan**: `context/changes/set-target-race/plan.md`
- **Mode**: Deep
- **Date**: 2026-11-24
- **Verdict**: SOUND
- **Findings**: 0 critical, 2 warnings, 1 observation

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | WARNING |

## Grounding

7/7 paths ✓, 6/6 symbols ✓ (`addDays`, `todayInAppZone`, `MAX_DISTANCE_KM`, `MAX_ELEVATION_GAIN_M`, `warsawDate`, `formatDistance`), brief↔plan ✓, Progress↔Phase ✓ (3/3 fazy, 17/17 kryteriów).

Zweryfikowane: upsert `onConflict: "user_id"` ma komplet uprawnień (unique, grant select/insert/update, polityki insert + update + select dla `RETURNING`); `with check` blokuje podmianę `user_id`; migracja addytywna; kolejność `db push` → merge zgodna z `lessons.md`.

## Findings

### F1 — FormField nie obsługuje `min`

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — #5 Strona edycji i wyspa
- **Detail**: Plan zakłada `min={today}` na polu daty, ale `FormFieldProps` (`src/components/auth/FormField.tsx:9-22`) ma tylko `max`; zmiana współdzielonego komponentu nie była wymieniona.
- **Fix**: Dopisać `FormField.tsx` do #5 z kontraktem `min?: string` przekazywanym do `<input>`.
- **Decision**: FIXED

### F2 — Czwarty link w Topbar na wąskim ekranie

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 2 — #6 Nawigacja
- **Detail**: Topbar (`src/components/Topbar.astro:5-21`) to jeden rząd `justify-between`; po dodaniu „Bieg docelowy” przy ~360 px rząd się przepełni (NFR mobile). Kryterium 2.7 nie obejmowało Topbar.
- **Fix**: W #6 zawijanie Topbar (`flex-wrap`, e-mail `truncate`/ukryty poniżej `sm`) + notka w fazie, że 2.7 obejmuje Topbar.
- **Decision**: FIXED

### F3 — Konwersja `distanceKm` → wartość formularza niedookreślona

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — #5
- **Detail**: `formatDistance` dokleja „ km” (`src/lib/format.ts:21-23`); użyty w prefillu wywaliłby walidację przy ponownym zapisie.
- **Fix**: `String(distanceKm).replace(".", ",")`, bez `formatDistance`.
- **Decision**: FIXED
