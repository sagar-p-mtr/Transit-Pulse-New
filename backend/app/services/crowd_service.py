from datetime import datetime, timedelta, timezone
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.bus import Bus
from app.models.crowd_data import CrowdData
from app.models.route import Route


def occupancy_label(value: float) -> str:
    if value < 35:
        return "Low"
    if value < 70:
        return "Medium"
    return "High"


def latest_crowd_prediction(db: Session, bus_id: int) -> dict | None:
    record = (
        db.query(CrowdData)
        .filter(CrowdData.bus_id == bus_id)
        .order_by(CrowdData.timestamp.desc())
        .first()
    )
    if not record:
        return None

    return {
        "bus_id": bus_id,
        "occupancy_percent": round(record.occupancy_percent, 2),
        "crowd_label": occupancy_label(record.occupancy_percent),
        "timestamp": record.timestamp,
    }


def crowd_trends_for_route(db: Session, route_id: int) -> list[dict]:
    rows = (
        db.query(CrowdData.timestamp, func.avg(CrowdData.occupancy_percent).label("occupancy"))
        .join(Bus, Bus.id == CrowdData.bus_id)
        .filter(Bus.route_id == route_id)
        .group_by(CrowdData.timestamp)
        .order_by(CrowdData.timestamp.asc())
        .limit(20)
        .all()
    )
    return [
        {
            "timestamp": row.timestamp,
            "occupancy_percent": round(float(row.occupancy), 2),
        }
        for row in rows
    ]


def crowd_forecast_for_route(db: Session, route_id: int) -> list[dict]:
    route_exists = db.query(Route).filter(Route.id == route_id).first()
    if not route_exists:
        return []

    base = 42.0
    recent = crowd_trends_for_route(db, route_id)
    if recent:
        base = recent[-1]["occupancy_percent"]

    points = []
    now = datetime.now(timezone.utc)
    for i in range(1, 7):
        drift = ((i % 3) - 1) * 4.2
        projected = min(100.0, max(5.0, base + drift))
        points.append(
            {
                "hour": (now + timedelta(hours=i)).strftime("%H:00"),
                "predicted_occupancy_percent": round(projected, 2),
            }
        )
    return points
