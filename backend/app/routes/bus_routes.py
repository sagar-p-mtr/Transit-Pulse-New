from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.db.database import get_db
from app.models.bus import Bus
from app.models.route import Route
from app.models.stop import Stop
from app.models.user import User


router = APIRouter(prefix="/api/buses", tags=["buses"])


@router.get("/search/{bus_number}")
def search_bus(bus_number: str, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    bus = db.query(Bus).filter(Bus.bus_number == bus_number).first()
    if not bus:
        raise HTTPException(status_code=404, detail="Bus not found")
    route = db.query(Route).filter(Route.id == bus.route_id).first()
    return {
        "bus_id": bus.id,
        "bus_number": bus.bus_number,
        "route_code": route.route_code if route else "Unknown",
        "status": bus.status,
    }


@router.get("/{bus_id}/current-stop")
def current_stop(bus_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    bus = db.query(Bus).filter(Bus.id == bus_id).first()
    if not bus:
        raise HTTPException(status_code=404, detail="Bus not found")

    stop = db.query(Stop).filter(Stop.route_id == bus.route_id).order_by(Stop.sequence.asc()).first()
    return {"bus_id": bus_id, "current_stop": stop.stop_name if stop else "Unknown"}


@router.get("/{bus_id}/upcoming-stops")
def upcoming_stops(bus_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    bus = db.query(Bus).filter(Bus.id == bus_id).first()
    if not bus:
        raise HTTPException(status_code=404, detail="Bus not found")

    stops = db.query(Stop).filter(Stop.route_id == bus.route_id).order_by(Stop.sequence.asc()).all()
    names = [stop.stop_name for stop in stops[1:6]] if len(stops) > 1 else []
    return {"bus_id": bus_id, "upcoming_stops": names}
