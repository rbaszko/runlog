# Usunięcie konta (S-06): plan brief

> Full plan: `context/changes/delete-account/plan.md`

## What & Why

Biegacz musi móc usunąć swoje konto wraz ze wszystkimi danymi (FR-012, must-have; NFR „dane biegacza można usunąć razem z kontem”). S-06 to ostatni wycinek roadmapy MVP.

## Starting Point

Tabele `workouts` i `target_races` mają już `on delete cascade` do `auth.users` (przygotowane pod S-06), ale aplikacja działa wyłącznie na kluczu publicznym i nie ma strony konta. Wzorce `?notice=`, kodów `?error=` i formularzy z natywnym POST są gotowe z S-04/S-05.

## Desired End State

Na nowej stronie `/account` (link „Konto” w Topbarze) biegacz wpisuje swój e-mail i usuwa konto. Konto, treningi i bieg docelowy znikają, sesja jest czyszczona, a `/` pokazuje „Konto i wszystkie dane zostały usunięte.” Ponowne logowanie tymi danymi się nie udaje.

## Key Decisions Made

| Decision           | Choice                                                                          | Why (1 sentence)                                                   |
| ------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Mechanizm usuwania | Funkcja SQL `delete_own_account()` (`security definer`, bez argumentów) + `rpc` | Bez klucza administratora w runtime; sprawdzone lokalnie z kaskadą |
| Potwierdzenie      | Wpisanie własnego e-maila (przeglądarka + serwer)                               | Świadoma decyzja przy nieodwracalnej operacji, bez hasła           |
| Miejsce w UI       | Strona `/account`, link „Konto” w Topbarze                                      | Akcja niszcząca z dala od codziennych ekranów                      |
| Po usunięciu       | Wylogowanie lokalne, `/` z `?notice=accountDeleted`                             | Biegacz widzi skutek; ten sam wzorzec co w S-04                    |
| Wylogowanie        | `signOut({ scope: "local" })`                                                   | Konto już nie istnieje — tylko czyścimy ciasteczka                 |

## Scope

**In scope:**

- Migracja z funkcją, trasa `POST /api/account/delete`, `account.ts` (kody, `emailMatches`), `accountNoticeMessage`
- Strona `/account`, `DeleteAccountForm` + hook, link w Topbarze, `PROTECTED_ROUTES`, komunikat na `/`
- Smoke (zły e-mail, usunięcie, brak logowania, strona, anonimowy), `/dev/ui`, `GUARDED_FILES`, `CLAUDE.md`, zrzuty

**Out of scope:**

- Klucz administratora / `auth.admin.deleteUser`, hasło przy usuwaniu, mail potwierdzający, karencja, przywracanie
- Inne ustawienia konta, eksport danych, zmiany w tabelach domenowych

## Architecture / Approach

Natywny formularz POST → trasa API (zod, `emailMatches` z `locals.user.email`) → `supabase.rpc("delete_own_account")` jako `authenticated` → funkcja usuwa `auth.users where id = auth.uid()` → kaskada usuwa treningi i bieg → `signOut({ scope: "local" })` → `/?notice=accountDeleted`.

## Phases at a Glance

| Phase                        | What it delivers                                                      | Key risk                                               |
| ---------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------ |
| 1. Baza i trasa              | Funkcja, trasa, kody, komunikat, smoke usunięcia                      | Uprawnienia funkcji (za szerokie = cudzy dostęp)       |
| 2. Strona konta i komunikaty | `/account`, formularz, nawigacja, komunikat na `/`, strażnicy, zrzuty | Przypadkowe usunięcie — przycisk musi czekać na e-mail |

**Prerequisites:** lokalny Supabase; migracja na produkcję (`npx supabase db push --linked`, za Twoją zgodą) **przed merge**.
**Estimated effort:** 1 sesja, 2 fazy.

## Open Risks & Assumptions

- Usunięcie jest nieodwracalne (brak kosza i karencji) — świadomie, zgodnie z PRD.
- Zakładamy, że produkcyjny Supabase pozwala funkcji `security definer` właściciela `postgres` usuwać z `auth.users` tak jak lokalny (sprawdzone lokalnie; potwierdzi smoke po `db push` tylko pośrednio — readonly smoke nie usuwa kont).

## Success Criteria (Summary)

- Biegacz usuwa konto w kilku krokach i widzi potwierdzenie.
- Po usunięciu nie ma jego konta, treningów ani biegu; logowanie się nie udaje.
- Nikt nie usunie cudzego konta, a przypadkowe kliknięcie nie wystarczy.
