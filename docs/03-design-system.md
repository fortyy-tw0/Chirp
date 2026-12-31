# 3. Design system

## What Tarsi does visually

Hex values were sampled from public screenshots, so treat them as approximate.

| Element | Observation |
|---|---|
| Color | Near-white background (~`#F8FAF9`), soft green primary (~`#508A59`), dark ink (~`#111827`), grey secondary text, red expenses (~`#F3424A`), pale green operator keys |
| Type | A rounded sans-serif, heavy amounts, small spaced capitals for labels |
| Font order | Very large amount, then bold titles, then grey details, then small capital labels |
| Spacing | Generous: about 16 points at the edges and 12 to 16 between cards, judged by eye |
| Border radius | Large, about 20 to 28 points on cards, full pills on navigation and chips, judged by eye |
| Card surface | White, no border, little or no shadow |
| Cards | Solid colored account cards in two columns |
| Icons | Rounded tiles with category color |
| Navigation | Floating pill with a separate round add button |
| Forms and modals | Bottom sheets, chips instead of dropdowns, sticky save |
| Charts | Donut with a list of amounts, short daily bars |
| Motion | Fade and blur between screens |

## What Chirp keeps and what it changes

Kept as patterns: rounded friendly type, borderless cards, colored account cards, floating navigation, a scene with the mascot and a speech bubble at the top, calculator keypad, chips, one mascot with one message.

Changed: yellow instead of green, the project's own mascot in original scenes, sentence-case labels instead of small capitals, and warnings that use an icon and words as well as color.

## Keeping it minimal

1. One card style: white on a warm background, with no outlines and no divider lines. Space separates things.
2. Yellow marks only what is chosen, the main button and the mascot's world.
3. One number leads each screen. Anything already obvious from the title or the control is left out.
4. Buttons and chips are pills. A page has one filled button.

## Tokens

All tokens live in [`src/ui/theme.ts`](../src/ui/theme.ts).

| Color role | Light | Dark |
|---|---|---|
| Background / surface / sunken | `#FAF8F2` / `#FFFFFF` / `#F1EDE2` | `#121212` / `#1E1E1E` / `#2B2B2B` |
| Text: main / second / third | `#221F15` / `#57523F` / `#6E6852` | `#F5F5F5` / `#BFBFBF` / `#A1A1A1` |
| Accent: buttons and selections, with dark text | `#FFCB3D` | `#FFCB3D` |
| Primary: the accent as readable text / soft fill | `#7A5200` / `#FFF0C2` | `#FFCE4A` / `#3A2B12` |
| Mark: lines, bars, decorative icons | `#EBA900` | `#FFCB3D` |
| Positive / negative / warning | `#1A7341` / `#BC2F35` / `#A34700` | `#6FD396` / `#FF9A9A` / `#FFA868` |
| Panel | `#FFE08A` | `#1B1B1B` |

The dark theme is a soft neutral black and grey with no tint. The rice fields behind the mascot turn charcoal at night to match.

Fonts: iPhone, iPad and Mac show San Francisco, the font built into the system: SF Pro Text for body text, and SF Pro Display for large headings (hero, display, title) and balances (`big` in `fonts.ts`). Apple licenses it for its own platforms only, so it is not bundled. Android and other browsers get Inter, which ships with the app. To change it, edit [`fonts.ts`](../src/ui/fonts.ts); San Francisco stays in [`fonts.ios.ts`](../src/ui/fonts.ios.ts).

| Type | Size / line | Weight | Used for |
|---|---|---|---|
| hero | 32 / 38 | 800 | The one number that matters |
| display | 25 / 31 | 800 | Tab titles, net worth |
| title | 16 / 22 | 800 | Page and section titles; amounts of this rank are 18 / 24 |
| heading | 14 / 19 | 700 | Sections, names and amounts |
| body | 13 / 18 | 500 | Text |
| label | 12 / 16 | 600 | Controls |
| small | 11 / 15 | 500 | Details |
| caps | 10.5 / 14 | 600 | Spaced capitals above a figure or chart |
| tiny | 10 / 13 | 500 | Tab labels, axis labels |

Text fields stay at 16 on touch screens, or the iPhone zooms in while typing.

Spacing: 4, 8, 12, 16, 20, 28. Radius: 10, 16, 22, 28, pill. Smallest touch target: 44 points, with a few inline actions slightly smaller.

## Components

Defined in [`src/ui/kit.tsx`](../src/ui/kit.tsx) and [`src/ui/shared.tsx`](../src/ui/shared.tsx). All controls dim when pressed or disabled, show a focus ring in the browser, and have a spoken label.

### Buttons

| Variant | Fill / text | Use |
|---|---|---|
| Primary | accent / onAccent | The main action, once on a screen |
| Soft | primarySoft / primary | A second choice |
| Ghost | none / primary | Cancel or skip |
| Danger | negativeSoft / negative | Delete, archive, erase |
| Icon, plain | none / primary | Page headers |
| Icon, soft | surface circle / primary | Tab headers |
| Add | accent pill, last item in the tab bar | Opens entry; hold for quick entry |

Text buttons are 50 points high with radius 14. States: normal, pressed, busy (spinner, cannot be tapped twice), disabled.

### Inputs

| Variant | Component | Behavior |
|---|---|---|
| Text | `Field` | Label above; hint or error below |
| Multi-line | `Field multiline` | Grows for quick entry |
| Amount | `AmountField` | Currency in the label, number keyboard, only digits and separators |
| Calculator | Keypad in [`entry.tsx`](../src/app/entry.tsx) | Sums with a live result; hold delete to clear |
| Choice list | `Select` | Opens a sheet with icons and a check mark |
| Date | `DateField` | Calendar in a sheet, with a first and last allowed day; can be optional |
| One of many | `Chip` | Plain pill; yellow when chosen |
| One of two to four | `Segmented` | Sunken track with a raised choice |
| On or off | `Toggle` | Switch with an explanation |

| Input state | Look |
|---|---|
| Normal | surface fill, or sunken when on a card, no border, radius 16, 50 points high |
| Focused | primary border |
| Error | negative border, with the message below read aloud |
| Disabled | Faded |

### Cards

| Variant | Fill | Use |
|---|---|---|
| Standard | surface, radius 22, padding 16 | Grouped content |
| List | surface, no padding | Rows separated by space |
| Answer | surface, radius 28 | The one number at the top of a page |
| Account | the bank or e-wallet's own color, or any color, softly shaded, white or dark text to suit, radius 22 | Name, type and currency, balance, options button; credit cards add a usage bar. Grid or list |
| Budget | standard card with `BudgetLine` | Spent, limit, bar, and a sentence |
| Notice | warnSoft, negativeSoft or primarySoft | Unread line, shortfall, sample data |

### Account grid

All accounts sit in one grid with no groups, in the person's own order. [`AccountGrid`](../src/ui/AccountGrid.tsx) shows two columns on phones, three on tablets, four on a wide window, or one as a list. Press and hold a card, then drag it. The options button has Move earlier and Move later for anyone who cannot drag.

### Glass

[`Glass`](../src/ui/Glass.tsx) sits behind the tab bar only. iOS 26 uses Apple's Liquid Glass through `expo-glass-effect`. Android, the web and older iOS draw a similar look with a tint, a sheen and a thin rim. On the web the tint is about half clear with a light blur, so the cards' colors show through; Android and older iOS cannot blur what is behind, so their tint is more solid. The native version has not been checked on a device.

An account named after a bank or e-wallet in the Philippines takes that brand's main color and logo. The person can choose another from a searchable list, or none. Any account, category or goal can take any color from a wheel; a bank's card can go back to its own. The catalog is `src/core/brands.ts`. Colors are deepened slightly where white text would be hard to read, and brands with no logo on file show their initials. Logos run edge to edge with no frame; a white tile is only there where white is part of the logo itself. Names and logos belong to their owners and only identify the account.

Account cards are about 1.36 times as wide as they are tall, with radius 22 and 8 px between them. Each has a soft diagonal shade of its one color, light at the top left and deep at the bottom right, with no rim or shadow. The shade stops where the text would become hard to read. The colors are matched to the yellow accent and the mascot's green. Cash is green by default. Text is white where that can be read, else near black. A picked color is lightened or darkened a little where it draws a small icon or bar that would not show.

### Home

Top to bottom: logging streak and actions, the mascot scene, last 7 days beside spent so far, upcoming income, payments due, monthly forecast, and the three fullest budgets. Goals, debts and reports are in Plan; past entries are in Activity.

### Plan

One card each for budgets, goals, debt, money owed to you and planned payments, with a two-tone picture (`PlanIcon`) and a line on how things stand, or what the page is for when it is empty. Smaller tiles, two to a row, lead to the forecast, categories, reports and settings. The layout is the same on every width.

### Activity

Entries by day. Each day has a heading (`DayHead`) with its date and what went out and came in, and folds away with a tap. A card names the category first and the note under it; its dot is red for money out, green for money in and yellow for a transfer. Calendar marks the days with entries and opens one, Select items deletes several at once, and Recently deleted brings entries back for 30 days. On a wide screen search, these actions and the filters stand to the right of the list; on a phone the filters open in a sheet. The money in and expenses there cover everything the filters find.

### Wide screens

From 1024 pixels the bottom bar gives way to [`Sidebar`](../src/ui/Sidebar.tsx), which stays on every page after setup: the four main pages, four ways to add an entry, then Hide amounts and Settings. A deeper page keeps its parent marked, so Budgets marks Plan. Each item shows its shortcut key. Keys do nothing in a text field, on a form or behind an open sheet, so a stray key never throws away an entry.

Accounts has the same parts in the same order on every device: the heading in the mascot's scene, net worth with its change over the last seven days and a button to hide amounts, the insight beside the daily balance, the cards, and the last three incomes. On a wide screen the insight and daily balance stand to the right of the scene.

Home becomes a dashboard: the mascot beside eight shortcuts; last 7 days, spending by category and spent so far in one row; then two columns, with income, payments and budgets on the left and money owed to you, the forecast and recent entries on the right. Wide pages and the sidebar both start 40 px from the top. Accounts puts its heading inside the mascot's scene, beside an insight about the balances and net worth at the end of each of the last seven days, measured from zero. Days before the first entry show no figure. Forms and detail pages keep their 640 pixel column.

### Account page

Round buttons to go back, delete, archive and edit; one large card in the account's color that swipes to the next account; a panel with net balance, spendable, maintaining balance, Statistics and QR code; then entries by day, each day collapsible with its total. Everywhere entries are listed, each has its own card (`EntryCard`) under its time, with a dot on a line at the left, the account in a small tag, and a menu to edit or delete it. A yellow button adds an entry to this account.

### Mascot

[`MascotBanner`](../src/ui/MascotBanner.tsx) places the mascot in front of its background on Home and Accounts. Tapping it opens the [Mascot page](../src/app/mascot.tsx).

It wears nothing by default, so every item sits straight on its head and eyes. People can dress it in one item for each. Neck items are drawn but switched off in `SLOTS`. [`accessories.tsx`](../src/ui/accessories.tsx) draws the items and holds where they sit on each pose, so an outfit follows the mascot everywhere it appears. [`Scene`](../src/ui/Scene.tsx) draws the six backgrounds, each with a day and an evening version. The app icon never changes.

The scene has no card or border: it fades into the page on every edge. The bottom fade lies in front of the mascot, so its body melts into the ground instead of being cut. On Accounts the mascot is a little smaller and its ground fade is taller; the values are together in `HERO`. The bubble keeps a gap from the mascot.

Outlines are warm espresso (`#4A2F1D`), never black, with a faint gold rim on the side the sun is on.

[`Bird`](../src/ui/Bird.tsx) draws the supplied artwork from [`assets/mascot`](../assets/mascot). It never carries information alone: the message is always text.

On Home the words come from [`insights.ts`](../src/core/insights.ts), which lists everything worth saying from the person's own records, most urgent first. Each visit to Home, and each return to the app, says the next one. After the last it starts again with other wordings. The place is saved, so a restart does not repeat a line. With amounts hidden, lines use percentages or leave the figure out. The insight card on Accounts works the same way, and each line has the same build: what is so, a turn to what it means with the key words in bold, then a calm next thought. No exclamation marks. It never praises what is not going well.

| Pose | Used for |
|---|---|
| `logo` (official) | App icon, splash, welcome and lock screens |
| `hello` | A new person on Home with no account yet |
| `wave` | Before the first entry |
| `think` | Close to a limit, something due, or spending more than before |
| `tired` | Over budget, spending more than was earned, owing more than is owned, or a problem opening the app |
| `look` | A pattern in the spending, and empty reports, forecasts and searches |
| `smile` | What can still be spent, bills to come, and Accounts |
| `content` | Everything on track, and no debts |
| `cheer` | Spending less than before |
| `run` | A payday or goal getting closer, and empty goals |
| `write` | Empty lists that are waiting for something to be added |

### Navigation

| Component | Definition |
|---|---|
| Tab bar | Floating pill, 4 tabs and Add, icon and label. The active tab is filled and tinted |
| Add button | Last item in the tab bar, in yellow, always at the right thumb |
| Tab header | Large title, subtitle, soft icon buttons |
| Page header | Back arrow, title, actions |
| Form header | Close icon, title, actions |
| Row link | Icon, title, subtitle, arrow |
| Month stepper | Previous, name, next; next stops at the current month |

### Dialogs and feedback

| Component | Definition |
|---|---|
| Sheet | Slides up, radius 28 at the top, closes by button, backdrop or back |
| Confirm | Sheet that names the result, with a danger button and Cancel |
| Message | Short text above the tab bar, with Undo where the action can be reversed |
| Empty | Icon, one sentence, one action |
| Loading | Placeholder blocks |
| Error | Plain message and Try again |

## Chart components

Defined in [`src/ui/charts.tsx`](../src/ui/charts.tsx).

| Component | Shows | Inputs | Interaction | Where |
|---|---|---|---|---|
| `Donut` | Share of spending by category, total in the middle | slices, total, currency, size | Tap opens the report from Home; the list beside it holds every value | Home, Reports |
| `BarChart` | Spending by day or month | bars, currency, label spacing | Tap a bar for its date and amount | Reports |
| `FlowBars` | Income beside spending, 6 months | months, currency | Tap a month for both amounts | Reports |
| `LineChart` | A balance over time | points, currency, label | Drag to read any day | Account, Reports |
| `FlowChart` | What planned items add up to by day, against a dotted zero | points, currency | Drag, tap or hover to read a day | Forecast |
| `TypePick` | The kind of account, one card for each in a sheet | value | Tap a card | Add and edit account |
| `Progress` | Amount used of a limit | percent, color, label | None; the sentence below explains it | Budgets, Goals, Debts |

Rules:

- Category colors belong to the category, so filtering never repaints them.
- Up to seven categories, then "Everything else".
- One axis for each chart. Bars start at zero. The line does not, so it has no fill and prints its low and high.
- Every chart sits next to its numbers in text and has a spoken summary.
- Both color sets pass the automated color-vision checks. Four light-theme colors are below 3:1 against white, so they always appear with a label.

## Motion

Everything that moves is in [`motion.tsx`](../src/ui/motion.tsx), so timing stays consistent.

| Where | What it does |
|---|---|
| Mascot | Hops up, then breathes and sways. Each pose has its own rhythm, and it hops again when the pose changes |
| Speech bubble | Grows out of its pointer, and again when the words change |
| Background | Clouds drift |
| Pages | Parts rise into place one after another. Browser pages fade up, phones use their own transition |
| Buttons and cards | Shrink a little under the finger and spring back |
| Tabs and switches | The yellow marker slides to the choice, and the tab icon bounces |
| Amounts | The main figure on Home and Accounts counts up |
| Charts and progress | Bars rise, lines draw, the ring turns in, progress fills |
| Account cards | Pop in one by one, and slide in from the side they came from |
| Sheets | Slide up while the shade fades in |

Rules: an entrance lasts under a second, nothing waits for an animation before it can be tapped, constant movement stops on pages that are not showing, and **Reduce Motion** on the device turns all of it off.
