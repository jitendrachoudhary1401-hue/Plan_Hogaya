# Mumbai and Navi Mumbai Transport Fare Research

## Purpose

Initial fare reference for the Travel Disruption Recovery Engine and a plan for building a useful local travel-cost estimator.

**Research date:** 1 November 2026  
**Currency:** INR (₹)  
**Coverage:** Mumbai and Navi Mumbai; some road tariffs are published for the wider Mumbai Metropolitan Region (MMR), which includes both.  
**Companion file:** [Mumbai-Navi-Mumbai-Fare-Rules.csv](Mumbai-Navi-Mumbai-Fare-Rules.csv)

## Important modelling point

Published fare tables are useful reference data, but they are not a large set of real journeys. They are not enough on their own to train a reliable machine-learning model. For regulated transit, the correct first step is usually a **fare calculator / route lookup**, not ML. ML is more useful for estimating ride-hailing quotes or predicting actual journey cost when there are enough observed trips and inputs such as distance, time, traffic, and demand.

## 1. Collected fare facts

| Mode | Public fare information found | What the app can do with it | Data quality / caveat |
|---|---|---|---|
| Auto-rickshaw (metered; MMR) | Revised from 1 Sep 2026: ₹27 minimum for the first 1.5 km; then ₹18.22/km. The Maharashtra Motor Vehicle Department lists revised auto and taxi tariff cards effective 1 Sep 2026. | Calculate an indicative metered fare from road distance, then add waiting/other charges only if verified. | Some meters may be awaiting recalibration until 30 Nov 2026; tariff-card calculation may differ from a displayed old meter during transition. Fare is not a ride-hailing quote. |
| Black-and-yellow taxi (metered; MMR) | Revised from 1 Sep 2026: ₹33 minimum for the first 1.5 km; then ₹21.90/km. | Calculate indicative meter fare from route distance. | Same meter recalibration transition. Distinguish kaali-peeli from app cab / cool cab. |
| BEST bus (Mumbai) | BMC Year Book 2025 fare table: ordinary adult fares at 5/10/15/20/25/30/35/40/45/50 km are ₹10/15/20/30/35/40/45/50/55/60. AC adult fares at those distances are ₹12/20/30/35/40/45/50/55/60/65. Beyond 50 km, add ₹5 per additional 5 km or part. | Use route distance and service type to return a fare-table estimate; ideally look up actual boarding/alighting stage in an official route fare table. | BMC source is an official 2025 year book. Verify fare table is still current before production; route-specific/toll adjustments may apply. |
| Mumbai Metro Line 1 (Versova–Ghatkopar) | Operator fare chart lists fares from ₹10 to ₹40. The published single-journey chart says effective 9 Jan 2015. | Exact station-pair fare lookup from operator matrix, with source/effective date shown. | Operator page is primary, but chart effective date is old. Recheck current fare before treating as current. Other Mumbai Metro lines have different operators and tariffs; don't apply Line 1 pricing across the network. |
| Navi Mumbai Metro Line 1 (CBD Belapur–Pendhar) | Public reports on the 2024 fare reduction say the end-to-end fare became ₹30; the line has 11 stations over 11.1 km. Current fare should be checked in the Mumbai One app or at the station. | Station-pair lookup once an authoritative current tariff matrix is obtained. | Current authoritative station-pair tariff table was not found in the reviewed sources. ₹30 is a reported end-to-end reference, not a complete fare matrix. |
| NMMT bus (Navi Mumbai) | NMMT BusTracker documentation shows a “Get Ticket Fare” feature: select route, source and destination, then get fare. The example in that guide is ₹9 but the guide is old (2019). | Pull or manually maintain current route/stop fare lookup; add ticket class and service type where exposed. | The fare calculator is route-based and the published example is stale. The live app/current fare table is needed to collect usable labels. |
| Mumbai suburban local train | Indian Railways confirms no fare change to suburban services in its Dec 2025 rationalization. The fare depends on station pair and class/product. | Exact station-pair lookup through the current railway ticketing fare source; treat pass fares separately from single journey. | A current complete Mumbai suburban single-ticket station-pair table was not verified in this research. Do not derive fares from distance alone without validating Railway fare rules. |
| App-based cabs (Uber/Ola, etc.) | Airport operator NMIA directs riders to the Uber app for current fare estimates and trip tracking. These prices are quote-based. | Use provider estimates or collect consented quote/receipt observations with origin, destination, time, vehicle type, and quote context. | Dynamic fare is not a stable published tariff. A public fare schedule is not a substitute for time-stamped quotes. |
| Flights departing Mumbai / Navi Mumbai | Airfare is itinerary-specific and changes with origin/destination airports, travel date, airline, cabin, stops, availability, and the time the quote is requested. Mumbai-area departure airports include BOM; NMIA is a separate airport and should be stored separately when flight operations/quotes are available. Amadeus exposes flight-offer search and a separate pricing step that rechecks current price and availability. | Store timestamped quotes for routes such as BOM → destination and, when supported, NMIA → destination. Include quote timestamp and departure date so the system can calculate days-to-departure. For a booked itinerary, show the traveler’s actual ticket price; do not substitute a new-sale quote for the booked fare. | This research did not find a free official historical airfare dataset. Live search results are snapshots, not historical fares or guaranteed booking prices. A model needs a permitted quote feed or regularly captured offers and must keep route/date/airline/cabin context. |

## 2. Current source links

- [Maharashtra Motor Vehicle Department — auto/taxi tariff card listing](https://transport.maharashtra.gov.in/Site/Common/ViewPdfList.aspx?Doctype=1d1f28f9-a4e5-4b09-ab8b-1d4576adca18) — lists revised taxi and auto tariff cards dated 1 Sep 2026.
- [Maharashtra MVD — auto-rickshaw tariff card PDF](https://transport.maharashtra.gov.in/Site/Upload/GR/Auto%20Rickshaw%20Tariff%20Card.pdf) — official tariff card; verify the document version shown on the department page.
- [BMC — English Year Book 2025 PDF](https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/Whats%20New/English%20Year%20Book%202025%20Portal.pdf) — BEST fare table is in the transport section, around PDF page 237 / extracted lines 4789–4822.
- [Mumbai Metro One — operator fare chart](https://www.reliancegroupindia.com/web/reliance-mumbai-metro/fares) — official operator page for Line 1; published chart has an old effective date, so refresh it before production use.
- [Navi Mumbai Metro fare reduction report](https://indianexpress.com/article/cities/mumbai/fares-navi-mumbai-belapur-pendhar-metro-rail-line-9552424/) — reports reduction of end-to-end fare to ₹30 effective September 2024; use only as a provisional reference until a current operator tariff is captured.
- [NMMT BusTracker user guide PDF](https://nmmtservice.infinium.management/UserGuide.pdf) — shows route/source/destination fare lookup flow; example fare is old and should not be reused as current pricing.
- [NMIA transport facilities](https://navimumbai.adaniairports.com/en/airport-facilities/transport) — names NMMT connections and directs passengers to Uber for current fare estimates.
- [Amadeus for Developers — API FAQ and booking flow](https://admin.developers.amadeus.com/self-service/apis-docs/guides/developer-guides/faq/) — documents Flight Offers Search, Flight Offers Price (to confirm current price/availability), and flight order APIs. Access and terms must be checked before collecting or using data.
- [Amadeus flight resources](https://github.com/amadeus4dev/developer-guides/blob/master/docs/resources/flights.md) — describes flight-offer search and pricing resources.
- [Indian Railways / PIB — fare rationalization](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2208532&lang=1&reg=3) — confirms no change to suburban fares in the Dec 2025 revision.
- [India Today — 1 Sep 2026 MMR auto/taxi rates](https://www.indiatoday.in/cities/mumbai/story/mumbai-auto-rickshaw-taxi-fares-revised-september-1-2984171-2026-09-01) — reports the numerical base and per-kilometre rates from the revised tariff cards. Prefer MVD tariff PDFs as the data authority.

## 3. Recommended app fare-estimation strategy

### Phase A: deterministic fares (first release)

Implement official or verified tariff rules for autos, taxis, BEST buses, and station-pair transit fares wherever the current fare table is available. Output a range or exact listed fare depending on the source. Keep separate values for:

- metered auto and black-and-yellow taxi;
- app-cab quote (dynamic);
- bus service class and concession type;
- local train single ticket, season pass, and class;
- each metro line/operator and ticket product.

Store source URL, valid-from date, retrieval date, geography, fare class, and confidence. This prevents old tariffs from silently appearing current.

### Phase B: collect local trip observations

For each local-ground trip/quote observation, collect with user consent or from a permitted partner data feed:

`origin_lat`, `origin_lon`, `destination_lat`, `destination_lon`, `road_distance_km`, `quoted_or_actual_fare_inr`, `mode`, `service_class`, `provider`, `request_timestamp`, `pickup_timestamp` (if actual), `traffic_duration_minutes`, `vehicle_type`, `surge_or_multiplier` (if provided), `tolls`, `waiting_or_extra_charges`, `source`, and `is_quote_or_paid_receipt`.

For each flight quote observation, collect from an authorized API/provider or a permitted, consented capture:

`origin_airport`, `destination_airport`, `quote_timestamp`, `departure_date`, `days_to_departure`, `airline`, `flight_number` (optional), `cabin`, `stops`, `departure_time`, `arrival_time`, `fare_brand_or_basis` (if supplied), `checked_baggage_included`, `refundability`, `currency`, `base_fare`, `taxes_fees`, `total_quote_price`, `source`, and `offer_expiry_or_recheck_status`.

For flights that are already booked, store a separate record for the ticket’s paid/issued fare and fare conditions. Do not treat a current search result as the original ticket price. Do not scrape or reuse provider data unless terms permit it. Avoid passenger identity and payment credentials. Separate quote, confirmed price check, and paid ticket as distinct observation types and targets.

### Phase C: ML only where it adds value

- **App cab:** supervised regression or quantile regression for estimated fare range, using route distance, pickup time/day, traffic, vehicle class, provider, and quote context. A quote API is preferable when available and permitted.
- **Flight fare:** first use live flight offers and reprice/recheck the selected offer through an authorized data provider. A separate fare model can estimate a price range for a specified route/date/airline/cabin and days-to-departure, but only after collecting repeated historical quote snapshots under a consistent query strategy. A one-time list of fares cannot support a useful prediction model.
- **Metered auto/taxi:** formula-based estimate plus uncertainty for detours/waiting; ML is not needed for the regulated base fare.
- **Bus/train/metro:** fare lookup by route/stops, distance stage, class, and fare product; ML is not suitable for published fixed tariffs.
- **Multimodal journey:** compare total door-to-door cost by adding fares for each leg, walking/transfer costs, and any ride-hailing segment.

Show an estimate interval (for example, “expected range”) and date/source. Do not show false precision or a guaranteed fare.

## 4. Proposed training-data targets and evaluation

For dynamic cab estimation, predict `paid_fare_inr` if receipts/actual trip records are available; otherwise predict `provider_quoted_fare_inr` and label it as a quote model. Split train/test by time and preferably by route area, so nearly identical repeats do not leak into both sets. Track MAE and median absolute percentage error by mode, time band, and area. Compare the ML result against a simple distance-based baseline before using the model in the app.

For fixed transit fares, evaluate lookup accuracy against the current official/operator fare table rather than an ML score.

## 5. Data files

- [Fare rules and collected reference values CSV](Mumbai-Navi-Mumbai-Fare-Rules.csv): compact seed/reference rows with validity and source caveats.
- A future training file should contain one row per quote or completed journey, not one row per fare rule. The public information collected so far does **not** include enough historical journey/airfare observations to train a trustworthy ML fare predictor.
