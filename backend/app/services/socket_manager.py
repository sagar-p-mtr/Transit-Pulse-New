import asyncio
from datetime import datetime, timezone
from random import uniform

import socketio
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.database import SessionLocal
from app.models.bus import Bus
from app.models.crowd_data import CrowdData
from app.models.live_location import LiveLocation
from app.services.live_tracking_service import build_live_payload


settings = get_settings()
sio = socketio.AsyncServer(async_mode="asgi", cors_allowed_origins=settings.socket_io_cors_origins_list)


@sio.event
async def connect(sid, environ, auth):
    return True


@sio.event
async def join_bus_room(sid, data):
    bus_id = data.get("bus_id")
    if bus_id:
        await sio.enter_room(sid, f"bus:{bus_id}")


@sio.event
async def join_route_room(sid, data):
    route_id = data.get("route_id")
    if route_id:
        await sio.enter_room(sid, f"route:{route_id}")


async def broadcast_live_update(bus_id: int, payload: dict):
    await sio.emit("bus_update", payload, room=f"bus:{bus_id}")
    await sio.emit("route_update", payload, room=f"route:{payload['route_id']}")


async def run_tracking_simulator():
    while True:
        db: Session = SessionLocal()
        try:
            buses = db.query(Bus).all()
            for bus in buses:
                latest = (
                    db.query(LiveLocation)
                    .filter(LiveLocation.bus_id == bus.id)
                    .order_by(LiveLocation.updated_at.desc())
                    .first()
                )
                if not latest:
                    continue
                latest.latitude += uniform(-0.0009, 0.0009)
                latest.longitude += uniform(-0.0009, 0.0009)
                latest.speed_kmh = max(8.0, latest.speed_kmh + uniform(-2.0, 2.0))
                latest.updated_at = datetime.now(timezone.utc)
                db.add(latest)

                crowd_record = (
                    db.query(CrowdData)
                    .filter(CrowdData.bus_id == bus.id)
                    .order_by(CrowdData.timestamp.desc())
                    .first()
                )
                if crowd_record:
                    crowd_record.occupancy_percent = min(
                        100.0,
                        max(5.0, crowd_record.occupancy_percent + uniform(-6.5, 6.5)),
                    )
                    crowd_record.timestamp = datetime.now(timezone.utc)
                    db.add(crowd_record)
                else:
                    db.add(
                        CrowdData(
                            bus_id=bus.id,
                            occupancy_percent=min(100.0, max(5.0, 25.0 + uniform(-10.0, 25.0))),
                            timestamp=datetime.now(timezone.utc),
                        )
                    )

                db.commit()
                db.refresh(latest)

                payload = build_live_payload(db, bus.id)
                if payload:
                    await broadcast_live_update(bus.id, payload)
        finally:
            db.close()

        await asyncio.sleep(5)
