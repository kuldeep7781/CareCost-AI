
import os
import uuid

from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timezone

import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import Literal

from src.services.prediction_service import predict_episode_cost
from src.services.monitoring_service import calculate_cost_deviation


app = FastAPI(
    title="CareCost Insights API",
    description="Healthcare Episode Cost Prediction API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

MONITORING_FILE = "data/monitoring.csv"


# Input validation
class EpisodeInput(BaseModel):
    age_band: Literal["18-30", "31-45", "46-60", "60+"]

    treatment_category: Literal[
        "Oncology", "Cardiology", "Orthopedics", "General Surgery"
    ]

    complexity: Literal["Low", "Medium", "High"]

    region: Literal["Central", "North", "South", "West"]

    planned_stay_days: int = Field(ge=1, le=30)
    planned_procedures: int = Field(ge=0, le=20)
    planned_investigations: int = Field(ge=1, le=30)

    insurance_category: Literal[
        "Private", "Public", "Self-Pay"
    ]


class EpisodeRecord(BaseModel):
    episode: EpisodeInput
    predicted_cost: float = Field(gt=0)
    actual_cost: float = Field(gt=0)


# Health check
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "CareCost Insights"
    }


# Predict cost
@app.post("/predict")
def predict_cost(episode: EpisodeInput):

    try:
        input_data = episode.model_dump()

        prediction = predict_episode_cost(input_data)

        return {
            "predicted_cost": prediction,
            "currency": "INR",
            "model": "Linear Regression",
            "disclaimer": "Synthetic-data educational prototype"
        }

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Prediction failed"
        )


# Save episode and monitor cost
@app.post("/episodes")
def save_episode(record: EpisodeRecord):

    try:
        result = calculate_cost_deviation(
            record.predicted_cost,
            record.actual_cost
        )

        result.update(record.episode.model_dump())

        result["episode_id"] = str(uuid.uuid4())[:8]

        result["recorded_at"] = datetime.now(
            timezone.utc
        ).isoformat()

        new_record = pd.DataFrame([result])

        if os.path.exists(MONITORING_FILE):
            existing = pd.read_csv(MONITORING_FILE)

            updated = pd.concat(
                [existing, new_record],
                ignore_index=True
            )
        else:
            updated = new_record

        updated.to_csv(MONITORING_FILE, index=False)

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# Get all saved episodes
@app.get("/episodes")
def get_episodes():

    if not os.path.exists(MONITORING_FILE):
        return []

    df = pd.read_csv(MONITORING_FILE)

    return df.to_dict(orient="records")


# Dashboard analytics
@app.get("/analytics")
def get_analytics():

    if not os.path.exists(MONITORING_FILE):
        return {
            "total_episodes": 0,
            "average_predicted_cost": 0,
            "average_actual_cost": 0,
            "over_budget_count": 0
        }

    df = pd.read_csv(MONITORING_FILE)

    return {
        "total_episodes": int(len(df)),
        "average_predicted_cost": round(
            float(df["predicted_cost"].mean()), 2
        ),
        "average_actual_cost": round(
            float(df["actual_cost"].mean()), 2
        ),
        "over_budget_count": int(
            (df["status"] == "Over Budget").sum()
        )
    }
