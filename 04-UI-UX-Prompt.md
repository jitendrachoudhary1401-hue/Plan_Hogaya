# UI/UX Design Prompt

Copy this prompt into your preferred design or UI generation tool.

---

Design a responsive web application called **Travel Disruption Recovery Engine** for travel agency support agents and corporate travel teams. It helps an agent understand how a trip disruption affects connected bookings, compare recovery choices, and update a working itinerary after the traveler chooses. The initial product is decision support: it does not book, cancel, or refund with travel providers.

## Users and context

The primary user is an agent helping a traveler under time pressure. The traveler may also review the options. The interface should feel calm, clear, trustworthy, and quick to scan. Avoid dense airline-operation dashboards, excessive maps, or decorative travel imagery that competes with urgent information.

## Create these connected screens

1. **Cases / Trips:** active-trip list with dates, disruption state, and risk indicator; include a clear demo-scenario entry point.
2. **Trip workspace:** timeline of flights, rail, hotel, transfers, and activities; show dependency links and a separate risk panel.
3. **Report disruption:** compact form for disruption type, affected booking, delay/cancellation details, source, and confidence.
4. **Impact review:** direct and downstream affected bookings in dependency order, with readable reasons and severity.
5. **Recovery options:** comparable option cards and a comparison table.
6. **Review and apply:** proposed itinerary changes, estimated cost/refund summary, assumptions, and confirmation to update the working itinerary.
7. **Updated itinerary / history:** revised timeline plus the original plan and a decision record.

## Key content and interaction requirements

- Use a strong visual hierarchy: urgent issue, affected booking, downstream impact, then next action.
- Show how each impact was derived (for example, “arrival is 40 minutes after transfer pickup”).
- Label facts as **Confirmed**, **Estimated**, **At risk**, or **Needs verification**. Never imply fictional inventory, price, refund, or booking status is confirmed.
- Compare options by extra cost, expected delay/arrival, convenience, bookings changed, and policy/refund effect.
- Include a recommended option with a short reason, while leaving the agent in control.
- Make all booking times and local timezone context easy to read.
- Keep uncertainty visible but concise; provide a details disclosure for assumptions and source freshness.
- Make the “Apply to itinerary” action explicit that it updates the app’s working itinerary only and does not contact a provider.
- Include empty, loading, no-feasible-option, stale-data, validation, and success states.
- Support desktop agent use first and adapt gracefully to tablet/mobile traveler review.
- Meet accessible color contrast, keyboard navigation, visible focus, semantic labels, and do not use color as the only status cue.

## Visual direction

Use a restrained, modern travel-service aesthetic: warm neutral surfaces, deep navy or charcoal text, and a clear teal/blue primary action. Use amber for at-risk and red only for urgent/high-impact states. Use simple line icons and compact cards. Prefer a readable sans-serif typeface, generous spacing, concise copy, and consistent status chips. Ensure tables remain legible and provide card alternatives on narrow screens.

## Sample scenario for realistic content

Traveler has a flight arriving at 18:10, an airport transfer pickup at 18:30, hotel check-in later that evening, and a dinner reservation at 20:00. The flight is delayed by two hours. Show the missed-transfer risk, possible dinner impact, and three fictional recovery choices: reschedule transfer, choose a different transfer, or change the dinner booking. Mark all option prices and availability as demo estimates.

## Deliverable

Produce a coherent screen set with reusable components, realistic sample content, clear navigation, responsive behavior, and the interaction states above. Prioritize an agent’s ability to understand impact and explain choices within seconds.

---
