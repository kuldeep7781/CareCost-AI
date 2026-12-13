from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from src.services.prediction_service import (
    load_model, model_info, model_is_loaded, predict_episode_cost,
)


class EpisodeInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    age_band: Literal["18-30", "31-45", "46-60", "60+"]
    treatment_category: Literal["Oncology", "Cardiology", "Orthopedics", "General Surgery"]
    complexity: Literal["Low", "Medium", "High"]
    region: Literal["Central", "North", "South", "West"]
    planned_stay_days: int = Field(ge=1, le=15)
    planned_procedures: int = Field(ge=0, le=5)
    planned_investigations: int = Field(ge=1, le=9)
    insurance_category: Literal["Private", "Public", "Self-Pay"]


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_model()
    yield


app = FastAPI(
    title="CareCost Insights ML API",
    version="1.0.0",
    description="Synthetic-data treatment episode cost prediction service.",
    lifespan=lifespan,
)


@app.get("/health")
def health():
    return {
        "status": "healthy" if model_is_loaded() else "degraded",
        "service": "carecost-ml-api",
        "model_loaded": model_is_loaded(),
    }


@app.get("/model/info")
def get_model_info():
    try:
        return model_info()
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Model metadata unavailable.") from exc


@app.post("/predict")
def predict(payload: EpisodeInput):
    try:
        return predict_episode_cost(payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail="Prediction failed. Check ML API logs.") from exc
