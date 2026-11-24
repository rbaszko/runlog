# Wartości tokenów motywu RunLog (`.dark`)

Źródło: obecny wygląd aplikacji sprzed zmiany `ui-workouts-new`. Każda wartość pochodzi z literału, który widoki miały wpisany na sztywno. Klasy palety Tailwind zostały przepisane 1:1 z `node_modules/tailwindcss/theme.css` (Tailwind 4.3). Hexy `bg-cosmic` przeliczono na OKLab/OKLCH (sRGB → linear → LMS → OKLab).

Wartości żyją w `src/styles/global.css` w bloku `.dark` i są publikowane przez `@theme inline` jako `--color-*`. Aplikacja działa w `.dark` (`<html class="dark">` w `src/layouts/Layout.astro`).

| Token                        | Wartość `oklch`                    | Literał źródłowy                                         |
| ---------------------------- | ---------------------------------- | -------------------------------------------------------- |
| `--background`               | `oklch(0.166 0.026 269.371)`       | `#0a0e1a` (brzeg gradientu `bg-cosmic`)                  |
| `--background-raised` (nowy) | `oklch(0.201 0.041 269.806)`       | `#0f1529` (środek gradientu `bg-cosmic`)                 |
| `--foreground`               | `oklch(0.985 0 0)`                 | bez zmian (wartość startera, wizualnie `white`)          |
| `--card`                     | `oklch(1 0 0 / 10%)`               | `bg-white/10` (karta formularza)                         |
| `--card-foreground`          | `oklch(1 0 0)`                     | `text-white`                                             |
| `--primary`                  | `oklch(0.558 0.288 302.321)`       | `bg-purple-600` (przycisk wysyłania)                     |
| `--primary-foreground`       | `oklch(1 0 0)`                     | `text-white` na przycisku                                |
| `--ring`                     | `oklch(0.714 0.203 305.504)`       | `focus:ring-purple-400` (pola formularza)                |
| `--muted-foreground`         | `oklch(0.932 0.032 255.585 / 75%)` | `text-blue-100/70` i `/80` (etykiety, e-mail w Topbarze) |
| `--link` (nowy)              | `oklch(0.827 0.119 306.383)`       | `text-purple-300` (linki Topbara, „Anuluj”)              |

Bez zmian w `.dark` (wartości startera już odpowiadały wyglądowi): `--border` = `oklch(1 0 0 / 10%)` (`border-white/10`), `--input` = `oklch(1 0 0 / 15%)`, `--destructive` = `oklch(0.704 0.191 22.216)` (red-400).

W `:root` (jasny motyw, nieużywany) dodano `--background-raised` = `--muted` (`oklch(0.97 0 0)`) i `--link` = `--primary` (`oklch(0.205 0 0)`), żeby oba motywy miały ten sam zestaw nazw.

Nagłówek „Dodaj trening” miał gradient tekstu `from-blue-200 to-purple-200`. Zgodnie z decyzją w planie nie dostaje tokenów i przechodzi na `text-foreground`.

## Role jeszcze niedopasowane (review F9)

W `.dark` role `--popover`, `--popover-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--accent`, `--accent-foreground` oraz `--sidebar-*` mają nadal szare wartości startera shadcn. Ta zmiana ich nie używa. Pierwsza zmiana, która doda komponent korzystający z tych ról (np. `dropdown-menu`, `popover`, wariant `secondary` przycisku, `sidebar`), powinna dopasować je do motywu, czyli granatu z `--background`/`--background-raised` i fioletu z `--primary`, i dopisać wartości do tej tabeli.
