# Wartości roli `--success` (zmiana `ui-workouts-list`)

Uzupełnienie tabeli z `context/archive/2026-11-24-ui-workouts-new/tokens.md`. Źródło: odznaka „Liczy się do oceny” w `src/pages/workouts/index.astro:76` sprzed tej zmiany (`border-emerald-400/40 bg-emerald-500/20 text-emerald-200`). Wartości palety przepisane 1:1 z `node_modules/tailwindcss/theme.css` (Tailwind 4.3).

Wartości żyją w `src/styles/global.css` (`:root` i `.dark`) i są publikowane przez `@theme inline` jako `--color-success` i `--color-success-foreground`. Używa ich wariant `success` w `src/components/ui/badge.tsx` (`border-success/40 bg-success/20 text-success-foreground`).

| Token                  | `.dark`                                   | `:root`                                    | Literał źródłowy                                                                     |
| ---------------------- | ----------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------ |
| `--success`            | `oklch(0.696 0.17 162.48)` (emerald-500)  | `oklch(0.596 0.145 163.225)` (emerald-600) | `bg-emerald-500/20`; ramka `emerald-400/40` przechodzi na `success/40` (emerald-500) |
| `--success-foreground` | `oklch(0.905 0.093 164.15)` (emerald-200) | `oklch(0.378 0.077 168.94)` (emerald-900)  | `text-emerald-200`                                                                   |

`:root` (jasny motyw, nieużywany) dostaje ciemniejsze odcienie, żeby tekst odznaki miał kontrast na jasnym tle. Kontrast w żadnym motywie nie był mierzony.
