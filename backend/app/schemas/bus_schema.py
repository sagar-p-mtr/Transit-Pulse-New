from pydantic import BaseModel


class BusSearchResponse(BaseModel):
    bus_id: int
    bus_number: str
    route_code: str
    status: str


class CurrentStopResponse(BaseModel):
    bus_id: int
    current_stop: str


class UpcomingStopsResponse(BaseModel):
    bus_id: int
    upcoming_stops: list[str]
