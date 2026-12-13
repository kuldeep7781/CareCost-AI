from __future__ import annotations

import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = Path(os.getenv("MODEL_PATH", ROOT / "models" / "cost_prediction_model.pkl"))
METADATA_PATH = Path(os.getenv("MODEL_METADATA_PATH", ROOT / "models" / "model_metadata.json"))
LOG_PATH = Path(os.getenv("PREDICTION_LOG_PATH", ROOT / "logs" / "predictions.jsonl"))

FEATURES = [
    "planned_stay_days", "planned_procedures", "planned_investigations",
    "age_band", "treatment_category", "complexity", "region", "insurance_category",
]
_model = None
_metadata: dict[str, Any] = {}


def load_model() -> None:
    global _model, _metadata
    if not MODEL_PATH.is_file():
        raise FileNotFoundError(f"Model artifact not found: {MODEL_PATH}")
    _model = joblib.load(MODEL_PATH)
    if METADATA_PATH.is_file():
        try:
            value = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
            _metadata = value if isinstance(value, dict) else {}
        except (OSError, json.JSONDecodeError):
            _metadata = {}


def model_info() -> dict[str, Any]:
    if _model is None:
        load_model()
    return {
        "model_name": _metadata.get("selected_model", "CareCost regression pipeline"),
        "model_version": str(
            _metadata.get("model_version")
            or _metadata.get("created_at_utc")
            or "unversioned"
        ),
        "sklearn_version_trained": _metadata.get("sklearn_version"),
        "python_version_trained": _metadata.get("python_version"),
        "features": FEATURES,
    }


def predict_episode_cost(payload: dict[str, Any]) -> dict[str, Any]:
    if _model is None:
        load_model()
    row = {key: payload[key] for key in FEATURES}
    prediction = float(_model.predict(pd.DataFrame([row], columns=FEATURES))[0])
    if not pd.notna(prediction) or prediction < 0:
        raise ValueError("The model returned an invalid prediction.")

    info = model_info()
    prediction_id = str(uuid.uuid4())
    timestamp = datetime.now(timezone.utc).isoformat()
    result = {
        "prediction_id": prediction_id,
        "predicted_cost": round(prediction, 2),
        "model": info["model_name"],
        "model_name": info["model_name"],
        "model_version": info["model_version"],
        "created_at": timestamp,
        "disclaimer": "Educational estimate from synthetic data; not for real billing or clinical decisions.",
    }
    record = {**result, "features": row}
    try:
        LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
        with LOG_PATH.open("a", encoding="utf-8") as stream:
            stream.write(json.dumps(record, ensure_ascii=False) + "\n")
    except OSError:
        # Do not fail a prediction because a local audit log is unavailable.
        pass
    return result


def model_is_loaded() -> bool:
    return _model is not None
