from datetime import datetime, timezone
import math
from sqlalchemy.orm import Session

from app.models.bus import Bus
from app.models.crowd_data import CrowdData
from app.models.live_location import LiveLocation
from app.models.route import Route
from app.models.stop import Stop


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    radius_km = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2) ** 2
    )
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return radius_km * c


def _estimate_eta_minutes(
    bus_lat: float,
    bus_lng: float,
    stop_lat: float,
    stop_lng: float,
    *,
    min_minutes: int,
    max_minutes: int,
) -> int:
    # Use a conservative city-bus average speed and fixed buffer for traffic/signals.
    distance_km = _haversine_km(bus_lat, bus_lng, stop_lat, stop_lng)
    avg_speed_kmh = 18.0
    raw_minutes = int((distance_km / avg_speed_kmh) * 60) + 2
    return max(min_minutes, min(max_minutes, raw_minutes))


def _get_route_stops(db: Session, route_id: int) -> list[Stop]:
    return db.query(Stop).filter(Stop.route_id == route_id).order_by(Stop.sequence.asc()).all()


def build_live_payload(db: Session, bus_id: int) -> dict | None:
    bus = db.query(Bus).filter(Bus.id == bus_id).first()
    if not bus:
        return None

    route = db.query(Route).filter(Route.id == bus.route_id).first()
    if not route:
        return None

    location = (
        db.query(LiveLocation)
        .filter(LiveLocation.bus_id == bus.id)
        .order_by(LiveLocation.updated_at.desc())
        .first()
    )
    if not location:
        return None

    latest_crowd = (
        db.query(CrowdData)
        .filter(CrowdData.bus_id == bus.id)
        .order_by(CrowdData.timestamp.desc())
        .first()
    )

    stops = _get_route_stops(db, route.id)
    current_stop_name = stops[0].stop_name if stops else "Unknown"
    upcoming = [s.stop_name for s in stops[1:4]] if len(stops) > 1 else []

    eta_next = 5
    eta_destination = 25
    if len(stops) >= 2:
        eta_next = _estimate_eta_minutes(
            location.latitude,
            location.longitude,
            stops[1].latitude,
            stops[1].longitude,
            min_minutes=3,
            max_minutes=20,
        )
        eta_destination = _estimate_eta_minutes(
            location.latitude,
            location.longitude,
            stops[-1].latitude,
            stops[-1].longitude,
            min_minutes=8,
            max_minutes=60,
        )

    return {
        "bus_id": bus.id,
        "route_id": route.id,
        "bus_number": bus.bus_number,
        "route_code": route.route_code,
        "status": bus.status,
        "latitude": location.latitude,
        "longitude": location.longitude,
        "current_stop": current_stop_name,
        "upcoming_stops": upcoming,
        "eta_next_stop_min": eta_next,
        "eta_destination_min": eta_destination,
        "occupancy_percent": round(latest_crowd.occupancy_percent if latest_crowd else 32.0, 2),
        "timestamp": (location.updated_at or datetime.now(timezone.utc)).isoformat(),
    }


def get_route_live_payload(db: Session, route_id: int) -> dict:
    route = db.query(Route).filter(Route.id == route_id).first()
    if not route:
        return {"route_id": route_id, "route_code": "Unknown", "buses": []}

    buses = db.query(Bus).filter(Bus.route_id == route_id).all()
    payloads = [build_live_payload(db, bus.id) for bus in buses]
    payloads = [payload for payload in payloads if payload]
    return {"route_id": route.id, "route_code": route.route_code, "buses": payloads}


def get_all_live_payload(db: Session) -> dict:
    buses = db.query(Bus).all()
    payloads = [build_live_payload(db, bus.id) for bus in buses]
    payloads = [payload for payload in payloads if payload]
    return {"buses": payloads, "count": len(payloads)}
