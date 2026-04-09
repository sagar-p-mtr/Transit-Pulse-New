import asyncio

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from socketio import ASGIApp

from app.config import get_settings
from app.db.database import Base, SessionLocal, engine
from app.models import bus, crowd_data, live_location, route, stop, user  # noqa: F401
from app.routes.auth_routes import router as auth_router
from app.routes.bus_routes import router as bus_router
from app.routes.crowd_routes import router as crowd_router
from app.routes.live_tracking_routes import router as live_tracking_router
from app.routes.ml_routes import router as ml_router
from app.services.demo_seed_service import ensure_demo_fleet
from app.services.socket_manager import run_tracking_simulator, sio


settings = get_settings()
api = FastAPI(title="Transit Pulse API", version="1.0.0")

api.add_middleware(
    CORSMiddleware,
    allow_origins=settings.socket_io_cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@api.on_event("startup")
async def startup_event():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_demo_fleet(db, min_buses=60)
    finally:
        db.close()
    asyncio.create_task(run_tracking_simulator())


@api.get("/api/health")
def health():
    return {"status": "ok"}


api.include_router(auth_router)
api.include_router(live_tracking_router)
api.include_router(crowd_router)
api.include_router(bus_router)
api.include_router(ml_router)

app = ASGIApp(sio, other_asgi_app=api)
