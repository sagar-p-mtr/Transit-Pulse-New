from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.database import Base


class Route(Base):
    __tablename__ = "routes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    route_code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    start_stop: Mapped[str] = mapped_column(String(120), nullable=False)
    end_stop: Mapped[str] = mapped_column(String(120), nullable=False)

    buses = relationship("Bus", back_populates="route")
    stops = relationship("Stop", back_populates="route")
