import httpx
from app.config import get_settings


settings = get_settings()


async def reverse_geocode(latitude: float, longitude: float) -> str:
    if not settings.google_maps_api_key.startswith("replace_"):
        url = "https://maps.googleapis.com/maps/api/geocode/json"
        params = {
            "latlng": f"{latitude},{longitude}",
            "key": settings.google_maps_api_key,
        }
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            data = response.json()
            results = data.get("results", [])
            if results:
                return results[0].get("formatted_address", "Unknown Location")
    return "Google API key not configured"
