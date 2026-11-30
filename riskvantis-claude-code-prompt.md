# Prompt: RiskVantis UI refresh (Horizon theme, buttons, filters, Risk Board and Rows views, control bow-tie)

Paste everything below the line into Claude Code, run from the root of the RiskVantis repository.

---

You are updating the RiskVantis web app's UI. The goals are: a new visual theme called "Horizon", rebuilt button and filter components, and two views for the Risk module, a Board view and a Rows view. Every value you need is below. Do not invent other colours, sizes or behaviours. If the codebase already has a convention that conflicts with this spec, tell me before overriding it.

## 0. Before you change anything

1. Explore the repo and report back, briefly:
   - framework, styling approach (CSS modules, Tailwind, styled-components, SCSS, a component library, etc.) and where theme tokens live today
   - existing Button, Input, Select, Dropdown/Popover, Chip/Tag, Table and Tabs components, and where they are used
   - the Risk module: routes, list/detail pages, data models, API clients or queries, status/lifecycle field, and which of these fields exist: likelihood, impact, inherent/residual/target score, owner, category, business unit, review/due dates, stage SLA, appetite/tolerance, quantified loss (events per year, expected annual loss, P90), linked controls, findings, tasks, third parties, assets, KRIs, incidents, policies/exceptions, regulatory obligations, external intel signals
   - lint, typecheck, unit test and e2e commands
2. Propose a short plan: files to add or change, how tokens will be wired in, and a field mapping table (spec field → actual field or "missing").
3. Wait for my approval before editing. Work on a new branch. Add no new dependencies without asking.

## 1. Rules

- Reuse and restyle the existing components. Don't build a parallel component set.
- Keep all business logic, permissions and API contracts unchanged.
- Never put sample or fake data in production code. Fixtures are fine only in tests and stories.
- If a field the spec needs doesn't exist, show the empty state described below and add it to a "missing data" list in your final report. Don't add backend fields unless I ask.
- Everything must be keyboard-operable, with visible focus. Text contrast must be at least 4.5:1, including small grey text. Use real `<button>`, `<a>`, `<input>` and `<label>` elements. Icon-only buttons get an `aria-label`.
- Layouts must work from 360px to 1600px wide. Wide tables and the board scroll horizontally inside their container, never the whole page.

## 2. Theme tokens (Horizon)

Expose these as CSS custom properties, or map them into the existing token system (Tailwind theme, SCSS variables, etc.) under these names:

```css
:root {
  /* Text */
  --rv-ink: #14213D;            /* headings, primary text, primary buttons */
  --rv-text-2: #2D3748;         /* secondary body text */
  --rv-muted: #4A5568;          /* labels, meta, table headers */
  --rv-placeholder: #5F6B7A;
  /* Surfaces & borders */
  --rv-surface: #FFFFFF;
  --rv-surface-muted: #F2F4F7;  /* bar tracks, quiet buttons */
  --rv-surface-selected: #F7FAFA; /* expanded row background */
  --rv-border: #D9DEE5;         /* panels, cards, header rule */
  --rv-border-soft: #E6E9EE;    /* row dividers */
  --rv-border-strong: #B8C1CC;  /* inputs, secondary buttons */
  /* Accent */
  --rv-accent: #0B5A63;         /* active nav, links, eyebrow labels */
  --rv-accent-hover: #073E44;
  --rv-accent-tint: #E3F0F1;    /* active filter, intel badge */
  --rv-appetite-zone: #D6E9EA;  /* acceptable range in appetite/tolerance bars */
  /* Status (text colours, all pass 4.5:1 on white) */
  --rv-success: #1D6B3A;
  --rv-warning: #8A4B00;
  --rv-danger: #A3241A;
  --rv-danger-border: #C98A84;  /* outline for late / problem items */
  /* Severity fills (heat maps, score chips) */
  --rv-sev-critical: #8F1D14;   /* score 15–25, white text */
  --rv-sev-high: #C2410C;       /* 10–14, white text */
  --rv-sev-medium: #F2C14E;     /* 5–9, text #3A2A00 */
  --rv-sev-low: #E4EBF2;        /* 1–4, text --rv-ink */
  /* Charts */
  --rv-chart-bar: #AFC4CF;
  --rv-chart-bar-over: #C9A29C; /* portion beyond tolerance */
  /* Shape */
  --rv-radius: 3px;
  --rv-focus-ring: 0 0 0 2px #FFFFFF, 0 0 0 4px #0B5A63;
  /* Type */
  --rv-font: "Source Sans 3", system-ui, sans-serif;  /* 400/500/600/700 */
  --rv-font-mono: "IBM Plex Mono", ui-monospace, monospace; /* IDs only */
}
```

Type scale:

| Use | Size / line height / weight |
|---|---|
| Body | 15 / 1.5 / 400 |
| Eyebrow above page title | 13 / 600, uppercase, letter-spacing 1px, `--rv-accent` |
| Page headline | 30 / 1.2 / 600, letter-spacing −0.3px |
| Section heading | 20 / 600 |
| Sub-heading, card title | 15–16 / 600 |
| Meta, help text | 13 / 400 / `--rv-muted` |
| Table header | 12 / 600, uppercase, letter-spacing 0.6px, `--rv-muted` |
| IDs (RSK-0142) | mono 11–12, `--rv-muted` |

Load Source Sans 3 and IBM Plex Mono the way the app loads fonts today (self-hosted if there's a pattern for it). Numbers in tables use `font-variant-numeric: tabular-nums`.

Style rules: white page, thin rules instead of heavy cards, no gradients, no coloured left-border cards, no emoji, almost no shadows. Use colour only for meaning: status, severity, appetite.

### App header

- 60px tall, white, with a 1px bottom border in `--rv-border`. Logo on the left, then nav links, then search on the right.
- Nav links fill the full 60px height. Inactive links use `--rv-muted`. The active link is `--rv-ink`, weight 600, with `box-shadow: inset 0 -3px 0 var(--rv-accent)`.
- Content width is max 1400px, centred, with 32px side padding (16px below 640px).

### Page header pattern (used by both Risk views)

- An eyebrow line (e.g. "RISK REGISTER · 148 RISKS").
- A headline sentence computed from live data (rules in sections 5 and 6).
- On the right: the view switch, then filters, then the primary action. These wrap below the headline on narrow screens.
- A 1px `--rv-border` rule under the header block.

## 3. Buttons

One `Button` component with props `variant`, `size`, `iconStart`, `iconEnd`, `loading` and `disabled`, plus `IconButton`, `SplitButton` and `SegmentedControl`.

Base: radius `--rv-radius`, font 14px, weight 600 for primary and 500 for the rest, `inline-flex`, gap 7px, no text wrap, 150ms colour transitions, `--rv-focus-ring` on `:focus-visible`.

Sizes:

| Size | Height | Horizontal padding | Use |
|---|---|---|---|
| `sm` | 28px | 10px | in tables and cards |
| `md` (default) | 36px | 14–16px | toolbars and forms |
| `lg` | 44px | 18px | touch, full-page forms |

Variants:

| Variant | Default | Hover | Pressed | Disabled |
|---|---|---|---|---|
| `primary` (one per view) | bg/border `--rv-ink`, text white | bg `#24365C` | bg `#0E1830` + `inset 0 2px 3px rgba(0,0,0,.25)` | bg `#D5D9DF`, text `--rv-placeholder` |
| `secondary` | bg white, border `--rv-border-strong`, text ink | bg `--rv-surface-muted`, border `#8C96A6` | bg `--rv-border-soft` + inset shadow | text `#8A9098`, border `--rv-border-soft` |
| `quiet` (toolbars) | bg `--rv-surface-muted`, transparent border | bg `--rv-border-soft` | bg `--rv-border` | text `#8A9098` |
| `text` (Cancel, low emphasis) | transparent, text `--rv-accent` | underline | text `--rv-accent-hover` | text `#8A9098` |
| `danger` | bg/border `--rv-danger`, text white | `#8A1E15` | `#6F170F` | bg `#F6DEDB`, text `#9A6B66` |

- **Loading:** a 14px spinner replaces the start icon. The label changes only if a new label is passed (e.g. "Saving…"). Keep the button's width, set `aria-busy="true"` and block clicks.
- **IconButton:** a square of the size's height, minimum hit area 44px on touch devices, `aria-label` required.
- **SplitButton:** main action plus a 34px chevron button with a 1px divider, which opens a menu.
- **SegmentedControl (view switch):** a container with a 1px `--rv-border-strong` border, radius 3px, `overflow: hidden`. Items are 36px tall with 16px padding and a 1px divider between them. The selected item has bg `--rv-ink`, white text and weight 600. Render items as links with `aria-current="page"` when they change the route, or as buttons with `aria-pressed` when they change local state.

## 4. Filters

Build a `FilterBar` used by both Risk views.

- **Layout:** search input, filter triggers, sort trigger, then a spacer, then the result count. It wraps on narrow screens.
- **Search:** 36px tall, 1px `--rv-border-strong` border, radius 3px, 12px padding, placeholder colour `--rv-placeholder`. It has a visually hidden `<label>` and is debounced at 250ms.
- **Filter trigger:** a secondary button showing "Label: Value ▾" (e.g. "Owner: Anyone ▾", "Category: All ▾", "Sort: Expected loss ▾").
  - Active state, when the filter is not the default: border `--rv-accent`, bg `--rv-accent-tint`, text `--rv-accent-hover`. Show the value, or "3 selected".
- **Filter popover:**
  - A checkbox list with a count per option and a search box when there are more than 8 options.
  - Selections apply immediately.
  - A "Clear" text button at the bottom.
  - Keyboard: Esc closes it, focus returns to the trigger, arrow keys move through options.
- **Active-filter chips:** a row under the bar, each chip reading "Rating: Critical, High ×".
  - Chip style: 28px tall, radius 14px, bg `--rv-accent-tint`, text `--rv-accent-hover`.
  - The × is a button with `aria-label="Remove filter Rating"`.
  - A "Clear all" text button ends the row.
- **Filters on both views:** rating, category, business unit, owner, lifecycle stage, appetite status, and "has intel in last 30 days". Use only the ones the data supports.
- **URL state:** filters, sort, search, view (`?view=board|rows`) and expanded rows (`?expanded=RSK-0142`) live in the URL query, so links can be shared and Back works. Remember the user's last view in local storage only as a fallback.

## 5. Risk module: Board view

Route: the existing risk list with `?view=board`.

- **Headline, computed:** "{n} risks are past their stage deadline. {m} of them sit in {stage with most}." If none are late: "All risks are within their stage deadlines."
- **Columns:** one per lifecycle stage, in workflow order. My expected stages are Identified → Assessing → Treatment planned → Treating → Monitoring → Accepted. Map them to the real status values and show me the mapping in your plan.
- **Column size and gap:** each column is `flex: 1 1 0` with `min-width: 200px` and a 14px gap. The board scrolls horizontally in its own container.
- **Column header:** a 3px top border in `--rv-ink` and 10px padding.
  - First line: stage name (16/600) on the left, count (20/700, tabular) on the right.
  - Second line (13px, muted): the SLA text (e.g. "Assess in 15 days"), then "· {k} late" in `--rv-danger` 600, or "· on time" in `--rv-success` 600.
- **Card:** white, 1px `--rv-border`, radius 3px, padding 12px. Late cards use a `--rv-danger-border` outline. Content from top to bottom:
  1. ID (mono 11, muted) on the left; rating and score on the right, 13/700. The rating is "Critical" (≥15, danger), "High" (10–14, warning) or "Medium/Low" (muted).
  2. Title, a 15/600 ink link to the risk.
  3. "Category · Business unit", 13 muted.
  4. **Appetite bar:** a 10px track in `--rv-surface-muted`. A zone from 0 to the appetite limit in `--rv-appetite-zone`. An 8px `--rv-ink` dot at the residual score, on a 0–25 scale. It has `aria-label="Residual 16 against appetite up to 10"`. Hide the bar if appetite is missing.
  5. Footer: owner (13, `--rv-text-2`) on the left; due text on the right (e.g. "Review 18 Jan", "2 days late"), muted, or danger 600 when late.
- **Card count:** show the first 5 cards per column, then a "{n} more" link that expands that column or opens the Rows view filtered to that stage.
- **Drag and drop between columns:** only if the backend already exposes stage transitions with permission checks. Otherwise leave it out and list it as a follow-up. If you build it, keyboard users need an equivalent "Move to…" menu on each card.
- **Legend under the header:** appetite range swatch, residual dot, and "past stage deadline" outline sample.
- **Empty column:** "No risks in this stage" in muted 13px.

## 6. Risk module: Rows view

Route: the existing risk list with `?view=rows`.

- **Headline, computed when loss data exists:** "{k} scenarios make up {share} of the ${total} expected annual loss." Use the smallest set of top rows that reaches 70% or more, and write the share in words where natural ("three-quarters"). If the data isn't quantified, fall back to "{n} risks are above appetite."
- **Table:** a real `<table>`. Header row style from section 2. Row dividers are 1px `--rv-border-soft`. Cell padding is 12px vertical and 8px horizontal. Columns:

| Column | Content |
|---|---|
| (toggle) | 36px `<button aria-expanded aria-controls>` with ▸ / ▾ |
| Scenario | ID (mono 12, muted) on line 1, title link (600, ink) on line 2 |
| Owner | name, `--rv-text-2` |
| Events / yr | right-aligned, 2 decimals |
| Expected loss | right-aligned, 700, "$6.8M" format |
| 1-in-10-year loss | P90, right-aligned, muted |
| Intel · 30 days | badge with the count (bg `--rv-accent-tint`, text `--rv-accent-hover`, 700, radius 3, min-width 22px), then the age of the latest signal ("7h ago"); "—" when zero |
| Against tolerance | 14px track; zone from 0 to tolerance in `--rv-appetite-zone`; 10px ink dot at expected loss; the scale's maximum is the largest tolerance or loss on the page; `aria-label` with both values |
| Status | "Within" (success), "Near limit" when loss > 85% of tolerance (warning), "Above tolerance" (danger), weight 600 |

- **Unquantified risks:** show "Not quantified" (muted) in the loss columns and use the residual score against appetite for the bar and status.
- **Sort:** expected loss descending by default. Sortable headers use `aria-sort`.
- **Expanded row:**
  - bg `--rv-surface-selected` with `box-shadow: inset 3px 0 0 var(--rv-accent)` on the first cell.
  - Its content sits in a full-width cell. Load it lazily on first expand, with a skeleton while loading.
  - Several rows can be open at once.
  - The content has four sections in two bands, which stack below 1100px:

  **Band 1 (two columns, about 3:1):**
  1. **How the loss happens (bow-tie):** five columns joined by → separators: Causes → Preventive controls → Risk event → Limiting controls → Consequences.
     - Causes and consequences are white boxes with a 1px border, radius 3px, 14px text.
     - Each control box shows its name, plus its status at the right: Effective (success), Partial or a % coverage (warning), Missing (danger), 12/600.
     - The risk event is a 160px box with bg `--rv-ink`, white text, and a small uppercase "RISK EVENT" label in `#C9D4E3`.
     - If the risk has no bow-tie data, show only the linked controls list, plus a secondary "Add causes and consequences" button for users with edit rights.
  2. **Range of annual loss:**
     - A 110px histogram of the simulated loss distribution. Bars are `--rv-chart-bar`, and bars beyond tolerance are `--rv-chart-bar-over`.
     - A dashed 1.5px `--rv-danger` line at tolerance, labelled "Tolerance $4.0M".
     - Below it, a definition list: expected events per year, most likely cost per event, and "After planned treatment" (success colour, with % change).
     - Buttons: primary "Open full record", secondary "Run what-if". The second appears only if scenarios exist.

  **Band 2 (two columns, about 1:1), separated by a 1px `--rv-border` rule and 22px padding:**

  3. **External intelligence linked to this risk:**
     - **Summary sentence:** "{n} signals in 30 days from {f} watched feeds. {a} raised expected events from {before} to {after} a year; {p} waiting for an analyst."
     - **One list item per signal,** in three parts:
       - Left (150px): feed type (13/600), source (12 muted), timestamp (mono 11).
       - Middle: signal title link (14/600), then tags for what it matched on, e.g. "Third party: Northwind Payroll", "Asset: 3 internet-facing gateways", "Technique: valid accounts", "Obligation: DORA Art. 28". Tags are 12px with a 1px border and radius 3px.
       - Right (150px, right-aligned): effect, e.g. "+0.08 / yr" (danger), "Pending review" (warning) or "No score change" (muted); then state, e.g. "Applied 27 Nov" or "Suggested +0.06 / yr".
     - **Actions:** primary "Review pending signal" (only when something is pending), secondary "Link a signal", and a "Manage feeds" text link in the section header.
     - **Empty state:** "No external signals matched this risk in the last 30 days."
  4. **Connected across RiskVantis:**
     - **Summary sentence:** "{n} records in {m} modules point to this risk. {k} need attention."
     - **Tiles:** a grid with `repeat(auto-fill, minmax(230px, 1fr))` and a 10px gap. Each tile is a link to the filtered list in that module: white, 1px `--rv-border` (`--rv-danger-border` if it needs attention), radius 3px, padding 10px 12px.
       - Content: module name (600) with the count (18/700) on the right, a detail line naming the key items (13, `--rv-text-2`), and a status flag (12/600, coloured by meaning).
       - Modules, where they exist: Internal controls, Findings & issues, Tasks, Third parties, Assets, Key risk indicators, Incidents, Policies & exceptions, Regulatory obligations, Decisions & scenarios.
       - Hide modules with no records. List modules the app doesn't have in the missing-data report.
     - An "Open in risk graph" link in the section header, if a graph or lineage view exists.
- **Below the table:** one muted line explaining the tolerance bar, e.g. "Shaded area is the scenario's tolerance; the dot is its expected annual loss."

## 6b. Controls module: bow-tie (barrier) view on the control record

Show where a control sits as a barrier in each risk it protects. The same bow-tie component also powers the risk's "How the loss happens" section in 6, drawn there with no control highlighted.

### Data structure

Store bow-ties as references to existing records. If the app has no such tables, propose a migration in your plan and wait for approval.

```ts
type BarrierStatus = "effective" | "partial" | "ineffective" | "missing";

interface BowTie {
  riskId: string;            // the top event belongs to one risk
  topEvent: string;          // e.g. "Supplier account used for unauthorised production access"
  threats: ThreatLine[];     // left side, ordered
  consequences: ConsequenceLine[]; // right side, ordered
}

interface ThreatLine {
  id: string;
  label: string;             // cause, e.g. "Stolen supplier credentials"
  barriers: BarrierRef[];    // preventive barriers, in order from threat to top event
}

interface ConsequenceLine {
  id: string;
  label: string;             // e.g. "Customer data breach"
  barriers: BarrierRef[];    // mitigating barriers, in order from top event to consequence
}

interface BarrierRef {
  controlId: string | null;  // null = a planned or missing barrier with no control yet
  label: string;             // control name, or the planned barrier's name
  status: BarrierStatus;     // derived from the control's latest test; "missing" when controlId is null
  coverage?: number;         // 0–100, shown as "Partial · 68%"
}

interface EscalationFactor {  // something that weakens a barrier
  id: string;
  controlId: string;         // the barrier it weakens
  label: string;             // e.g. "Legacy VPN clients that cannot do MFA"
  detail?: string;
  guardControlId: string | null; // control that keeps the factor in check
  guardStatus: BarrierStatus;
}
```

A control can appear in many risks' bow-ties, and more than once in one bow-tie (on several threat lines). Each appearance is a separate `BarrierRef`. Nothing is duplicated, because they all point to the same `controlId`.

### Control record page layout

1. **Header:** the standard page header from section 2.
   - Eyebrow "INTERNAL CONTROL · {id}", then the control name as the headline.
   - A one-sentence summary, e.g. "Partially effective: it covers 68% of supplier logins. It is a barrier in three risks, twice in the one shown below."
   - Actions: secondary "Edit control", primary "Record test result".
2. **Fact strip:** a `<dl>` grid between two 1px `--rv-border` rules: barrier type (preventive / mitigating, automated / manual), effectiveness (coloured), owner, last test (date and passed/sampled), next test, frameworks.
3. **"Where this control sits":**
   - A SegmentedControl listing every risk whose bow-tie contains this control. Selecting one updates `?risk=`.
   - A legend: this control, threat lines it guards, other lines, and the three status colours.
   - The diagram, described below.
   - A caption: "Read left to right: each threat must get past every barrier on its line to cause the top event; barriers on the right limit the damage." Add a sentence naming any threat line with no working barrier.
4. **Two columns below a rule:**
   - **"What weakens this barrier":** escalation factors, each with its guard control and that control's status.
   - **"If this barrier fails":** a table of each linked risk, with residual `from → to` (danger) and change in expected loss. Compute it from the existing scoring or simulation service with this control set to failed. If the backend can't do this, show "Impact model not available" and list it as missing.
   - Under the table: links to open findings, tasks, the KRI and test history for this control.

### Diagram rendering

- **Columns, left to right:** Threats → preventive barriers (as many sub-columns as the longest threat line) → Top event → mitigating barriers → Consequences. Each column has a 12px uppercase muted header.
- **Cards:**
  - Threat and consequence: bg `--rv-surface-muted`, 1px `--rv-border`.
  - Barrier: white, 1px `--rv-border`, with the name (600) and the status line (12/600, status colour).
  - Missing barrier: 1px dashed `--rv-danger` border with a "Missing" label.
  - The control being viewed: bg `--rv-accent-tint`, 2px `--rv-accent` border, bold name.
  - Top event: bg `--rv-ink`, white text, small "RISK EVENT · {riskId}" label in `#C9D4E3`, vertically centred on the threat rows.
  - Barrier and threat cards are about 132–144 × 64px with a 48px gap between columns and 96px between rows.
- **Connectors:**
  - Orthogonal lines with arrowheads: straight along each row, bending in the column gap to reach the top event, which they join at distinct points on its left and right edges.
  - Threat lines that pass through the viewed control are drawn in `--rv-accent`, all others in `#8C96A6`. Lines never cross a card.
  - Use SVG or a lightweight layout helper that's already in the project. Ask before adding a graph library.
- **Behaviour:**
  - Clicking a barrier opens that control.
  - Hovering or focusing a card highlights its whole line.
  - Every card is focusable, with an `aria-label` like "Vendor MFA, preventive barrier on line 'Stolen supplier credentials', partial, 68%".
  - Below 900px, render the bow-tie as a nested list (threat → barriers → event → barriers → consequence) instead of the diagram.
- **Empty state:** if no bow-tie data exists for the selected risk, show "This control is linked to {risk} but its position in the bow-tie hasn't been mapped" with a secondary "Map bow-tie" button for editors.

## 7. Verify

- Run lint, typecheck and the existing tests. Fix anything you broke.
- Add tests for:
  - view switch and URL sync
  - filter apply, chip removal and Clear all
  - expand/collapse with `aria-expanded` and the `?expanded=` deep link
  - the headline sentence computations, including empty and unquantified data
  - late-card logic on the board
  - the bow-tie layout from fixture data: a control appearing on two lines is highlighted twice, missing barriers render dashed, and the list fallback appears below 900px
- If the project has Storybook or visual tests, add stories for Button (all variants × states × sizes), FilterBar, a Board card and an expanded row.
- Start the app and check both views at 1440px and 390px wide. Look at keyboard focus order and contrast. Take screenshots if the tooling allows.

## 8. Report back

1. A summary of what changed, file by file.
2. The field mapping you used and the **missing data list** (fields or modules the spec needs that the app doesn't have).
3. Follow-ups you deliberately left out (e.g. drag and drop, histogram data source).
4. The exact commands to run and review the changes.

Commit to the branch with clear messages. Don't open a pull request until I ask.
