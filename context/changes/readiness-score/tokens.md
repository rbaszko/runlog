# Tokeny dodane w readiness-score

Nowa rola **`--warning`** (ostrzeżenie, np. „Data biegu minęła”) zamiast palety `amber-*` w `/target-race`. Ten sam układ co `--success` (zmiana ui-workouts-list): w `:root` ciemniejszy kolor i ciemny tekst, w `.dark` jaśniejszy kolor i jasny tekst; tło w widoku jako `bg-warning/20`, obramowanie `border-warning/40`, tekst `text-warning-foreground` (wariant `warning` w `src/components/ui/badge.tsx`).

| Token                  | `:root`                     | `.dark`                     | Źródło (Tailwind v4)  |
| ---------------------- | --------------------------- | --------------------------- | --------------------- |
| `--warning`            | `oklch(0.769 0.188 70.08)`  | `oklch(0.828 0.189 84.429)` | amber-500 / amber-400 |
| `--warning-foreground` | `oklch(0.414 0.112 45.904)` | `oklch(0.962 0.059 95.617)` | amber-900 / amber-100 |

Opublikowane w `@theme inline` jako `--color-warning` i `--color-warning-foreground` przez `var()`.
Poprzednio w widoku: `border-amber-400/40 bg-amber-500/20 text-amber-100` (`src/pages/target-race/index.astro:69`).
