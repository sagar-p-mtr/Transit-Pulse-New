from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.services.geocoding_service import reverse_geocode
from app.services.live_tracking_service import build_live_payload, get_all_live_payload, get_route_live_payload
from app.services.llm_service import ask_llm_bus_guru


router = APIRouter(prefix="/api/live-tracking", tags=["live-tracking"])


class GuruAskRequest(BaseModel):
    question: str
    route_cards: list[dict] = Field(default_factory=list)
    user_address: str | None = None


@router.get("/{bus_id}/live")
def live_tracking_by_bus(
    bus_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    payload = build_live_payload(db, bus_id)
    if not payload:
        raise HTTPException(status_code=404, detail="Bus live data not found")
    return payload


@router.get("/route/{route_id}/live")
def live_tracking_by_route(
    route_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return get_route_live_payload(db, route_id)


@router.get("/live/all")
def live_tracking_all(
    db: Session = Depends(get_db),
):
    return get_all_live_payload(db)


@router.get("/reverse-geocode")
async def reverse_geocode_endpoint(
    lat: float = Query(...),
    lng: float = Query(...),
    _: User = Depends(get_current_user),
):
    address = await reverse_geocode(lat, lng)
    return {"address": address}


@router.post("/guru/ask")
async def ask_bus_guru(
    payload: GuruAskRequest,
    _: User = Depends(get_current_user),
):
    answer = await ask_llm_bus_guru(
        question=payload.question,
        route_cards=payload.route_cards,
        user_address=payload.user_address,
    )
    if not answer:
        raise HTTPException(status_code=503, detail="LLM service unavailable")
    return {"answer": answer, "source": "llm"}
