from __future__ import annotations

from random import Random
from sqlalchemy.orm import Session

from app.models.bus import Bus
from app.models.crowd_data import CrowdData
from app.models.live_location import LiveLocation
from app.models.route import Route
from app.models.stop import Stop


ROUTE_TEMPLATES = [
    {
        "route_code": "500A",
        "start_stop": "Majestic",
        "end_stop": "Electronic City",
        "stops": [
            ("Majestic", 12.9763470, 77.5711460),
            ("Lalbagh", 12.9507430, 77.5847770),
            ("BTM Layout", 12.9165750, 77.6101160),
            ("Electronic City", 12.8399340, 77.6770320),
        ],
    },
    {
        "route_code": "335E",
        "start_stop": "Silk Board",
        "end_stop": "Whitefield",
        "stops": [
            ("Silk Board", 12.9174760, 77.6228440),
            ("Marathahalli", 12.9591720, 77.6974180),
            ("Whitefield", 12.9698190, 77.7500460),
        ],
    },
    {
        "route_code": "201",
        "start_stop": "Banashankari",
        "end_stop": "Yeshwanthpur",
        "stops": [
            ("Banashankari", 12.9254530, 77.5467570),
            ("Jayanagar", 12.9309290, 77.5832590),
            ("Rajajinagar", 12.9916420, 77.5557420),
            ("Yeshwanthpur", 13.0221410, 77.5512830),
        ],
    },
    {
        "route_code": "210",
        "start_stop": "Jayanagar",
        "end_stop": "KR Market",
        "stops": [
            ("Jayanagar", 12.9309290, 77.5832590),
            ("Lalbagh", 12.9507430, 77.5847770),
            ("KR Market", 12.9627000, 77.5755000),
        ],
    },
    {
        "route_code": "500D",
        "start_stop": "Hebbal",
        "end_stop": "Electronic City",
        "stops": [
            ("Hebbal", 13.0355420, 77.5915770),
            ("Mekhri Circle", 13.0116000, 77.5932000),
            ("Majestic", 12.9763470, 77.5711460),
            ("BTM Layout", 12.9165750, 77.6101160),
            ("Electronic City", 12.8399340, 77.6770320),
        ],
    },
    {
        "route_code": "215",
        "start_stop": "Kengeri",
        "end_stop": "Shivajinagar",
        "stops": [
            ("Kengeri", 12.9170000, 77.4900000),
            ("Mysore Road", 12.9536000, 77.5333000),
            ("Majestic", 12.9763470, 77.5711460),
            ("Shivajinagar", 12.9830000, 77.6070000),
        ],
    },
    {
        "route_code": "300A",
        "start_stop": "KR Puram",
        "end_stop": "Electronic City",
        "stops": [
            ("KR Puram", 13.0099000, 77.6954000),
            ("Indiranagar", 12.9719000, 77.6411000),
            ("Silk Board", 12.9174760, 77.6228440),
            ("Electronic City", 12.8399340, 77.6770320),
        ],
    },
    {
        "route_code": "401",
        "start_stop": "Airport",
        "end_stop": "Majestic",
        "stops": [
            ("Airport", 13.1984000, 77.7066000),
            ("Hebbal", 13.0355420, 77.5915770),
            ("Mekhri Circle", 13.0116000, 77.5932000),
            ("Majestic", 12.9763470, 77.5711460),
        ],
    },
    {
        "route_code": "402",
        "start_stop": "MG Road",
        "end_stop": "Whitefield",
        "stops": [
            ("MG Road", 12.9750000, 77.6050000),
            ("Indiranagar", 12.9719000, 77.6411000),
            ("Marathahalli", 12.9591720, 77.6974180),
            ("Whitefield", 12.9698190, 77.7500460),
        ],
    },
    {
        "route_code": "403",
        "start_stop": "Bannerghatta",
        "end_stop": "HSR Layout",
        "stops": [
            ("Bannerghatta", 12.8157000, 77.5778000),
            ("JP Nagar", 12.9157000, 77.5865000),
            ("BTM Layout", 12.9165750, 77.6101160),
            ("HSR Layout", 12.9141000, 77.6408000),
        ],
    },
    {
        "route_code": "510A",
        "start_stop": "Attur Layout",
        "end_stop": "NES Office",
        "stops": [
            ("Attur Layout", 13.0942000, 77.5185000),
            ("Yeshwanthpur", 13.0221410, 77.5512830),
            ("NES Office", 13.0189000, 77.5541000),
        ],
    },
]


def ensure_demo_routes(db: Session) -> list[Route]:
    routes: list[Route] = []
    for template in ROUTE_TEMPLATES:
        route = db.query(Route).filter(Route.route_code == template["route_code"]).first()
        if not route:
            route = Route(
                route_code=template["route_code"],
                start_stop=template["start_stop"],
                end_stop=template["end_stop"],
            )
            db.add(route)
            db.flush()

        if not route.stops:
            for sequence, (stop_name, latitude, longitude) in enumerate(template["stops"], start=1):
                db.add(
                    Stop(
                        route_id=route.id,
                        stop_name=stop_name,
                        sequence=sequence,
                        latitude=latitude,
                        longitude=longitude,
                    )
                )

        routes.append(route)

    db.commit()
    return routes


def ensure_demo_fleet(db: Session, min_buses: int = 20) -> None:
    routes = ensure_demo_routes(db)
    if not routes:
        return

    rng = Random(42)
    route_cycle = [route.id for route in routes]

    bus_count = db.query(Bus).count()

    for i in range(bus_count + 1, min_buses + 1):
        route_id = route_cycle[(i - 1) % len(route_cycle)]
        bus = Bus(
            bus_number=f"KA-01-TP-{1000 + i}",
            status="On Time" if i % 4 else "Slight Delay",
            route_id=route_id,
        )
        db.add(bus)
        db.flush()

        lat = 12.90 + rng.random() * 0.12
        lng = 77.55 + rng.random() * 0.15
        db.add(
            LiveLocation(
                bus_id=bus.id,
                latitude=lat,
                longitude=lng,
                speed_kmh=20.0 + rng.random() * 25.0,
            )
        )
        db.add(
            CrowdData(
                bus_id=bus.id,
                occupancy_percent=20.0 + rng.random() * 70.0,
            )
        )

    all_buses = db.query(Bus).order_by(Bus.id.asc()).all()
    for index, bus in enumerate(all_buses):
        bus.route_id = route_cycle[index % len(route_cycle)]
        db.add(bus)

    db.commit()
