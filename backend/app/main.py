import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.database import ensure_indexes, ping_database
from app.config.settings import settings
from app.routes.auth_routes import router as auth_router
from app.routes.expense_routes import router as expense_router
from app.routes.goal_routes import router as goal_router
from app.routes.ocr_routes import router as ocr_router
from app.routes.planner_routes import router as planner_router
from app.routes.recurring_routes import router as recurring_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if ping_database():
        ensure_indexes()
        logger.info("Connected to MongoDB and indexes are ensured.")
    else:
        logger.warning("MongoDB ping failed. API is running but database requests may fail.")
    yield


app = FastAPI(
    title="FinSight AI Backend",
    description="Expense tracking and AI-powered insights API.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.parsed_cors_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(expense_router)
app.include_router(recurring_router)
app.include_router(goal_router)
app.include_router(planner_router)
app.include_router(ocr_router)
app.include_router(auth_router)


@app.get("/")
def root() -> dict[str, str]:
    return {"message": "FinSight AI backend is running."}


@app.get("/health")
def health() -> dict[str, str | bool]:
    return {
        "status": "ok",
        "database_connected": ping_database(),
        "llm_enabled": bool(settings.groq_api_key),
        "llm_model": settings.groq_model,
    }
