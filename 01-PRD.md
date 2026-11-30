# Product Requirements Document

## Travel Disruption Recovery Engine

**Version:** 1.0 · **Status:** Hackathon MVP definition · **Primary customer:** Travel agencies and corporate travel teams

## 1. Product summary

The Travel Disruption Recovery Engine helps travel support teams understand how a disruption affects a traveler’s connected itinerary and compare practical recovery options. The first release is a decision-support prototype: it ingests a sample or manually entered itinerary, evaluates dependency and timing rules, presents ranked recovery options, and updates the itinerary after a human selects an option. It does not execute bookings, payments, refunds, or provider changes.

## 2. Problem and opportunity

Trips are assembled from independent flight, rail, hotel, transfer, and activity bookings. A change in one booking can make later bookings infeasible. Travelers and agents currently reconstruct those relationships manually, check policies and timing, search for alternatives, and communicate changes across providers. This is slow, stressful, and error-prone, particularly during an active trip.

The product turns the itinerary into a dependency-aware plan and gives a support agent a clear view of what is affected, what is at risk, and which recovery paths appear feasible. It aims to reduce the time required to assess and communicate a disruption while keeping the traveler or agent in control of consequential decisions.

## 3. Users and jobs to be done

### Primary user: travel support agent

- See the traveler’s bookings and their relationships in one place.
- Quickly identify direct and downstream effects of a disruption.
- Compare recovery paths using cost, time, convenience, policy, and trip impact.
- Explain a recommendation and record the selected plan.

### Secondary user: traveler

- Understand what changed and what it means for the rest of the trip.
- Review understandable choices and their estimated trade-offs.
- Select a preferred option or ask the agent to help.

### Buyer: agency or corporate travel manager

- Support more disruption cases without manually reconstructing every itinerary.
- Provide consistent recommendations and an auditable decision history.

## 4. MVP goals and measures

### Goals

1. Represent an itinerary as bookings linked by explicit dependencies.
2. Identify direct, downstream, and at-risk items after a disruption is entered.
3. Produce at least two explainable recovery options when the sample data permits.
4. Compare options and apply a selected option to the working itinerary.
5. Demonstrate a credible B2B product and revenue path.

### Demo success measures

- A sample trip with at least five connected bookings can be loaded and understood.
- A user can report a disruption and see affected items and reasons.
- The engine returns ranked options with cost and timing trade-offs, clearly identifying assumptions and unknowns.
- Selecting an option yields a revised itinerary and a recorded decision.

These are prototype acceptance measures, not claims of production performance.

## 5. Scope

### In scope

- Agency/agent workspace with sample trip selection and traveler itinerary view.
- Manual creation/editing of bookings and dependency links.
- Flight/rail delay or cancellation, missed connection, hotel/activity cancellation, transfer failure, weather disruption, and traveler-requested change as disruption types.
- Direct/downstream impact calculation using booking links, event times, locations, and configurable buffers.
- Recovery options generated from a curated mock alternative catalog and policy facts.
- Option ranking and comparison across estimated incremental cost, arrival time, convenience, policy/refund impact, and number of affected bookings.
- Human selection, itinerary update, and decision history.
- Proactive risk warnings for short connections and timing conflicts.

### Out of scope for the first release

- Live airline, hotel, rail, inventory, weather, payment, or global distribution system integrations.
- Automatic booking, ticketing, refund, cancellation, or payment.
- Guaranteed prices, availability, refund eligibility, or legal entitlements.
- Identity verification, loyalty account access, multi-currency settlement, and production-grade tenant administration.
- AI making unreviewable decisions. Rules and deterministic ranking are preferred for the MVP; AI may explain results but cannot invent inventory or policy facts.

## 6. Product workflow

1. Agent opens a sample or manually entered trip.
2. Platform displays a time-ordered itinerary and linked dependencies.
3. Agent enters a disruption and its known details, or selects a demo scenario.
4. Engine finds directly affected bookings, follows dependency links, and checks timing/location constraints.
5. Platform labels impacts as confirmed from entered data, inferred, or unknown; it highlights urgent risks.
6. Engine filters mock alternatives by basic feasibility and ranks the remaining options.
7. Agent and traveler compare options, review assumptions/policy notes, and select a plan.
8. Platform applies the plan to a draft itinerary and stores who selected it and when.

## 7. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | Create, view, and edit a trip with traveler, timezone, and travel dates. | Must |
| FR-2 | Store typed bookings with start/end times, locations, provider reference, status, estimated price, and policy facts. | Must |
| FR-3 | Link bookings with typed dependencies and optional minimum buffers. | Must |
| FR-4 | Record a disruption with type, affected booking, event time, severity, source, and confidence. | Must |
| FR-5 | Show direct impacts and downstream impacts with the dependency path and reason. | Must |
| FR-6 | Flag schedule risks, including insufficient connection or transfer buffers. | Must |
| FR-7 | Generate and compare feasible options from supplied alternatives and policy data. | Must |
| FR-8 | Show cost, timing, convenience, policy/refund effects, affected items, and assumptions for each option. | Must |
| FR-9 | Apply a chosen option to a revised itinerary while preserving the original and recording the decision. | Must |
| FR-10 | Allow agent to dismiss or mark a recommendation as needing manual verification. | Should |
| FR-11 | Provide a demo scenario library for repeatable presentation. | Should |
| FR-12 | Send notifications or perform provider actions. | Out of scope |

## 8. Non-functional and trust requirements

- All times must retain an explicit timezone; display local time with timezone context where ambiguity is possible.
- Recommendations must provide a human-readable reason and show missing or stale data.
- Do not state that an option is bookable, refundable, or confirmed unless the data source explicitly confirms it. Mock data must be labeled as demo data.
- Preserve the original itinerary and decision history when a recovery plan is applied.
- Collect only the traveler data needed for the prototype; use synthetic traveler details in demos.
- Error states must distinguish “no option found” from “inventory/policy data unavailable.”

## 9. Business model hypothesis

Initial buyer is a travel agency or corporate travel team. Potential pricing models to validate are per-agent monthly subscription, per-managed-trip fee, or a base subscription with a usage tier. Booking commissions may become an additional channel only after provider partnerships and booking flows exist. The MVP should validate buyer willingness to pay for faster case handling and consistent support, not assume commission revenue.

## 10. Risks and assumptions

- Assumption: agencies or corporate travel teams have enough disruption volume and manual support cost to justify a paid tool.
- Risk: without live inventory and policy integrations, options are demonstrative rather than actionable; label data provenance prominently.
- Risk: incorrect dependency or timezone data can produce misleading recommendations; provide editable links, explanations, and human review.
- Risk: provider integrations and commercial data access may be costly; validate demand before expanding integration scope.
- Risk: itinerary and traveler data is sensitive; a production service would need access controls, retention rules, and security review.

## 11. MVP acceptance criteria

The MVP is ready for demonstration when a user can load a synthetic multi-component trip, enter at least one disruption, inspect the impact path and risk warnings, compare two or more options from the fixture catalog (or see a clear no-option state), select an option, and view the revised itinerary with the original and decision retained.
