from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.db.database import get_db
from app.models.user import User
from app.services.crowd_service import crowd_forecast_for_route, crowd_trends_for_route, latest_crowd_prediction


router = APIRouter(prefix="/api/crowd", tags=["crowd"])


@router.get("/predict")
def predict(bus_id: int = Query(...), db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    prediction = latest_crowd_prediction(db, bus_id)
    if not prediction:
        raise HTTPException(status_code=404, detail="No crowd data found")
    return prediction


@router.get("/forecast/{route_id}")
def forecast(route_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return {"route_id": route_id, "forecast": crowd_forecast_for_route(db, route_id)}


@router.get("/trends/{route_id}")
def trends(route_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return {"route_id": route_id, "trends": crowd_trends_for_route(db, route_id)}
