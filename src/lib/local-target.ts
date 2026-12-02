// Reguła „cel musi być lokalny” dla testów, które zapisują dane (smoke w trybie full, scenariusz oceny, E2E).
// Ryzyko #5 z context/foundation/test-plan.md: pełny smoke na produkcji założył śmieciowe konta i zużył limit maili.
// Czysta funkcja, bez fs i process — wywołujący czytają pliki i kończą proces. Skrypty Node (.mjs) importują ten plik
// bezpośrednio (Node 26 wymazuje typy), więc tylko składnia wymazywalna: bez enum, namespace i parameter properties.

export const LOCAL_HOSTS: ReadonlySet<string> = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Host z URL-a albo "" dla nieczytelnego. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

/** Czy URL wskazuje lokalny host. Nieczytelny URL nie jest lokalny. */
export function isLocalUrl(url: string): boolean {
  return LOCAL_HOSTS.has(hostOf(url));
}

/** Wszystkie wpisy SUPABASE_URL z treści .dev.vars, w kolejności (runtime bierze ostatni). */
export function supabaseUrlsIn(devVars: string): string[] {
  return [...devVars.matchAll(/^\s*SUPABASE_URL\s*=\s*["']?([^"'\s#]+)/gm)].map((match) => match[1]);
}

export interface DevVarsFile {
  /** Nazwa do komunikatu, np. ".dev.vars" albo "dist/server/.dev.vars". */
  label: string;
  /** Treść pliku; null, gdy plik nie istnieje. */
  content: string | null;
}

export interface WriteTargetInput {
  /** Adres aplikacji. Pomiń pole, gdy wywołujący sam ustala cel (np. Playwright uruchamia własny serwer). */
  baseUrl?: string;
  /** Pliki .dev.vars, z których serwer może wziąć Supabase. Przynajmniej jeden musi istnieć. */
  devVarsFiles: DevVarsFile[];
}

export type WriteTargetVerdict = { ok: true } | { ok: false; reasons: string[] };

/**
 * Czy test zapisujący może ruszyć: jawny, lokalny adres aplikacji (gdy podany do sprawdzenia) i każdy istniejący
 * .dev.vars z dokładnie jednym, lokalnym SUPABASE_URL. Brak wszystkich plików = odmowa (nie da się dowieść celu).
 */
export function checkWriteTarget({ baseUrl, devVarsFiles }: WriteTargetInput): WriteTargetVerdict {
  const reasons: string[] = [];

  if (baseUrl !== undefined) {
    if (baseUrl.trim() === "") {
      reasons.push("BASE_URL is required (e.g. BASE_URL=http://localhost:4399).");
    } else if (!isLocalUrl(baseUrl)) {
      reasons.push(`BASE_URL "${baseUrl}" is not local (allowed hosts: ${[...LOCAL_HOSTS].join(", ")}).`);
    }
  }

  const present = devVarsFiles.filter((file) => file.content !== null);
  if (present.length === 0) {
    const labels = devVarsFiles.map((file) => file.label).join(", ") || ".dev.vars";
    reasons.push(`No ${labels} found — cannot prove the server uses a local Supabase.`);
  }
  for (const file of present) {
    const urls = supabaseUrlsIn(file.content ?? "");
    if (urls.length !== 1) {
      reasons.push(`${file.label} has ${urls.length} SUPABASE_URL entries — keep exactly one, local entry.`);
    } else if (!isLocalUrl(urls[0])) {
      reasons.push(
        `${file.label} points SUPABASE_URL at "${hostOf(urls[0]) || "(unreadable)"}", not a local Supabase.`,
      );
    }
  }

  return reasons.length === 0 ? { ok: true } : { ok: false, reasons };
}
