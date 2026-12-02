// Scenariusz oceny gotowości (faza 1 planu testów, ryzyka #1 i #2): dane zapisane przez aplikację → wynik na
// /target-race i oznaczenia na wszystkich stronach /workouts. Zero zależności, jak scripts/smoke.mjs.
// Zapisuje dane (konta, treningi, bieg) — tylko lokalnie lub w CI z lokalnym Supabase, nigdy na produkcji.
// Uruchomienie: BASE_URL=http://localhost:4321 node scripts/readiness-scenario.mjs

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";

// Bezpiecznik: przed jakimkolwiek żądaniem. Pełny smoke na produkcji zużył limit maili i założył śmieciowe konta
// (context/foundation/lessons.md); ten scenariusz zapisuje jeszcze więcej danych.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
let baseHost;
try {
  baseHost = new URL(BASE_URL).hostname;
} catch {
  baseHost = "";
}
if (!LOCAL_HOSTS.has(baseHost)) {
  console.error(
    `Refusing to run: BASE_URL "${BASE_URL}" is not local (allowed hosts: ${[...LOCAL_HOSTS].join(", ")}).`,
  );
  console.error("This scenario writes accounts and workouts; run it only against a local preview with local Supabase.");
  process.exit(2);
}

const runId = Date.now();
const password = "Scenario-Test-Passw0rd!";

// „Dziś” w strefie aplikacji (Europe/Warsaw), jak src/lib/dates.ts. Wszystkie daty liczone względem niego, więc
// oczekiwany wynik nie zależy od dnia uruchomienia.
function warsawDate(offsetDays = 0) {
  const shifted = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(shifted);
}

/** Klient HTTP z własnym cookie jarem — jeden na biegacza. */
function createClient() {
  const jar = new Map();
  function storeCookies(response) {
    for (const raw of response.headers.getSetCookie()) {
      const [pair, ...attrs] = raw.split(";");
      const [name, ...rest] = pair.split("=");
      const expired = attrs.some((a) => /max-age=0/i.test(a.trim()));
      if (expired) jar.delete(name.trim());
      else jar.set(name.trim(), rest.join("="));
    }
  }
  return async function request(path, { method = "GET", form } = {}) {
    const response = await fetch(BASE_URL + path, {
      method,
      redirect: "manual",
      headers: {
        Cookie: [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; "),
        Origin: BASE_URL,
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      body: form ? new URLSearchParams(form).toString() : undefined,
    });
    storeCookies(response);
    return { status: response.status, location: response.headers.get("location") ?? "", body: await response.text() };
  };
}

let failed = 0;
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `\n      ${detail}` : ""}`);
  if (!ok) failed++;
}

async function expectRedirect(name, response, location) {
  check(name, response.status === 302 && response.location === location, `got ${response.status} ${response.location}`);
}

async function signUpAndIn(request, email) {
  await expectRedirect(
    `signup ${email}`,
    await request("/api/auth/signup", { method: "POST", form: { email, password } }),
    "/auth/confirm-email",
  );
  await expectRedirect(
    `signin ${email}`,
    await request("/api/auth/signin", { method: "POST", form: { email, password } }),
    "/workouts",
  );
}

async function addWorkout(request, daysAgo, distanceKm, elevationGainM) {
  const form = {
    workoutDate: warsawDate(-daysAgo),
    distanceKm: String(distanceKm).replace(".", ","),
    elevationGainM: String(elevationGainM),
    duration: "",
  };
  const response = await request("/api/workouts", { method: "POST", form });
  if (response.status !== 302 || response.location !== "/workouts") {
    check(`add workout (${daysAgo} days ago, ${distanceKm} km)`, false, `got ${response.status} ${response.location}`);
  }
}

// --- Dane: przykład referencyjny z PRD (context/foundation/prd.md → Business Logic → Przykład referencyjny) ---
// Bieg 100 km / 4000 m za 49 dni (7 tygodni → oczekiwany poziom 75%). Treningi w 7-dniowych blokach wstecz od dziś
// (blok k, dzień j → dziś − 7k − j), przewyższenie 20 m/km: najdłuższy 30 km, średnia 4 najmocniejszych tygodni 45 km,
// 8 z 12 tygodni z ≥ 3 treningami. Wyrocznia PRD: 85 pkt, „Gotowy”.
const REFERENCE_BLOCKS = [
  [30, 10, 5],
  [15, 15, 15],
  [15, 15, 15],
  [15, 15, 15],
  [10, 10, 10],
  [10, 10, 10],
  [10, 10, 10],
  [10, 10, 10],
  [10],
  [10],
  [10],
  [10],
];
const ELEVATION_PER_KM = 20;
const EXPECTED_SCORE = 85;
const EXPECTED_CATEGORY = "Gotowy";

// Poza oknem (dziś − 84, pierwszy dzień poza 84-dniowym oknem): 3 treningi z tą samą datą — remisy w sortowaniu listy.
// Wyróżnik w HTML: „5000 m D+” (w oknie przewyższenia ≤ 600 m).
const OUTSIDE_WINDOW_DAYS_AGO = 84;
const OUTSIDE_WINDOW_COUNT = 3;
const OUTSIDE_MARKER = "5000 m D+";

const WINDOW_COUNT = REFERENCE_BLOCKS.flat().length; // 28
const TOTAL_A = WINDOW_COUNT + OUTSIDE_WINDOW_COUNT; // 31
const PAGE_SIZE = 4; // src/lib/pagination.ts WORKOUTS_PAGE_SIZE
const PAGES_A = Math.ceil(TOTAL_A / PAGE_SIZE); // 8

const raceName = `Scenario race ${runId}`;
const runnerA = createClient();
const runnerB = createClient();

console.log(`Readiness scenario against ${BASE_URL}\n`);

// Biegacz A: przykład referencyjny + treningi spoza okna + bieg docelowy.
await signUpAndIn(runnerA, `scenario-${runId}-a@example.com`);
for (const [block, distances] of REFERENCE_BLOCKS.entries()) {
  for (const [day, km] of distances.entries()) {
    await addWorkout(runnerA, block * 7 + day, km, km * ELEVATION_PER_KM);
  }
}
for (let i = 0; i < OUTSIDE_WINDOW_COUNT; i++) {
  await addWorkout(runnerA, OUTSIDE_WINDOW_DAYS_AGO, 80, 5000);
}
await expectRedirect(
  "set target race",
  await runnerA("/api/target-race", {
    method: "POST",
    form: { name: raceName, raceDate: warsawDate(49), distanceKm: "100", elevationGainM: "4000" },
  }),
  "/target-race",
);

// Biegacz B: mocne treningi w oknie, które zmieniłyby wynik A, gdyby przeciekły.
await signUpAndIn(runnerB, `scenario-${runId}-b@example.com`);
for (const daysAgo of [0, 7, 14, 21]) {
  await addWorkout(runnerB, daysAgo, 90, 3000);
}

// --- #1: dane w bazie → wynik na stronie ---
const racePage = await runnerA("/target-race");
const scoreMatch = /<p[^>]*>\s*(\d+)\s*<span[^>]*>\s*\/100\s*<\/span>/.exec(racePage.body);
const shownScore = scoreMatch ? Number(scoreMatch[1]) : null;
check(
  `readiness shows ${EXPECTED_SCORE}/100 for the PRD reference example`,
  racePage.status === 200 && shownScore === EXPECTED_SCORE,
  `status ${racePage.status}, score ${shownScore ?? "not found"}`,
);
check(
  `readiness category is „${EXPECTED_CATEGORY}”`,
  racePage.body.includes(`Gotowość do: ${raceName}`) && racePage.body.includes(`>${EXPECTED_CATEGORY}<`),
);

// --- #2: wszystkie strony listy razem = wszystkie treningi; oznaczenia zgodne z oknem ---
// Na stronach 2+ link edycji niesie numer strony (`/edit?page=N`, powrót na tę samą stronę).
const EDIT_ID = /href="\/workouts\/([0-9a-f-]{36})\/edit(?:\?page=\d+)?"/;

/** Pozycje listy z jednej strony: id, czy oznaczona jako liczona, czy to trening spoza okna. */
function listItems(body) {
  return body
    .split("<li")
    .map((chunk) => ({ chunk, id: EDIT_ID.exec(chunk)?.[1] }))
    .filter((item) => item.id)
    .map(({ chunk, id }) => ({
      id,
      counted: chunk.includes("Liczy się do oceny") && !chunk.includes("Nie liczy się do oceny"),
      outside: chunk.includes(OUTSIDE_MARKER),
    }));
}

async function collectAllPages(request, pages) {
  const items = [];
  for (let page = 1; page <= pages; page++) {
    const response = await request(page === 1 ? "/workouts" : `/workouts?page=${page}`);
    if (response.status !== 200) check(`workouts page ${page} loads`, false, `got ${response.status}`);
    items.push(...listItems(response.body));
  }
  return items;
}

const itemsA = await collectAllPages(runnerA, PAGES_A);
const idsA = new Set(itemsA.map((item) => item.id));
check(`all ${PAGES_A} list pages together show ${TOTAL_A} workouts`, itemsA.length === TOTAL_A, `got ${itemsA.length}`);
check("no workout appears on two pages", idsA.size === itemsA.length, `${itemsA.length - idsA.size} duplicate(s)`);

const countedA = itemsA.filter((item) => item.counted);
check(
  `exactly ${WINDOW_COUNT} workouts marked „Liczy się do oceny”`,
  countedA.length === WINDOW_COUNT,
  `got ${countedA.length}`,
);
check(
  `the ${OUTSIDE_WINDOW_COUNT} workouts from 84 days ago are not counted, every other workout is`,
  itemsA.every((item) => item.counted === !item.outside) &&
    itemsA.filter((item) => item.outside).length === OUTSIDE_WINDOW_COUNT,
);

// Izolacja: B nie widzi treningów A (i odwrotnie — A ma dokładnie swoje 31).
const itemsB = await collectAllPages(runnerB, 1);
check(
  "second runner sees only own workouts",
  itemsB.length === 4 && itemsB.every((item) => !idsA.has(item.id)),
  `B sees ${itemsB.length}, shared with A: ${itemsB.filter((item) => idsA.has(item.id)).length}`,
);

console.log(failed ? `\n${failed} check(s) failed` : "\nAll scenario checks passed");
process.exit(failed ? 1 : 0);
