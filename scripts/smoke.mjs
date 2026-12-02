// Smoke test: proves the built app, the Cloudflare adapter and the Supabase auth flow still work together.
// Zero dependencies on purpose. Run against a live server: BASE_URL=http://localhost:<port> node scripts/smoke.mjs
// SMOKE_MODE=readonly runs only the anonymous steps (no signup, no DB writes, no e-mail) — use it against production.
// SMOKE_MODE=full (default) writes accounts and data, so it refuses (exit 2, before any request) unless BASE_URL is
// local and every .dev.vars the server may read (repo, dist/server) has one local SUPABASE_URL — see
// src/lib/local-target.ts and context/foundation/lessons.md („Local full smoke…”).

import { readFileSync } from "node:fs";
import { checkWriteTarget } from "../src/lib/local-target.ts";

const BASE_URL = process.env.BASE_URL ?? "";
const SMOKE_MODE = process.env.SMOKE_MODE ?? "full";
if (!["full", "readonly"].includes(SMOKE_MODE)) {
  console.error(`Unknown SMOKE_MODE "${SMOKE_MODE}" (expected "full" or "readonly")`);
  process.exit(2);
}
// Bez wartości domyślnej: localhost:4321 to zwykle `npm run dev` człowieka z produkcyjnym Supabase.
if (!BASE_URL) {
  console.error("Refusing to run: BASE_URL is required (e.g. BASE_URL=http://localhost:4399 npm run smoke).");
  process.exit(2);
}

function readOptional(relativePath) {
  try {
    return readFileSync(new URL(relativePath, import.meta.url), "utf8");
  } catch {
    return null;
  }
}

// Bezpiecznik ryzyka #5: przed jakimkolwiek żądaniem. Pełny smoke na produkcji założył śmieciowe konta i zużył limit maili.
if (SMOKE_MODE === "full") {
  const verdict = checkWriteTarget({
    baseUrl: BASE_URL,
    devVarsFiles: [
      { label: ".dev.vars", content: readOptional("../.dev.vars") },
      { label: "dist/server/.dev.vars", content: readOptional("../dist/server/.dev.vars") },
    ],
  });
  if (!verdict.ok) {
    for (const reason of verdict.reasons) console.error(`Refusing to run full smoke: ${reason}`);
    console.error("Full smoke writes accounts and data — run it only against a local preview with local Supabase,");
    console.error("or use SMOKE_MODE=readonly (e.g. against production). See context/foundation/lessons.md.");
    process.exit(2);
  }
}
const runId = Date.now();
const email = `smoke-${runId}@example.com`;
const otherEmail = `smoke-${runId}-b@example.com`;
const password = "Smoke-Test-Passw0rd!";
const jar = new Map();

// Workout markers: random 4-digit elevations (pl-PL renders 4 digits without a thousands separator), from
// disjoint ranges so they never collide: as added, after the owner's edit, and the second runner's attempted edit.
function randomElevation(from) {
  return String(from + Math.floor(Math.random() * 3000));
}
const elevationMarker = randomElevation(1000);
const editedElevationMarker = randomElevation(4000);
const intruderElevationMarker = randomElevation(7000);
const rendered = (elevation) => `${elevation} m D+`;
const renderedMarker = rendered(elevationMarker);
const editedRenderedMarker = rendered(editedElevationMarker);
const intruderRenderedMarker = rendered(intruderElevationMarker);

// Id of the smoke workout, read from the list HTML after it is added (S-04: edit and delete need it).
let workoutId = "";

// "Today" in the app's zone (Europe/Warsaw), same as src/lib/dates.ts. The future date adds 2 days of margin.
function warsawDate(offsetDays = 0) {
  const shifted = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(shifted);
}

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function storeCookies(response) {
  for (const raw of response.headers.getSetCookie()) {
    const [pair, ...attrs] = raw.split(";");
    const [name, ...rest] = pair.split("=");
    const expired = attrs.some((a) => /max-age=0/i.test(a.trim()));
    if (expired) jar.delete(name.trim());
    else jar.set(name.trim(), rest.join("="));
  }
}

async function request(path, { method = "GET", form } = {}) {
  const response = await fetch(BASE_URL + path, {
    method,
    redirect: "manual",
    headers: {
      Cookie: cookieHeader(),
      Origin: BASE_URL,
      ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  storeCookies(response);
  return {
    status: response.status,
    location: response.headers.get("location") ?? "",
    body: await response.text(),
  };
}

function workoutForm(workoutDate, elevationGainM = elevationMarker) {
  return { workoutDate, distanceKm: "5,5", elevationGainM, duration: "" };
}

// The list links each workout to /workouts/<uuid>/edit („Edytuj”); the smoke runner has exactly one workout.
const editHref = (id) => `href="/workouts/${id}/edit"`;
async function readWorkoutId() {
  const response = await request("/workouts");
  workoutId = /href="\/workouts\/([0-9a-f-]{36})\/edit"/.exec(response.body)?.[1] ?? "";
  return response;
}

function signInFresh(signInEmail) {
  jar.clear();
  return request("/api/auth/signin", { method: "POST", form: { email: signInEmail, password } });
}

// Target race markers: unique race names per run; the second save must replace the first (one race per runner).
const firstRaceName = `Smoke race ${runId} first`;
const secondRaceName = `Smoke race ${runId} second`;

function targetRaceForm(name, raceDate) {
  return { name, raceDate, distanceKm: "100", elevationGainM: "4000" };
}

const readonlySteps = [
  ["home renders", () => request("/"), { status: 200, bodyExcludes: "production-ready starter" }],
  // /dashboard (strona ze startera) został usunięty; ten krok pilnuje, żeby nie wrócił.
  ["dashboard is gone", () => request("/dashboard"), { status: 404 }],
  // Strona logowania po polsku (zmiana ui-auth); pilnuje, żeby nie wrócił angielski starter.
  ["signin page renders in Polish", () => request("/auth/signin"), { status: 200, bodyIncludes: "Nie masz konta?" }],
  ["workouts redirects anonymous user", () => request("/workouts"), { status: 302, location: "/auth/signin" }],
  ["target race redirects anonymous user", () => request("/target-race"), { status: 302, location: "/auth/signin" }],
  // S-05 (F1 z ui-auth): tekst z ?error= nie trafia na stronę — link nie podmieni treści komunikatu.
  [
    "signin page ignores injected error text",
    () => request("/auth/signin?error=Twoje%20konto%20zablokowane"),
    { status: 200, bodyExcludes: "Twoje konto zablokowane" },
  ],
  // S-05: przekierowanie na logowanie pamięta, dokąd biegacz chciał wejść.
  [
    "protected subpage keeps return path",
    () => request("/target-race/edit"),
    { status: 302, location: "/auth/signin?next=%2Ftarget-race%2Fedit", exactLocation: true },
  ],
  [
    "account redirects anonymous user",
    () => request("/account"),
    { status: 302, location: "/auth/signin?next=%2Faccount", exactLocation: true },
  ],
];

const writeSteps = [
  [
    "signup creates account",
    () => request("/api/auth/signup", { method: "POST", form: { email, password } }),
    { status: 302, location: "/auth/confirm-email" },
  ],
  // S-05: wejście tras auth walidowane zodem; ?error= niesie kod, nie tekst.
  [
    "signin rejects malformed input",
    () => request("/api/auth/signin", { method: "POST", form: { email: "", password: "x" } }),
    { status: 302, location: "/auth/signin?error=invalid_input", exactLocation: true },
  ],
  [
    "signin rejects wrong password",
    () => request("/api/auth/signin", { method: "POST", form: { email, password: "wrong" } }),
    { status: 302, location: "/auth/signin?error=invalid_credentials", exactLocation: true },
  ],
  [
    "signin accepts correct password",
    () => request("/api/auth/signin", { method: "POST", form: { email, password } }),
    { status: 302, location: "/workouts", exactLocation: true },
  ],
  ["home redirects signed-in user", () => request("/"), { status: 302, location: "/workouts", exactLocation: true }],
  [
    "signed-in user skips signin page",
    () => request("/auth/signin"),
    { status: 302, location: "/workouts", exactLocation: true },
  ],
  [
    "signin returns to requested page",
    () => request("/api/auth/signin", { method: "POST", form: { email, password, next: "/target-race" } }),
    { status: 302, location: "/target-race", exactLocation: true },
  ],
  [
    "signin ignores external next",
    () => request("/api/auth/signin", { method: "POST", form: { email, password, next: "//evil.example" } }),
    { status: 302, location: "/workouts", exactLocation: true },
  ],
  [
    "add workout saves and redirects to list",
    () => request("/api/workouts", { method: "POST", form: workoutForm(warsawDate()) }),
    // Exact match: "/workouts/new?error=..." also starts with "/workouts".
    { status: 302, location: "/workouts", exactLocation: true },
  ],
  ["workouts list shows the new workout", () => request("/workouts"), { status: 200, bodyIncludes: renderedMarker }],
  // Paginacja: zły ?page= → strona 1, ponad zakres → ostatnia; przy jednym treningu bez nawigacji stron.
  [
    "workouts list treats an invalid page as page 1",
    () => request("/workouts?page=abc"),
    { status: 200, bodyIncludes: renderedMarker, bodyExcludes: "Stronicowanie treningów" },
  ],
  [
    "workouts list clamps a page beyond the range",
    () => request("/workouts?page=99"),
    { status: 200, bodyIncludes: renderedMarker, bodyExcludes: "Stronicowanie treningów" },
  ],
  // S-04: edycja i usuwanie po id treningu.
  ["workouts list links to the edit page", readWorkoutId, { status: 200, bodyIncludes: "Edytuj trening z " }],
  [
    "edit page shows the workout",
    () => request(`/workouts/${workoutId}/edit`),
    { status: 200, bodyIncludes: `value="${elevationMarker}"` },
  ],
  ["edit page 404 for a malformed id", () => request("/workouts/not-a-uuid/edit"), { status: 404 }],
  [
    "edit workout saves and redirects",
    () =>
      request(`/api/workouts/${workoutId}`, {
        method: "POST",
        form: workoutForm(warsawDate(), editedElevationMarker),
      }),
    { status: 302, location: "/workouts?notice=updated", exactLocation: true },
  ],
  [
    // Paginacja: edycja ze strony 2 wraca na stronę 2 (lista przytnie numer przy jednym treningu).
    "edit workout returns to the list page it came from",
    () =>
      request(`/api/workouts/${workoutId}?page=2`, {
        method: "POST",
        form: workoutForm(warsawDate(), editedElevationMarker),
      }),
    { status: 302, location: "/workouts?page=2&notice=updated", exactLocation: true },
  ],
  [
    "workouts list shows the edited workout",
    () => request("/workouts"),
    { status: 200, bodyIncludes: editedRenderedMarker, bodyExcludes: renderedMarker },
  ],
  ["workouts list offers delete", () => request("/workouts"), { status: 200, bodyIncludes: "Usuń trening z " }],
  [
    "workouts list shows the updated notice",
    () => request("/workouts?notice=updated"),
    { status: 200, bodyIncludes: "Trening zapisany." },
  ],
  [
    "workouts list ignores injected notice text",
    () => request("/workouts?notice=Dowolny%20tekst"),
    { status: 200, bodyExcludes: "Dowolny tekst" },
  ],
  [
    "edit workout rejects a future date",
    () => request(`/api/workouts/${workoutId}`, { method: "POST", form: workoutForm(warsawDate(2)) }),
    // Expected as a function: the id is only known at run time.
    () => ({ status: 302, location: `/workouts/${workoutId}/edit?error=dateInFuture`, exactLocation: true }),
  ],
  [
    "edit workout rejects a malformed id",
    () => request("/api/workouts/not-a-uuid", { method: "POST", form: workoutForm(warsawDate()) }),
    { status: 302, location: "/workouts?error=notFound", exactLocation: true },
  ],
  [
    "add workout rejects a future date",
    () => request("/api/workouts", { method: "POST", form: workoutForm(warsawDate(2)) }),
    { status: 302, location: "/workouts/new?error=dateInFuture", exactLocation: true },
  ],
  [
    "target race shows empty state before first save",
    () => request("/target-race"),
    { status: 200, bodyIncludes: "Nie masz jeszcze biegu docelowego" },
  ],
  [
    "set target race saves and redirects to it",
    () => request("/api/target-race", { method: "POST", form: targetRaceForm(firstRaceName, warsawDate(30)) }),
    // Exact match: "/target-race/edit?error=..." also starts with "/target-race".
    { status: 302, location: "/target-race", exactLocation: true },
  ],
  ["target race page shows the race", () => request("/target-race"), { status: 200, bodyIncludes: firstRaceName }],
  // Ocena gotowości (S-03): smoke ma jeden trening, więc ocena pokazuje komunikat o zbyt małej ilości danych.
  [
    "target race shows readiness section",
    () => request("/target-race"),
    { status: 200, bodyIncludes: `Gotowość do: ${firstRaceName}` },
  ],
  [
    "readiness asks for more data with one workout",
    () => request("/target-race"),
    { status: 200, bodyIncludes: "Za mało danych" },
  ],
  [
    "change target race saves and redirects to it",
    () => request("/api/target-race", { method: "POST", form: targetRaceForm(secondRaceName, warsawDate(60)) }),
    { status: 302, location: "/target-race", exactLocation: true },
  ],
  [
    "changed target race replaces the previous one",
    () => request("/target-race"),
    { status: 200, bodyIncludes: secondRaceName, bodyExcludes: firstRaceName },
  ],
  [
    "set target race rejects a past date",
    () => request("/api/target-race", { method: "POST", form: targetRaceForm(firstRaceName, warsawDate(-2)) }),
    { status: 302, location: "/target-race/edit?error=raceDateInPast", exactLocation: true },
  ],
  [
    "signout clears session",
    () => request("/api/auth/signout", { method: "POST" }),
    { status: 302, location: "/", exactLocation: true },
  ],
  ["workouts redirects after signout", () => request("/workouts"), { status: 302, location: "/auth/signin" }],
  [
    "second runner signs up",
    () => {
      jar.clear();
      return request("/api/auth/signup", { method: "POST", form: { email: otherEmail, password } });
    },
    { status: 302, location: "/auth/confirm-email" },
  ],
  [
    "second runner signs in",
    () => request("/api/auth/signin", { method: "POST", form: { email: otherEmail, password } }),
    { status: 302, location: "/workouts", exactLocation: true },
  ],
  [
    "second runner does not see first runner's workout",
    () => request("/workouts"),
    { status: 200, bodyExcludes: editedRenderedMarker },
  ],
  [
    "second runner does not see first runner's target race",
    () => request("/target-race"),
    { status: 200, bodyExcludes: secondRaceName },
  ],
  // S-04: RLS — cudzy trening wygląda jak nieistniejący (0 wierszy → notFound), bez zmian w danych.
  ["edit page 404 for other runner's workout", () => request(`/workouts/${workoutId}/edit`), { status: 404 }],
  [
    "second runner cannot edit first runner's workout",
    () =>
      request(`/api/workouts/${workoutId}`, {
        method: "POST",
        form: workoutForm(warsawDate(), intruderElevationMarker),
      }),
    { status: 302, location: "/workouts?error=notFound", exactLocation: true },
  ],
  [
    "second runner cannot delete first runner's workout",
    () => request(`/api/workouts/${workoutId}/delete`, { method: "POST" }),
    { status: 302, location: "/workouts?error=notFound", exactLocation: true },
  ],
  [
    "first runner signs in again",
    () => signInFresh(email),
    { status: 302, location: "/workouts", exactLocation: true },
  ],
  [
    "first runner's workout unchanged",
    () => request("/workouts"),
    () => ({
      status: 200,
      bodyIncludes: editHref(workoutId),
      bodyExcludes: intruderRenderedMarker,
    }),
  ],
  [
    "first runner's workout keeps the edited values",
    () => request("/workouts"),
    { status: 200, bodyIncludes: editedRenderedMarker },
  ],
  [
    "delete workout removes it",
    // Zły ?page= → strona 1: przekierowanie bez parametru page, nigdy z surowym tekstem z adresu.
    () => request(`/api/workouts/${workoutId}/delete?page=abc`, { method: "POST" }),
    { status: 302, location: "/workouts?notice=deleted", exactLocation: true },
  ],
  [
    "workouts list no longer shows the deleted workout",
    () => request("/workouts?notice=deleted"),
    () => ({ status: 200, bodyIncludes: "Trening usunięty.", bodyExcludes: editHref(workoutId) }),
  ],
  // S-06: usunięcie konta pierwszego biegacza (ma bieg docelowy — znika kaskadą razem z kontem).
  ["account page renders", () => request("/account"), { status: 200, bodyIncludes: "Usuń konto na zawsze" }],
  [
    "delete account rejects a wrong email",
    () => request("/api/account/delete", { method: "POST", form: { confirmEmail: otherEmail } }),
    { status: 302, location: "/account?error=emailMismatch", exactLocation: true },
  ],
  [
    "delete account removes it",
    // Inna wielkość liter i spacje: potwierdzenie porównuje adresy po normalizacji.
    () => request("/api/account/delete", { method: "POST", form: { confirmEmail: ` ${email.toUpperCase()} ` } }),
    { status: 302, location: "/?notice=accountDeleted", exactLocation: true },
  ],
  [
    "home shows account deleted notice",
    () => request("/?notice=accountDeleted"),
    { status: 200, bodyIncludes: "Konto i wszystkie dane zostały usunięte." },
  ],
  [
    "home ignores injected notice text",
    () => request("/?notice=Dowolny%20tekst"),
    { status: 200, bodyExcludes: "Dowolny tekst" },
  ],
  ["workouts redirects after account deletion", () => request("/workouts"), { status: 302, location: "/auth/signin" }],
  [
    "deleted account cannot sign in",
    () => signInFresh(email),
    { status: 302, location: "/auth/signin?error=invalid_credentials" },
  ],
];

const steps = SMOKE_MODE === "readonly" ? readonlySteps : [...readonlySteps, ...writeSteps];
console.log(`Smoke mode: ${SMOKE_MODE} (${steps.length} steps) against ${BASE_URL}\n`);

let failed = 0;
for (const [name, run, expectedOrFn] of steps) {
  const actual = await run();
  // Steps that depend on run-time values (e.g. the workout id) give expectations as a function.
  const expected = typeof expectedOrFn === "function" ? expectedOrFn() : expectedOrFn;
  const ok =
    actual.status === expected.status &&
    (expected.location === undefined ||
      (expected.exactLocation
        ? actual.location === expected.location
        : actual.location.startsWith(expected.location))) &&
    (expected.bodyIncludes === undefined || actual.body.includes(expected.bodyIncludes)) &&
    (expected.bodyExcludes === undefined || !actual.body.includes(expected.bodyExcludes));
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  -> ${actual.status} ${actual.location}`);
  if (!ok) {
    failed++;
    const bodyCheck = [
      expected.bodyIncludes && ` body includes "${expected.bodyIncludes}"`,
      expected.bodyExcludes && ` body excludes "${expected.bodyExcludes}"`,
    ]
      .filter(Boolean)
      .join(",");
    console.log(`      expected ${expected.status} ${expected.location ?? ""}${bodyCheck}`);
  }
}

console.log(failed ? `\n${failed} step(s) failed` : "\nAll smoke steps passed");
process.exit(failed ? 1 : 0);
