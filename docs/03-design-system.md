# 3. Design system

## What Tarsi does visually

Hex values were sampled from public screenshots, so treat them as approximate.

| Element | Observation |
|---|---|
| Color | Near-white background (~`#F8FAF9`), soft green primary (~`#508A59`), dark ink (~`#111827`), grey secondary text, red expenses (~`#F3424A`), pale green operator keys |
| Type | A rounded sans-serif, heavy amounts, small spaced capitals for labels |
| Shape | White cards without borders, large corner radius, pill navigation |
| Cards | Solid colored account cards in two columns |
| Icons | Rounded tiles with category color |
| Navigation | Floating pill with a separate round add button |
| Forms and modals | Bottom sheets, chips instead of dropdowns, sticky save |
| Charts | Donut with a list of amounts, short daily bars |
| Motion | Fade and blur between screens |

## What Chirp keeps and what it changes

Kept as patterns: rounded friendly type, borderless cards, colored account cards, floating navigation with a separate add button, calculator keypad, chips, one mascot with one message.

Changed: teal and marigold instead of green, an original bird, a dark "answer" panel at the top of each key screen, sentence-case labels instead of small capitals, account cards without brand logos, and warnings that use an icon and words as well as color.

## Tokens

All tokens live in [`src/ui/theme.ts`](../src/ui/theme.ts).

| Color role | Light | Dark |
|---|---|---|
| Background / surface / sunken | `#F5F8F8` / `#FFFFFF` / `#EAF0F0` | `#0C1416` / `#152023` / `#1F2D31` |
| Text: main / second / third | `#12262B` / `#465A60` / `#5F7278` | `#ECF3F3` / `#B0C0C3` / `#94A6AA` |
| Primary / soft | `#17666F` / `#DCEEEE` | `#62C6CB` / `#17383C` |
| Accent (add button, bird) | `#F5B83D` | `#F5B83D` |
| Positive / negative / warning | `#1A7341` / `#BC2F35` / `#8A5700` | `#6FD396` / `#FF9A9A` / `#F2C464` |
| Panel | `#17666F` | `#12474E` |

| Type (Nunito) | Size / line | Weight | Used for |
|---|---|---|---|
| hero | 40 / 48 | 800 | The one number that matters |
| display | 28 / 34 | 800 | Tab titles |
| title | 20 / 26 | 800 | Page titles |
| heading | 17 / 23 | 700 | Sections and amounts |
| body | 15 / 21 | 600 | Text |
| label, small | 13 / 18 | 700, 600 | Controls, details |
| tiny | 11 / 15 | 700 | Tab labels, axis labels |

Spacing: 4, 8, 12, 16, 20, 28. Radius: 10, 14, 20, 28, pill. Smallest touch target: 44 points, with a few inline actions slightly smaller.

## Components

[`src/ui/kit.tsx`](../src/ui/kit.tsx):

| Component | Variants and behavior |
|---|---|
| Button | primary, soft, ghost, danger; busy and disabled |
| IconButton | plain, soft; always has a spoken label |
| Card, Section, Row | padded or flush; row with icon, subtitle, value, arrow |
| Chip, Segmented | one choice from many, one choice from two to four |
| Field, AmountField | label, hint, error under the field |
| Select, DateField | open a sheet; calendar with limits |
| Toggle | label and one-line explanation |
| Sheet, Confirm | slides up; a confirm names the result |
| Progress | color, percent and spoken label |
| Empty, Loading, ErrorState, Async | one wrapper gives every screen all three states |
| Money | formats by currency, hides on request, spoken in full |

[`src/ui/shared.tsx`](../src/ui/shared.tsx) holds TxRow, AccountCard and BudgetLine. Navigation is in [`src/app/(tabs)/_layout.tsx`](../src/app/%28tabs%29/_layout.tsx).

## Charts

[`src/ui/charts.tsx`](../src/ui/charts.tsx): Donut, BarChart, FlowBars, LineChart.

- Category colors belong to the category, so filtering never repaints them.
- Up to seven categories, then "Everything else".
- One axis for each chart. Bars start at zero. The line chart does not, so it has no fill and prints its low and high.
- Tapping a bar or point shows its exact value. Every chart sits next to the numbers in text.
- Both color sets pass the automated color-vision checks. Four light-theme colors are below 3:1 against white, so they always appear with a label.

## Motion

Sheets slide, onboarding steps and messages fade, bars and progress ease in. Nothing moves for decoration.
