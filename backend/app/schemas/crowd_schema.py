from datetime import datetime
from pydantic import BaseModel


class CrowdPredictionResponse(BaseModel):
    bus_id: int
    occupancy_percent: float
    crowd_label: str
    timestamp: datetime


class CrowdTrendPoint(BaseModel):
    timestamp: datetime
    occupancy_percent: float


class CrowdForecastPoint(BaseModel):
    hour: str
    predicted_occupancy_percent: float
