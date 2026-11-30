from __future__ import annotations

import csv
import math
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.config import settings


def load_fare_rules(csv_path: Optional[str] = None) -> List[Dict[str, Any]]:
    path = Path(csv_path or settings.fare_rules_csv_path)
    if not path.exists():
        return []
    rows: List[Dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        for row in reader:
            rows.append(dict(row))
    return rows


def estimate_mumbai_fare(
    mode: str,
    distance_km: Optional[float] = None,
    origin_station: Optional[str] = None,
    destination_station: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Deterministic fare calculator grounded in Mumbai-Navi-Mumbai-Fare-Rules.csv
    and 08-Mumbai-Navi-Mumbai-Transport-Fare-Research.md.
    """
    rules = load_fare_rules()
    if mode == "auto_rickshaw":
        dist = distance_km or 10.0
        if dist <= 1.5:
            fare = 27.0
        else:
            fare = 27.0 + (dist - 1.5) * 18.22
        rounded = round(fare)
        return {
            "mode": mode,
            "area": "Mumbai Metropolitan Region (MMR)",
            "currency": "INR",
            "estimated_min_inr": max(27, rounded - 5),
            "estimated_max_inr": rounded + 25,
            "formula_estimate_inr": round(fare, 2),
            "confidence": "high",
            "is_fixed_tariff": True,
            "valid_from": "2026-09-01",
            "source_url": "https://transport.maharashtra.gov.in/Site/Upload/GR/Auto%20Rickshaw%20Tariff%20Card.pdf",
            "caveats": [
                "₹27 minimum for first 1.5 km, then ₹18.22/km (revised 1 Sep 2026).",
                "Some meters may still be transitioning recalibration through 30 Nov 2026; waiting charges excluded.",
            ],
        }

    if mode == "black_yellow_taxi":
        dist = distance_km or 10.0
        if dist <= 1.5:
            fare = 33.0
        else:
            fare = 33.0 + (dist - 1.5) * 21.90
        rounded = round(fare)
        return {
            "mode": mode,
            "area": "Mumbai Metropolitan Region (MMR)",
            "currency": "INR",
            "estimated_min_inr": max(33, rounded - 5),
            "estimated_max_inr": rounded + 35,
            "formula_estimate_inr": round(fare, 2),
            "confidence": "high",
            "is_fixed_tariff": True,
            "valid_from": "2026-09-01",
            "source_url": "https://transport.maharashtra.gov.in/Site/Common/ViewPdfList.aspx?Doctype=1d1f28f9-a4e5-4b09-ab8b-1d4576adca18",
            "caveats": [
                "₹33 minimum for first 1.5 km, then ₹21.90/km (revised 1 Sep 2026).",
                "Applies to metered kaali-peeli taxis, not app-based cabs or cool cabs.",
            ],
        }

    if mode in ("BEST_non_ac", "BEST_ac"):
        dist = distance_km or 10.0
        is_ac = mode == "BEST_ac"
        table = (
            [(5, 12), (10, 20), (15, 30), (20, 35), (25, 40), (30, 45), (35, 50), (40, 55), (45, 60), (50, 65)]
            if is_ac
            else [(5, 10), (10, 15), (15, 20), (20, 30), (25, 35), (30, 40), (35, 45), (40, 50), (45, 55), (50, 60)]
        )
        fare = None
        for limit_km, stage_fare in table:
            if dist <= limit_km:
                fare = stage_fare
                break
        if fare is None:
            extra_blocks = math.ceil((dist - 50.0) / 5.0)
            fare = table[-1][1] + extra_blocks * 5
        return {
            "mode": mode,
            "area": "Mumbai",
            "currency": "INR",
            "estimated_min_inr": fare,
            "estimated_max_inr": fare,
            "formula_estimate_inr": float(fare),
            "confidence": "medium",
            "is_fixed_tariff": True,
            "valid_from": "2025-05-09",
            "source_url": "https://www.mcgm.gov.in/irj/go/km/docs/documents/HomePage%20Data/Whats%20New/English%20Year%20Book%202025%20Portal.pdf",
            "caveats": [
                "Derived from BMC Year Book 2025 BEST distance stage table; verify current route/toll adjustments before production ticketing.",
            ],
        }

    if mode == "mumbai_metro_line_1":
        return {
            "mode": mode,
            "area": "Mumbai (Versova - Ghatkopar)",
            "currency": "INR",
            "estimated_min_inr": 10,
            "estimated_max_inr": 40,
            "formula_estimate_inr": None,
            "confidence": "medium",
            "is_fixed_tariff": True,
            "valid_from": "2015-01-09",
            "source_url": "https://www.reliancegroupindia.com/web/reliance-mumbai-metro/fares",
            "caveats": [
                f"Station-pair range ₹10-₹40 for {origin_station or 'origin'} to {destination_station or 'destination'}.",
                "Published operator chart effective date is 2015-01-09; reverify current fare table.",
            ],
        }

    if mode == "navi_mumbai_metro_line_1":
        return {
            "mode": mode,
            "area": "Navi Mumbai (CBD Belapur - Pendhar)",
            "currency": "INR",
            "estimated_min_inr": 10,
            "estimated_max_inr": 30,
            "formula_estimate_inr": 30.0,
            "confidence": "low",
            "is_fixed_tariff": True,
            "valid_from": "2024-09-07",
            "source_url": "https://indianexpress.com/article/cities/mumbai/fares-navi-mumbai-belapur-pendhar-metro-rail-line-9552424/",
            "caveats": [
                "Reported end-to-end cap ₹30 (Sep 2024); full station-pair matrix not available in current dataset.",
            ],
        }

    # Dynamic or lookup-missing modes preserve uncertainty per 08-Mumbai-Navi-Mumbai-Transport-Fare-Research.md
    matching = [r for r in rules if r.get("mode") == mode]
    source_url = matching[0]["source_url"] if matching else None
    notes = matching[0]["notes"] if matching else "Requires live operator or quote API lookup."
    return {
        "mode": mode,
        "area": "Mumbai and Navi Mumbai",
        "currency": "INR",
        "estimated_min_inr": None,
        "estimated_max_inr": None,
        "formula_estimate_inr": None,
        "confidence": "low",
        "is_fixed_tariff": False,
        "valid_from": None,
        "source_url": source_url,
        "caveats": [
            "Needs verification: dynamic or station-pair quote unavailable without live provider feed.",
            notes,
        ],
    }
