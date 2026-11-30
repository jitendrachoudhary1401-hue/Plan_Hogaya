# Available Solutions and Their Drawbacks

## Travel Disruption Recovery Engine

**Research date:** 1 November 2026  
**Purpose:** Review publicly described solutions related to travel disruption alerts, rebooking, itinerary management, and recovery. Identify the gaps that our project could address.

> This is a desk review of public product descriptions, not a hands-on product test. A capability not mentioned in a source may still exist in a product. The “gaps” below describe differences in product scope and likely integration challenges; they are not claims that a vendor never supports a particular feature.

## 1. Executive summary

There are already useful products for travel disruption management, but they tend to focus on different parts of the problem:

- Airline tools let eligible passengers review or change disrupted flights.
- Corporate travel platforms combine booking, traveler support, policy, and disruption features.
- Itinerary apps consolidate travel plans and send alerts, sometimes with alternate-flight search.
- Airline and travel-industry systems support operational recovery and ticket reaccommodation.

The opportunity for the **Travel Disruption Recovery Engine** is to connect a disruption to its effects across a traveler’s broader itinerary and help an agent and traveler compare recovery plans across flights, rail, hotels, transfers, and activities.

## 2. Solution landscape

| Solution type | Examples and public capabilities | Potential drawbacks or gaps for this project |
|---|---|---|
| Airline self-service rebooking | [Air India](https://www.airindia.com/in/en/frequently-asked-questions/self-service-reaccommodation.html) describes a service for rebooking disrupted flights, with eligibility rules and seat availability requirements. [Lufthansa Group](https://business.lufthansagroup.com/gb/en/news/digital-self-service-rebooking) describes alternatives and rebooking through a chat assistant after schedule changes. [Cebu Pacific](https://help.cebupacificair.com/article/how-to-manage-your-disrupted-flight-120721) offers options such as rebooking, refund request, or travel-fund conversion for eligible disruption cases. | These examples focus on resolving a passenger’s airline booking. Other trip components may still need separate coordination. Eligibility, available choices, and terms vary by carrier and booking. |
| Corporate travel platforms | [Perk](https://www.perk.com/platform/travel/) describes business travel management, disruption alerts, rebooking, and automated traveler support. Perk also publishes [travel disruption advisories](https://support.perk.com/hc/en-us/articles/29424945884444-Track-travel-disruptions-in-real-time) for major incidents and guidance for affected travelers. | These products cover a broad business-travel workflow. Their broad platform scope may not fit every agency’s cross-provider recovery needs, and a platform’s advertised breadth does not by itself establish that every booking in every itinerary is handled as one recovery plan. |
| Itinerary and alert apps | [TripIt Pro](https://www.tripit.com/web/pro) offers flight alerts, risk alerts, and alternate-flight search. Its help pages describe [flight alerts](https://help.tripit.com/en/support/solutions/articles/103000063296-travel-alerts) and [risk alerts](https://help.tripit.com/en/support/solutions/articles/103000280834-risk-alerts) across travel-plan types. SAP Concur’s [TripLink service description](https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-14/documents/702210/147871876515933-service-definition-document-2024-05-02-1921.pdf) says the traveler is responsible for contacting the airline or travel management company to rebook. | Alerts and a consolidated itinerary help with awareness, but the traveler or agent may still need to determine the full itinerary impact and coordinate changes. Monitoring and executing a booking change can happen in separate tools or with separate providers. |
| Airline and travel-industry recovery systems | [Amadeus Disruption Management](https://amadeus.com/documents/en/airlines/other/atc-disruption-14-11.pdf) describes airline recovery planning. [American Airlines’ agency guidance](https://saleslink.aa.com/en-US/resources/html/irregular-operations-irops.html) describes automated reaccommodation and agent self-service for some irregular operations. | These systems address operational recovery, passenger reaccommodation, and ticket servicing. That differs from presenting a cross-provider plan for a traveler’s flight, hotel, transfer, and activities together. Coverage and available actions depend on participating systems and applicable ticket rules. |

## 3. Main drawbacks across the market

### 3.1 A recovery may stop at the disrupted booking

An airline may offer a replacement flight, but the traveler may still need to reconsider a transfer, hotel check-in, rail connection, or booked activity. This is a product-boundary observation based on the public airline examples above; it is not a claim that every airline flow lacks downstream tools.

### 3.2 Alerts and booking actions can be separated

A travel app can organize plans or surface an alert while the traveler still has to contact the airline, booking agent, or travel management company to make a change. TripIt and SAP Concur’s TripLink service description illustrate how monitoring and booking actions can sit in different places.

### 3.3 Options depend on data access and freshness

Reliable recovery choices require current inventory, schedule, ticket, and policy data. Public airline services also describe eligibility and availability constraints. A tool that cannot confirm those facts must show estimates and uncertainty clearly rather than present options as bookable or refundable.

### 3.4 “Best” depends on the traveler

Lowest cost, earliest arrival, least itinerary change, refund value, accessibility needs, and convenience can point to different options. A recommendation should explain its trade-offs and allow the traveler or agent to choose.

### 3.5 Integrations create commercial and technical dependencies

Cross-provider recovery requires access to booking details and, for live alternatives or actions, provider or distribution-system capabilities. This adds integration, data-freshness, authorization, and commercial-partnership work. It is a reason to begin with a decision-support prototype and validate buyer demand before committing to live booking integrations.

## 4. Opportunity for our project

Position the product as an **agent-facing recovery layer across connected bookings**:

1. Show the full itinerary as connected bookings.
2. Identify direct and downstream impacts and explain the dependency path.
3. Flag upcoming schedule risks before they become missed bookings.
4. Compare feasible recovery paths by cost, time, convenience, refund or policy effects, and number of bookings changed.
5. Keep human review in the loop and update a working itinerary after an option is selected.

This is more specific than a flight-alert application. It focuses on helping an agent and traveler understand what to do across the trip after something goes wrong.

## 5. Feasible MVP implications

- Use a synthetic trip with connected flight, transfer, hotel, and activity bookings.
- Include a small, curated alternatives catalog for a repeatable disruption scenario.
- Label inventory, prices, and policies as fictional demo data or estimates.
- Use deterministic rules for impact analysis and option ranking; show why each option was suggested.
- Let an agent apply a choice to the app’s working itinerary, while making clear that the app has not booked, canceled, or refunded with a provider.
- Treat live flight status, inventory, weather, provider policy, and transaction integrations as later-stage work.

## 6. Business-model implications

The research supports testing the B2B hypothesis with travel agencies and corporate travel teams: the product could help staff assess disruptions faster and give customers more consistent recovery choices. This is a hypothesis to validate through buyer interviews, not proven demand. Potential models include a per-agent subscription, per-managed-trip fee, or subscription with usage tiers. Booking commissions should be treated as a later possibility requiring provider partnerships and transaction capability.

## 7. Sources

- [Air India — Self-service re-accommodation FAQ](https://www.airindia.com/in/en/frequently-asked-questions/self-service-reaccommodation.html)
- [Lufthansa Group — Digital self-service rebooking](https://business.lufthansagroup.com/gb/en/news/digital-self-service-rebooking)
- [Cebu Pacific — How to manage a disrupted flight](https://help.cebupacificair.com/article/how-to-manage-your-disrupted-flight-120721)
- [Perk — Business travel platform](https://www.perk.com/platform/travel/)
- [Perk — Track travel disruptions](https://support.perk.com/hc/en-us/articles/29424945884444-Track-travel-disruptions-in-real-time)
- [TripIt Pro — Product overview](https://www.tripit.com/web/pro)
- [TripIt — Flight alerts](https://help.tripit.com/en/support/solutions/articles/103000063296-travel-alerts)
- [TripIt — Risk alerts](https://help.tripit.com/en/support/solutions/articles/103000280834-risk-alerts)
- [SAP Concur TripLink — Service description](https://assets.applytosupply.digitalmarketplace.service.gov.uk/g-cloud-14/documents/702210/147871876515933-service-definition-document-2024-05-02-1921.pdf)
- [Amadeus — Disruption Management](https://amadeus.com/documents/en/airlines/other/atc-disruption-14-11.pdf)
- [American Airlines SalesLink — Irregular operations](https://saleslink.aa.com/en-US/resources/html/irregular-operations-irops.html)
