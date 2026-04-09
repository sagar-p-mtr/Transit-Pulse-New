from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.db.database import get_db
from app.ml.crowd_model import crowd_detector
from app.models.crowd_data import CrowdData
from app.models.user import User
from app.services.crowd_service import occupancy_label


router = APIRouter(prefix="/api/ml", tags=["ml"])


@router.post("/predict-crowd")
async def predict_crowd(
    file: UploadFile = File(...),
    bus_id: int = Form(...),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    content = await file.read()
    occupancy = crowd_detector.predict_occupancy(content)

    record = CrowdData(bus_id=bus_id, occupancy_percent=occupancy, timestamp=datetime.now(timezone.utc))
    db.add(record)
    db.commit()

    return {
        "bus_id": bus_id,
        "occupancy_percent": occupancy,
        "crowd_label": occupancy_label(occupancy),
        "timestamp": record.timestamp,
    }
