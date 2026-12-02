import type { Page } from "@playwright/test";

/**
 * Czeka, aż wszystkie wyspy Astro (formularze React z `client:load`) się zhydratują. Tekst wpisany wcześniej
 * ginie, a walidacja klienta blokuje wysyłkę. Używaj przed pierwszym wpisaniem do formularza, którego wysłanie
 * tworzy dane (rejestracja, nowy trening) — takiej akcji nie wolno ponawiać w `toPass`.
 * Zakłada wyspy `client:load`: wyspa `client:visible`/`client:idle` poza ekranem nie zhydratuje się bez przewinięcia
 * i ta funkcja czekałaby do limitu czasu — dla takich wysp najpierw przewiń do elementu.
 */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => !document.querySelector("astro-island[ssr]"));
}
