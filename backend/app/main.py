from fastapi import FastAPI

app = FastAPI(
    title="VISTA API",
    description="API for the VISTA Progressive Web App.",
    version="0.1.0",
)


@app.get("/api/health", tags=["health"])
def health_check() -> dict[str, str]:
    """Report whether the development API is running."""
    return {"status": "ok", "service": "vista-api"}
