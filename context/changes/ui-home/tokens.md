# Kolory logo (zmiana `ui-home`)

`src/components/Logo.astro` bierze kolory z tokenów (klasy `fill-primary`, `stroke-link`, `fill-foreground`). `public/favicon.svg` ma tę samą geometrię, ale przeglądarka nie stosuje do faviconu CSS strony, więc kolory są stałymi wartościami hex przeliczonymi z tokenów `.dark` (`src/styles/global.css`, wartości: `context/archive/2026-11-24-ui-workouts-new/tokens.md`).

| Element faviconu          | Hex       | Token `.dark` (`oklch`)                     |
| ------------------------- | --------- | ------------------------------------------- |
| tło (zaokrąglony kwadrat) | `#0a0e1a` | `--background` `oklch(0.166 0.026 269.371)` |
| szczyty                   | `#9810fa` | `--primary` `oklch(0.558 0.288 302.321)`    |
| trasa                     | `#dab2ff` | `--link` `oklch(0.827 0.119 306.383)`       |
| punkt mety                | `#fafafa` | `--foreground` `oklch(0.985 0 0)`           |

Przy zmianie tych tokenów trzeba ręcznie zaktualizować `public/favicon.svg`.
