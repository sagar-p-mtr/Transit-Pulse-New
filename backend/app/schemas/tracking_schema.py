from datetime import datetime
from pydantic import BaseModel


class LiveLocationResponse(BaseModel):
    bus_id: int
    bus_number: str
    route_code: str
    status: str
    latitude: float
    longitude: float
    current_stop: str
    upcoming_stops: list[str]
    eta_next_stop_min: int
    eta_destination_min: int
    occupancy_percent: float
    timestamp: datetime


class RouteLiveResponse(BaseModel):
    route_id: int
    route_code: str
    buses: list[LiveLocationResponse]
