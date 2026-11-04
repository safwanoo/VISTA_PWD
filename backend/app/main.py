from fastapi import FastAPI

from app.api.routes.roboflow import router as roboflow_router

app = FastAPI(
    title="VISTA API",
    description="API for the VISTA Progressive Web App.",
    version="0.1.0",
)

app.include_router(roboflow_router)


@app.get("/api/health", tags=["health"])
def health_check() -> dict[str, str]:
    """Report whether the development API is running."""
    return {"status": "ok", "service": "vista-api"}
