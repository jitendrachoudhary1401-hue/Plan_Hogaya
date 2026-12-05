import hashlib
import secrets
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.providers.models import Provider, ProviderCapability, ProviderRequest

VALID_CATEGORIES = ("flight", "train", "cab", "hotel", "bus", "activity")

DEFAULT_PROVIDERS = [
    {
        "code": "amadeus-sandbox",
        "name": "Amadeus NDC Sandbox",
        "category": "flight",
        "mode": "sandbox",
        "supports_search": True,
        "supports_hold": True,
        "supports_modify": True,
        "supports_cancel": True,
        "supports_cab_reallocation": False,
        "metadata": {"adapter": "AmadeusSandboxAdapter", "sla_ms": 140, "region": "ap-south-1"},
    },
    {
        "code": "irctc-sandbox",
        "name": "IRCTC Rail Partner Sandbox",
        "category": "train",
        "mode": "sandbox",
        "supports_search": True,
        "supports_hold": False,
        "supports_modify": True,
        "supports_cancel": True,
        "supports_cab_reallocation": False,
        "metadata": {"adapter": "RailPartnerSandboxAdapter", "sla_ms": 195, "region": "in-central"},
    },
    {
        "code": "uber-mobility-sandbox",
        "name": "Uber & Regional Mobility Sandbox",
        "category": "cab",
        "mode": "sandbox",
        "supports_search": True,
        "supports_hold": True,
        "supports_modify": True,
        "supports_cancel": True,
        "supports_cab_reallocation": True,
        "metadata": {"adapter": "MobilitySandboxAdapter", "sla_ms": 85, "grace_wait_minutes": 45},
    },
    {
        "code": "hotelbeds-sandbox",
        "name": "Hotelbeds Stay Sandbox",
        "category": "hotel",
        "mode": "sandbox",
        "supports_search": True,
        "supports_hold": True,
        "supports_modify": True,
        "supports_cancel": True,
        "supports_cab_reallocation": False,
        "metadata": {"adapter": "HotelSandboxAdapter", "sla_ms": 160, "late_hold_supported": True},
    },
    {
        "code": "redbus-sandbox",
        "name": "Intercity Coach Sandbox",
        "category": "bus",
        "mode": "sandbox",
        "supports_search": True,
        "supports_hold": False,
        "supports_modify": False,
        "supports_cancel": True,
        "supports_cab_reallocation": False,
        "metadata": {"adapter": "CoachSandboxAdapter", "sla_ms": 130},
    },
    {
        "code": "viator-sandbox",
        "name": "Experiences & Meetings Sandbox",
        "category": "activity",
        "mode": "sandbox",
        "supports_search": True,
        "supports_hold": True,
        "supports_modify": True,
        "supports_cancel": True,
        "supports_cab_reallocation": False,
        "metadata": {"adapter": "ActivitySandboxAdapter", "sla_ms": 110},
    },
    {
        "code": "razorpay-sandbox",
        "name": "Razorpay Payment Gateway Sandbox",
        "category": "payment",
        "mode": "sandbox",
        "supports_search": False,
        "supports_hold": True,
        "supports_modify": False,
        "supports_cancel": True,
        "supports_cab_reallocation": False,
        "metadata": {"adapter": "PaymentSandboxAdapter", "sla_ms": 95, "currencies": ["INR", "USD"]},
    },
]

CITY_CODES = {
    "delhi": "DEL",
    "new delhi": "DEL",
    "mumbai": "BOM",
    "pune": "PNQ",
    "bengaluru": "BLR",
    "bangalore": "BLR",
    "hyderabad": "HYD",
    "goa": "GOI",
    "jaipur": "JAI",
    "chennai": "MAA",
    "kolkata": "CCU",
    "ahmedabad": "AMD",
    "dubai": "DXB",
    "singapore": "SIN",
    "london": "LHR",
}


def city_to_code(city: str) -> str:
    cleaned = city.strip()
    if len(cleaned) == 3 and cleaned.isalpha():
        return cleaned.upper()
    return CITY_CODES.get(cleaned.lower(), cleaned[:3].upper())


def ensure_standard_providers(db: Session) -> Dict[str, Provider]:
    existing = {p.code: p for p in db.query(Provider).all()}
    created = False
    for spec in DEFAULT_PROVIDERS:
        if spec["code"] in existing:
            continue
        provider = Provider(
            code=spec["code"],
            name=spec["name"],
            category=spec["category"],
            mode=spec["mode"],
            is_active=True,
        )
        db.add(provider)
        db.flush()
        cap = ProviderCapability(
            provider_id=provider.id,
            supports_search=spec["supports_search"],
            supports_hold=spec["supports_hold"],
            supports_modify=spec["supports_modify"],
            supports_cancel=spec["supports_cancel"],
            supports_cab_reallocation=spec["supports_cab_reallocation"],
            metadata_json=spec["metadata"],
        )
        db.add(cap)
        existing[spec["code"]] = provider
        created = True
    if created:
        db.flush()
    return existing


def _make_utc(travel_date: date, hour_ist: int, minute_ist: int, day_offset: int = 0) -> datetime:
    ist_dt = datetime(
        travel_date.year, travel_date.month, travel_date.day, hour_ist, minute_ist, tzinfo=timezone(timedelta(hours=5, minutes=30))
    ) + timedelta(days=day_offset)
    return ist_dt.astimezone(timezone.utc)


def _offer_id(category: str, idx: int, origin_code: str, dest_code: str, travel_date: date) -> str:
    raw = f"{category}:{idx}:{origin_code}:{dest_code}:{travel_date.isoformat()}"
    return f"ofr_{hashlib.sha1(raw.encode()).hexdigest()[:12]}"


def _build_fare(base_minor: int, tax_rate: float = 0.12, fee_minor: int = 19900) -> Dict[str, Any]:
    taxes_minor = int(round(base_minor * tax_rate))
    total_minor = base_minor + taxes_minor + fee_minor
    return {
        "base_minor": base_minor,
        "taxes_minor": taxes_minor,
        "service_fee_minor": fee_minor,
        "total_minor": total_minor,
        "currency": "INR",
    }


def _generate_category_offers(
    *,
    category: str,
    origin: str,
    destination: str,
    travel_date: date,
    guests: int,
) -> List[Dict[str, Any]]:
    o_code = city_to_code(origin)
    d_code = city_to_code(destination)
    o_name = origin.strip().title()
    d_name = destination.strip().title()

    if category == "flight":
        templates = [
            ("Air India", "AI", "AI-805", 7, 15, 130, "Flexi Saver", "Economy", 540000 * guests, True, 94, 0, "Free change up to 2h before departure; 85% refund"),
            ("IndiGo", "6E", "6E-612", 10, 30, 135, "Corporate Flex", "Economy", 485000 * guests, True, 91, 0, "Flat INR 750 modification fee; refundable credit"),
            ("Air India", "AI", "AI-887", 14, 20, 135, "Business Classic", "Business", 1290000 * guests, True, 96, 0, "100% refundable & unlimited free reschedule"),
            ("Akasa Air", "QP", "QP-1124", 18, 45, 140, "Saver", "Economy", 412000 * guests, False, 87, 0, "Non-refundable; paid reschedule INR 2,250"),
        ]
        offers = []
        for idx, (airline, code, fnum, h, m, dur, brand, cabin, base, ref, rel, stops, pol) in enumerate(templates):
            dep = _make_utc(travel_date, h, m)
            arr = dep + timedelta(minutes=dur)
            fare = _build_fare(base, 0.12, 24900)
            offers.append(
                {
                    "offer_id": _offer_id(category, idx, o_code, d_code, travel_date),
                    "category": "flight",
                    "provider_code": "amadeus-sandbox",
                    "provider_name": "Amadeus NDC Sandbox",
                    "provenance": "SANDBOX",
                    "title": f"{airline} {fnum} · {o_code} → {d_code}",
                    "subtitle": f"{brand} · {cabin} · Non-stop",
                    "carrier_name": airline,
                    "carrier_code": code,
                    "service_number": fnum,
                    "origin_name": o_name,
                    "origin_code": o_code,
                    "destination_name": d_name,
                    "destination_code": d_code,
                    "departure_utc": dep.isoformat(),
                    "arrival_utc": arr.isoformat(),
                    "local_timezone": "Asia/Kolkata",
                    "duration_minutes": dur,
                    "stops": stops,
                    "refundable": ref,
                    "reliability_score": rel,
                    "fare_breakdown": fare,
                    "cancellation_policy": {"refundable": ref, "summary": pol, "free_change_window_hours": 2 if ref else 0},
                    "details": {
                        "airline_code": code,
                        "flight_number": fnum,
                        "origin_iata": o_code,
                        "destination_iata": d_code,
                        "cabin_class": cabin,
                        "fare_brand": brand,
                        "baggage_allowance": {"cabin_kg": 7, "checkin_kg": 25 if cabin == "Business" else 15},
                    },
                }
            )
        return offers

    if category == "train":
        templates = [
            ("Vande Bharat Express", "22223", 6, 40, 195, "Executive Chair Car (EC)", "GN", 224000 * guests, True, 95, "Full refund minus INR 240 clerkage up to 4h prior"),
            ("Deccan Queen Superfast", "12123", 17, 10, 200, "AC Chair Car (CC)", "GN", 96000 * guests, True, 92, "Standard IRCTC Tatkal/General cancellation slab"),
            ("Rajdhani Express", "12952", 16, 25, 215, "2A AC Tier", "GN", 184000 * guests, True, 94, "Refundable up to chart preparation"),
        ]
        offers = []
        for idx, (name, num, h, m, dur, cls, quota, base, ref, rel, pol) in enumerate(templates):
            dep = _make_utc(travel_date, h, m)
            arr = dep + timedelta(minutes=dur)
            fare = _build_fare(base, 0.05, 4900)
            offers.append(
                {
                    "offer_id": _offer_id(category, idx, o_code, d_code, travel_date),
                    "category": "train",
                    "provider_code": "irctc-sandbox",
                    "provider_name": "IRCTC Rail Partner Sandbox",
                    "provenance": "SANDBOX",
                    "title": f"{name} ({num}) · {o_code} → {d_code}",
                    "subtitle": f"{cls} · Quota {quota}",
                    "carrier_name": "Indian Railways",
                    "carrier_code": "IR",
                    "service_number": num,
                    "origin_name": f"{o_name} Central",
                    "origin_code": f"{o_code}T",
                    "destination_name": f"{d_name} Jn",
                    "destination_code": f"{d_code}J",
                    "departure_utc": dep.isoformat(),
                    "arrival_utc": arr.isoformat(),
                    "local_timezone": "Asia/Kolkata",
                    "duration_minutes": dur,
                    "stops": 0,
                    "refundable": ref,
                    "reliability_score": rel,
                    "fare_breakdown": fare,
                    "cancellation_policy": {"refundable": ref, "summary": pol, "free_change_window_hours": 4},
                    "details": {
                        "train_number": num,
                        "train_name": name,
                        "boarding_station_code": f"{o_code}T",
                        "alighting_station_code": f"{d_code}J",
                        "travel_class": cls,
                        "quota": quota,
                    },
                }
            )
        return offers

    if category == "cab":
        templates = [
            ("Executive Sedan (Dzire / City)", "Airport Express Transfer", 10, 15, 45, 165000, True, 96, True, "45m flight-delay grace wait + automatic slot reallocation eligible"),
            ("Premium Electric SUV (BYD Atto)", "Chauffeur Priority Transfer", 10, 15, 45, 245000, True, 98, True, "60m grace wait + guaranteed replacement vehicle"),
            ("Intercity Cruiser (Innova Crysta)", "Point-to-Point Direct", 11, 0, 195, 420000, True, 93, False, "Free cancel up to 2h prior; wait surcharge after 30m"),
        ]
        offers = []
        for idx, (veh, sub, h, m, dur, base, ref, rel, realloc, pol) in enumerate(templates):
            dep = _make_utc(travel_date, h, m)
            arr = dep + timedelta(minutes=dur)
            fare = _build_fare(base, 0.05, 5900)
            offers.append(
                {
                    "offer_id": _offer_id(category, idx, o_code, d_code, travel_date),
                    "category": "cab",
                    "provider_code": "uber-mobility-sandbox",
                    "provider_name": "Uber & Regional Mobility Sandbox",
                    "provenance": "SANDBOX",
                    "title": f"{veh} · {o_name} → {d_name}",
                    "subtitle": sub,
                    "carrier_name": "Plan_Hogaya Mobility Partner",
                    "carrier_code": "MOB",
                    "service_number": f"CAB-{101 + idx}",
                    "origin_name": f"{o_name} Airport / Terminal",
                    "origin_code": o_code,
                    "destination_name": f"{d_name} City Center",
                    "destination_code": d_code,
                    "departure_utc": dep.isoformat(),
                    "arrival_utc": arr.isoformat(),
                    "local_timezone": "Asia/Kolkata",
                    "duration_minutes": dur,
                    "stops": 0,
                    "refundable": ref,
                    "reliability_score": rel,
                    "fare_breakdown": fare,
                    "cancellation_policy": {"refundable": ref, "summary": pol, "free_change_window_hours": 1},
                    "details": {
                        "vehicle_category": veh,
                        "pickup_address": f"{o_name} Terminal T2 Arrival Gate",
                        "dropoff_address": f"{d_name} Business District",
                        "grace_wait_minutes": 45 if realloc else 30,
                        "slot_reallocation_eligible": realloc,
                    },
                }
            )
        return offers

    if category == "hotel":
        templates = [
            ("Taj Lands End", "Bandra West, Sea View", 15, 0, 1200, "Luxury Deluxe King", "Breakfast Included", 1450000, True, 97, "Free cancellation up to 24h; late arrival hold until 23:30 IST"),
            ("Trident Bandra Kurla", "BKC Financial Hub", 14, 0, 1260, "Premier Corporate Suite", "Room + Breakfast", 1180000, True, 95, "Free date shift on verified airline delay"),
            ("Bloom Boutique Express", "Transit Hub", 13, 0, 1320, "Smart Executive Queen", "Room Only", 560000, False, 89, "Non-refundable saver rate"),
        ]
        offers = []
        for idx, (prop, area, h, m, dur, room, meal, base, ref, rel, pol) in enumerate(templates):
            dep = _make_utc(travel_date, h, m)
            arr = _make_utc(travel_date, 11, 0, day_offset=1)
            fare = _build_fare(base, 0.18, 0)
            offers.append(
                {
                    "offer_id": _offer_id(category, idx, o_code, d_code, travel_date),
                    "category": "hotel",
                    "provider_code": "hotelbeds-sandbox",
                    "provider_name": "Hotelbeds Stay Sandbox",
                    "provenance": "SANDBOX",
                    "title": f"{prop} · {d_name}",
                    "subtitle": f"{area} · {room} ({meal})",
                    "carrier_name": prop,
                    "carrier_code": "HTL",
                    "service_number": f"HTL-{500 + idx}",
                    "origin_name": d_name,
                    "origin_code": d_code,
                    "destination_name": area,
                    "destination_code": d_code,
                    "departure_utc": dep.isoformat(),
                    "arrival_utc": arr.isoformat(),
                    "local_timezone": "Asia/Kolkata",
                    "duration_minutes": dur,
                    "stops": 0,
                    "refundable": ref,
                    "reliability_score": rel,
                    "fare_breakdown": fare,
                    "cancellation_policy": {"refundable": ref, "summary": pol, "free_change_window_hours": 24 if ref else 0},
                    "details": {
                        "property_name": prop,
                        "city": d_name,
                        "check_in_date": travel_date.isoformat(),
                        "check_out_date": (travel_date + timedelta(days=1)).isoformat(),
                        "room_type": room,
                        "meal_plan": meal,
                    },
                }
            )
        return offers

    if category == "bus":
        templates = [
            ("Shivneri Volvo 9600 AC", "MSRTC-901", 8, 30, 210, "AC Multi-Axle Seater", 68000 * guests, True, 90, "75% refund up to 4h before boarding"),
            ("IntrCity SmartBus Sleeper", "IC-442", 22, 15, 225, "AC Sleeper Berth", 95000 * guests, True, 92, "Free reschedule 6h prior"),
        ]
        offers = []
        for idx, (op, rnum, h, m, dur, seat, base, ref, rel, pol) in enumerate(templates):
            dep = _make_utc(travel_date, h, m)
            arr = dep + timedelta(minutes=dur)
            fare = _build_fare(base, 0.05, 3900)
            offers.append(
                {
                    "offer_id": _offer_id(category, idx, o_code, d_code, travel_date),
                    "category": "bus",
                    "provider_code": "redbus-sandbox",
                    "provider_name": "Intercity Coach Sandbox",
                    "provenance": "SANDBOX",
                    "title": f"{op} · {o_name} → {d_name}",
                    "subtitle": f"{seat} · Route {rnum}",
                    "carrier_name": op,
                    "carrier_code": "BUS",
                    "service_number": rnum,
                    "origin_name": f"{o_name} Expressway Hub",
                    "origin_code": o_code,
                    "destination_name": f"{d_name} Terminal",
                    "destination_code": d_code,
                    "departure_utc": dep.isoformat(),
                    "arrival_utc": arr.isoformat(),
                    "local_timezone": "Asia/Kolkata",
                    "duration_minutes": dur,
                    "stops": 1,
                    "refundable": ref,
                    "reliability_score": rel,
                    "fare_breakdown": fare,
                    "cancellation_policy": {"refundable": ref, "summary": pol, "free_change_window_hours": 4},
                    "details": {
                        "operator_name": op,
                        "route_number": rnum,
                        "boarding_point": f"{o_name} Expressway Hub",
                        "dropping_point": f"{d_name} Wakad / Central",
                        "seat_type": seat,
                    },
                }
            )
        return offers

    # activity / business meeting / curated experience
    templates = [
        ("Executive Boardroom & Summit Pass", "Conference / Meeting", 19, 0, 90, 350000 * guests, True, 96, "Reschedulable window if inbound flight is delayed"),
        ("Private Heritage Harbour & City Tour", "Curated Experience", 16, 30, 120, 420000 * guests, True, 94, "Free reschedule up to 3h before start"),
    ]
    offers = []
    for idx, (venue, atype, h, m, dur, base, ref, rel, pol) in enumerate(templates):
        dep = _make_utc(travel_date, h, m)
        arr = dep + timedelta(minutes=dur)
        fare = _build_fare(base, 0.18, 0)
        offers.append(
            {
                "offer_id": _offer_id(category, idx, o_code, d_code, travel_date),
                "category": "activity",
                "provider_code": "viator-sandbox",
                "provider_name": "Experiences & Meetings Sandbox",
                "provenance": "SANDBOX",
                "title": f"{venue} · {d_name}",
                "subtitle": f"{atype} · {dur} mins",
                "carrier_name": "Plan_Hogaya Concierge",
                "carrier_code": "ACT",
                "service_number": f"ACT-{301 + idx}",
                "origin_name": d_name,
                "origin_code": d_code,
                "destination_name": f"{d_name} Venue",
                "destination_code": d_code,
                "departure_utc": dep.isoformat(),
                "arrival_utc": arr.isoformat(),
                "local_timezone": "Asia/Kolkata",
                "duration_minutes": dur,
                "stops": 0,
                "refundable": ref,
                "reliability_score": rel,
                "fare_breakdown": fare,
                "cancellation_policy": {"refundable": ref, "summary": pol, "free_change_window_hours": 3},
                "details": {
                    "venue_name": venue,
                    "activity_type": atype,
                    "party_size": guests,
                },
            }
        )
    return offers


def search_offers(
    db: Session,
    *,
    category: str,
    origin: str,
    destination: str,
    travel_date: date,
    guests: int = 1,
    cabin_or_class: Optional[str] = None,
    refundable_only: bool = False,
    max_price_minor: Optional[int] = None,
    sort_by: str = "recommended",
) -> dict:
    if category not in VALID_CATEGORIES:
        raise ApiError(422, "INVALID_SEARCH_CATEGORY", f"Category must be one of {VALID_CATEGORIES}.")

    providers = ensure_standard_providers(db)
    offers = _generate_category_offers(
        category=category,
        origin=origin,
        destination=destination,
        travel_date=travel_date,
        guests=guests,
    )

    if cabin_or_class:
        q = cabin_or_class.lower()
        offers = [o for o in offers if q in o["subtitle"].lower() or q in str(o["details"]).lower()]
    if refundable_only:
        offers = [o for o in offers if o["refundable"]]
    if max_price_minor is not None:
        offers = [o for o in offers if o["fare_breakdown"]["total_minor"] <= max_price_minor]

    if sort_by == "price_asc":
        offers.sort(key=lambda o: o["fare_breakdown"]["total_minor"])
    elif sort_by == "duration_asc":
        offers.sort(key=lambda o: o["duration_minutes"])
    elif sort_by == "reliability_desc":
        offers.sort(key=lambda o: -o["reliability_score"])
    else:
        offers.sort(key=lambda o: (-o["reliability_score"], o["fare_breakdown"]["total_minor"]))

    provider = next((p for p in providers.values() if p.category == category), None)
    if provider:
        db.add(
            ProviderRequest(
                provider_id=provider.id,
                correlation_id=f"srch_{secrets.token_hex(4)}",
                operation=f"search.{category}",
                request_summary={"origin": origin, "destination": destination, "date": travel_date.isoformat()},
                response_status=200,
                latency_ms=112,
            )
        )
        db.commit()

    return {
        "category": category,
        "provenance": "SANDBOX",
        "provenance_notice": "Sandbox provider inventory for demonstration and verification—not live GDS/IRCTC inventory.",
        "count": len(offers),
        "offers": offers,
    }


def execute_sandbox_provider_operation(
    db: Session,
    *,
    provider_code: Optional[str],
    category: str,
    operation: str,
    payload: Dict[str, Any],
) -> tuple[Optional[ProviderRequest], str]:
    providers = ensure_standard_providers(db)
    provider = providers.get(provider_code or "")
    if not provider:
        provider = next((p for p in providers.values() if p.category == category), None)

    req_row: Optional[ProviderRequest] = None
    if provider:
        req_row = ProviderRequest(
            provider_id=provider.id,
            correlation_id=f"prov_{secrets.token_hex(5)}",
            operation=operation,
            request_summary=payload,
            response_status=200,
            latency_ms=145,
        )
        db.add(req_row)
        db.flush()

    confirmation_ref = f"SBX-{secrets.token_hex(3).upper()}"
    return req_row, confirmation_ref
