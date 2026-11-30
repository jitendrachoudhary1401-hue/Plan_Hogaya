# Application Flow

## Travel Disruption Recovery Engine

**Primary journey:** agent resolves a trip disruption with the traveler.

## 1. Main navigation

1. **Cases / Trips** — open active and recent trips.
2. **Trip workspace** — itinerary timeline, connections, risk alerts, and traveler context.
3. **Disruption report** — enter or choose the disruption affecting the trip.
4. **Impact review** — inspect affected bookings, dependency chain, and urgency.
5. **Recovery options** — compare feasible alternatives and their trade-offs.
6. **Review and apply** — confirm the chosen plan and see the revised itinerary.
7. **Decision history** — revisit the original plan, disruption, options, and selected recovery.

## 2. Primary flow

```text
Open Cases
  → Select trip or demo scenario
  → Review itinerary and existing risk warnings
  → Report disruption
  → Confirm affected booking and disruption details
  → Analyze impact
  → Review direct/downstream effects
  → Generate recovery options
  → Compare options and assumptions
  → Select an option
  → Review proposed changes
  → Apply to draft itinerary
  → See updated itinerary and decision history
```

## 3. Screen-level behavior

### A. Cases / Trips

- Show trip name or traveler initials, travel dates, active disruption status, and latest risk indicator.
- Offer **Open trip** and **Load demo scenario** actions.
- Empty state explains that a trip can be added manually or loaded from a demo.

### B. Trip workspace

- Timeline sorted by local date/time with booking type, status, location, and key policy note.
- Dependency links shown as readable relationships (for example, “Transfer depends on Flight 1 arriving”).
- Risk panel lists short connection buffers and schedule conflicts with reasons.
- Primary action: **Report a disruption**. Secondary action: **Edit itinerary**.

### C. Report disruption

Fields: disruption type, affected booking, event time, actual/estimated delay or cancellation state, source, confidence, and notes. Use progressive disclosure so scenario demos are quick while manual entry remains possible.

On submit, show a brief analysis state, then move to Impact Review. If required information is missing, ask for only the missing field and explain why it matters.

### D. Impact review

- Place the directly disrupted booking first.
- Show downstream bookings in dependency order, with the chain connecting them to the disruption.
- Use labels such as **Confirmed from trip data**, **At risk**, and **Needs verification**.
- Explain each result in plain language, including timing arithmetic where useful.
- Continue to **Find recovery options**; retain a path to edit the disruption.

### E. Recovery options

- Present two or more cards when candidates exist; clearly mark the recommended option and the reason it ranks well.
- Compare estimated extra cost, arrival/delay, affected bookings, convenience, and refund/cancellation notes.
- Display data freshness and assumptions beside the relevant values.
- Allow sorting by lowest cost, earliest arrival, least itinerary change, or convenience.
- If no candidates exist, state why and offer a manual support path; do not show fabricated options.

### F. Review and apply

- Summarize booking changes, estimated cost/refund effects, and remaining uncertainties.
- Agent confirms application to the working itinerary. This action records the choice; it does not book or cancel anything with a provider.
- Show success state with revised timeline, preserved original plan, and decision-history entry.

## 4. Alternate and failure flows

### No feasible options

Show the constraints that ruled candidates out, identify unknown data, and let the agent mark the case for manual handling.

### Stale or missing policy/inventory data

Keep the impact analysis visible. Mark affected option details **Needs verification** and prevent the UI from presenting them as confirmed.

### Multiple disruptions

Allow additional disruptions to be added to the same trip. Recalculate combined impacts and avoid presenting mutually incompatible options as a single plan.

### Traveler-initiated change

Ask which booking or preference is changing and whether constraints are flexible. Run the same impact and option comparison flow with the traveler’s request as the initiating event.

### User edits itinerary after analysis

Invalidate or refresh the affected analysis and show that options were generated from an earlier itinerary revision.

## 5. Demo path

Use a synthetic trip containing an inbound flight, airport transfer, hotel, dinner/activity, and next-day rail booking. Start with a two-hour flight delay. Demonstrate the downstream risk, then compare a transfer reschedule, alternate transfer, and activity change. Select one option and show the revised itinerary plus audit history. All sample inventory and prices should be labeled as fictional demo data.
