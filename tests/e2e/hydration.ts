import type { Page } from "@playwright/test";

/**
 * Czeka, aż wszystkie wyspy Astro (formularze React z `client:load`) się zhydratują. Tekst wpisany wcześniej
 * ginie, a walidacja klienta blokuje wysyłkę. Używaj przed pierwszym wpisaniem do formularza, którego wysłanie
 * tworzy dane (rejestracja, nowy trening) — takiej akcji nie wolno ponawiać w `toPass`.
 */
export async function waitForHydration(page: Page): Promise<void> {
  await page.waitForFunction(() => !document.querySelector("astro-island[ssr]"));
}
