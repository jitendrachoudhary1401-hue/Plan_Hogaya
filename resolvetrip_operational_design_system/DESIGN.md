---
name: ResolveTrip Operational Design System
colors:
  surface: '#faf8ff'
  surface-dim: '#d2d9f4'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f3ff'
  surface-container: '#eaedff'
  surface-container-high: '#e2e7ff'
  surface-container-highest: '#dae2fd'
  on-surface: '#131b2e'
  on-surface-variant: '#3f4850'
  inverse-surface: '#283044'
  inverse-on-surface: '#eef0ff'
  outline: '#707881'
  outline-variant: '#bfc7d2'
  surface-tint: '#006398'
  primary: '#006194'
  on-primary: '#ffffff'
  primary-container: '#007bb9'
  on-primary-container: '#fdfcff'
  inverse-primary: '#93ccff'
  secondary: '#006a61'
  on-secondary: '#ffffff'
  secondary-container: '#86f2e4'
  on-secondary-container: '#006f66'
  tertiary: '#0051d5'
  on-tertiary: '#ffffff'
  tertiary-container: '#316bf3'
  on-tertiary-container: '#fefcff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#cce5ff'
  primary-fixed-dim: '#93ccff'
  on-primary-fixed: '#001d31'
  on-primary-fixed-variant: '#004b73'
  secondary-fixed: '#89f5e7'
  secondary-fixed-dim: '#6bd8cb'
  on-secondary-fixed: '#00201d'
  on-secondary-fixed-variant: '#005049'
  tertiary-fixed: '#dbe1ff'
  tertiary-fixed-dim: '#b4c5ff'
  on-tertiary-fixed: '#00174b'
  on-tertiary-fixed-variant: '#003ea8'
  background: '#faf8ff'
  on-background: '#131b2e'
  surface-variant: '#dae2fd'
typography:
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 30px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.02em
  data-mono:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-md: 1.5rem
  gutter-lg: 1.5rem
  margin: 1rem
  margin-md: 1.5rem
  margin-lg: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

The design system establishes a high-assurance, mission-critical workspace for corporate travel managers, global operations coordinators, and travel management company (TMC) agents navigating flight cancellations, weather groundings, and passenger re-accommodation. The visual tone must radiate absolute composure, swift situational clarity, and institutional trust under time-sensitive stress.

Drawing from modern utility-focused enterprise design and precision aerospace instrumentation, the interface uses a structured light aesthetic characterized by cool architectural slate canvases, crisp structural delineations, and disciplined color governance. Visual noise is aggressively eliminated; decorative treatments, heavy gradients, and non-functional ornamentation are strictly prohibited. Information hierarchy is paramount, delivering rapid scanning capabilities, zero-ambiguity status recognition, and definitive operational focus.

## Colors

The palette enforces strict functional allocation to maintain visual calmness while ensuring rapid comprehension across high-density operational feeds:

- **Canvases & Surfaces**: Backgrounds use crisp white (`#FFFFFF`) for elevated cards, modal sheets, and operational panels, laid over a foundational cool-tinted slate neutral canvas (`#F8FAFC` and `#F1F5F9`). Secondary toolbars and grouped table rows utilize subtle cool grey dividers (`#E2E8F0`).
- **Primary & Interactive Accents**: Actionable workflows, batch rebooking, and primary filters leverage precision sky blue (`#0284C7`) and deep royal blue (`#2563EB`). Teal (`#0D9488`) governs secondary confirmations, traveler comms pathways, and verified automation pipelines.
- **Typography & High-Order Neutrals**: Deep navy slate (`#0F172A`) drives all primary titles, critical labels, and flight data points, preventing the fatigue of pure black while achieving strict WCAG AAA contrast against light grey surfaces. Muted body text and metadata reside in slate grey (`#475569` and `#64748B`).
- **Semantic Operational Status Indicators**:
  - **Urgent / Canceled / Misconnection**: Vivid crimson (`#DC2626`) paired with 8% tinted surface backgrounds (`#FEF2F2`). Reserved strictly for immediate manual intervention and active trip failures.
  - **At Risk / Tight Connection / Delayed**: Warm amber (`#D97706`) with light amber surfaces (`#FFFBEB`).
  - **Confirmed / Re-accommodated / On Schedule**: Precision emerald (`#059669`) with cool green surfaces (`#ECFDF5`).
  - **Unverified / Awaiting GDS Sync**: Cool slate (`#64748B`) with neutral grey badges (`#F1F5F9`).

## Typography

The type system prioritizes maximum character disambiguation across flight numbers, airport IATA codes (e.g., ORD vs. DFW), timestamps, passenger PNRs, and rebooking costs:

- **Headlines (`Plus Jakarta Sans`)**: Delivers structured clarity and executive authority in dashboards, crisis metric banners, and incident summaries without appearing aggressive or overly industrial.
- **Body & Controls (`Inter`)**: Deployed for dense tabular lists, incident logs, policy descriptions, and conversational feed panels. High x-height and neutral geometric proportions ensure sustained legibility in high-stress shifts.
- **Data & Identifiers (`JetBrains Mono`)**: Mandated for ticket numbers, PNR codes, IATA route paths, UTC timestamps, and aircraft tail numbers to prevent character confusion (such as 0 vs. O, or 1 vs. I).

## Layout & Spacing

The platform utilizes a structured 12-column responsive fluid grid designed to display large datasets while maintaining clear physical hierarchy:

- **Desktop & Console (1280px and above)**: Full 12-column grid with `1.5rem` (24px) gutters and `2rem` (32px) margins. Standard operational view employs a fixed navigation rail (72px collapsed or 240px expanded), an interactive incident triage board, and a multi-tab drawer for passenger rebooking details.
- **Tablet & Split-Screen View (768px – 1279px)**: 8-column layout with `1.5rem` gutters and `1.5rem` margins. Side panels collapse into contextual bottom slide-sheets or modal overlays to keep flight lists unobstructed.
- **Mobile Handheld (Below 768px)**: 4-column layout with `1rem` (16px) gutters and `1rem` margins. Grid cells collapse into full-width vertical status cards.
- **Component Padding Scale**: Compact tokens (`space-xs`, `space-sm`, `space-md`) dominate table cells, flight leg badges, and metric counters to preserve data density; macro tokens (`space-lg`, `space-xl`) define container separation and incident card isolation.

## Elevation & Depth

To avoid visual fatigue during long monitoring shifts, the design system minimizes deep blur drop-shadows and instead relies on **low-contrast outlines** paired with **calibrated ambient depth**:

- **Ground Level (Canvas)**: Background slate surfaces (`#F8FAFC`) establish the base environment.
- **Level 1 (Data Cards, Grid Rows, Inset Surfaces)**: White surfaces (`#FFFFFF`) with a 1px structural outline in slate-200 (`#E2E8F0`). Flat elevation with zero blur shadow in stationary states.
- **Level 2 (Hovered Records, Active Incident Flyouts)**: White surfaces with a refined border in slate-300 (`#CBD5E1`) and an ambient tinted drop shadow: `0px 4px 12px -2px rgba(15, 23, 42, 0.06), 0px 2px 4px -1px rgba(15, 23, 42, 0.03)`.
- **Level 3 (Rebooking Drawers, Flight Selection Modals)**: Pure white surface with border in slate-200 and a high-focus shadow: `0px 12px 28px -4px rgba(15, 23, 42, 0.12), 0px 4px 8px -2px rgba(15, 23, 42, 0.04)`.
- **Level 4 (Disruption Alerts & Urgent Toast Notifications)**: Crisp white or tinted alert surface backed by: `0px 20px 32px -8px rgba(15, 23, 42, 0.16)`.

## Shapes

The design system employs a **Soft (Level 1)** corner radius philosophy across all interface surfaces. 

- Form inputs, interactive table rows, and secondary action buttons utilize a disciplined `0.25rem` (4px) corner radius.
- Cards, flight leg segment wrappers, modal containers, and dashboard overview modules employ `0.5rem` (8px via `rounded-lg`).
- Status chips, operational pills, and traveler priority badges utilize continuous pill geometry (fully rounded radius) to clearly distinguish metadata tags from actionable button components.
- Pill buttons are strictly prohibited for actionable operations; primary triggers must maintain precise rectangular geometry with soft 4px corners to communicate enterprise-grade stability.

## Components

### Buttons
- **Primary Operational Action**: Solid background (`#0284C7` or `#2563EB` depending on workflow category), pure white typography, 4px border radius, 36px fixed height (`padding: 0 14px`), semibold 14px text. Focus state provides a 2px offset ring in `#0284C7`.
- **Secondary / Recovery Trigger**: Pure white surface, 1px solid slate border (`#CBD5E1`), text `#0F172A`. Active state renders subtle slate background (`#F1F5F9`).
- **Destructive / Cancellation**: Solid or bordered crimson (`#DC2626`) strictly reserved for rejecting rebooking options or canceling active itineraries.

### Status Chips & Badges
- Continuous pill shape, height 22px, `padding: 0 8px`, typography `label-sm` (11px, weight 600).
- **At Risk**: Amber text (`#B45309`), amber border (`#FDE68A`), light amber background (`#FFFBEB`).
- **Urgent / Disrupted**: Red text (`#B91C1C`), red border (`#FECACA`), light red background (`#FEF2F2`).
- **Confirmed / Protected**: Emerald text (`#047857`), emerald border (`#A7F3D0`), light emerald background (`#ECFDF5`).
- **Unverified**: Slate text (`#475569`), slate border (`#E2E8F0`), neutral background (`#F8FAFC`).

### Input Fields & Search Bars
- Crisp white fill, 1px solid border (`#CBD5E1`), 36px standard height for table filters; 40px height for primary passenger searches.
- Placeholder text in slate-400 (`#94A3B8`). Active focus shifts border to `#0284C7` with a matching 1px translucent focus ring (`rgba(2, 132, 199, 0.15)`).

### Flight Disruption Cards & Passenger Lists
- **Data Tables**: Zebra striping avoided; each row features a crisp bottom border (`#F1F5F9`), hovering to surface (`#F8FAFC`). Passenger PNR, flight segment code, and time stamps formatted using `data-mono` typography.
- **Flight Leg Segment Cards**: Contained modules with a clean 1px border (`#E2E8F0`), housing departure/arrival airport codes prominently, connector lines indicating flight paths, and color-coded risk alerts anchored to the top-right corner.

### Checkboxes & Bulk-Action Toggles
- Square 16px geometry with 3px border radius. Unchecked state: 1.5px border (`#CBD5E1`) over white fill. Checked state: `#0284C7` fill with white check icon. Indeterminate states for multi-passenger selection explicitly supported.