"""
CareCost Insights model-training pipeline.

Run from the project root:
    python src/train_model.py

Optional:
    python src/train_model.py --data data/episodes.csv --cv 5

The script:
- validates the input schema and values
- creates a single hold-out test set
- compares four regression algorithms using cross-validation on training data
- selects the model with the lowest mean CV MAE
- evaluates the selected model once on the untouched test set
- saves the complete preprocessing + estimator pipeline

All data is synthetic and intended for educational experimentation only.
"""

import argparse
import json
import platform
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    ExtraTreesRegressor,
    GradientBoostingRegressor,
    RandomForestRegressor,
)
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score,
)
from sklearn.model_selection import KFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA_PATH = PROJECT_ROOT / "data" / "episodes.csv"
MODEL_DIR = PROJECT_ROOT / "models"
REPORT_DIR = PROJECT_ROOT / "reports"

TARGET = "actual_episode_cost"
ID_COLUMN = "episode_id"

CATEGORICAL_FEATURES = [
    "age_band",
    "treatment_category",
    "complexity",
    "region",
    "insurance_category",
]
NUMERICAL_FEATURES = [
    "planned_stay_days",
    "planned_procedures",
    "planned_investigations",
]
FEATURES = NUMERICAL_FEATURES + CATEGORICAL_FEATURES

ALLOWED_VALUES = {
    "age_band": {"18-30", "31-45", "46-60", "60+"},
    "treatment_category": {
        "Oncology", "Cardiology", "Orthopedics", "General Surgery"
    },
    "complexity": {"Low", "Medium", "High"},
    "region": {"Central", "North", "South", "West"},
    "insurance_category": {"Private", "Public", "Self-Pay"},
}


def validate_dataset(df: pd.DataFrame) -> None:
    required = [ID_COLUMN, *FEATURES, TARGET]
    missing_columns = sorted(set(required) - set(df.columns))
    if missing_columns:
        raise ValueError(f"Dataset is missing required columns: {missing_columns}")

    if df.empty:
        raise ValueError("Dataset is empty.")

    if df[ID_COLUMN].isna().any() or df[ID_COLUMN].duplicated().any():
        raise ValueError("episode_id must be present and unique.")

    if df[TARGET].isna().any():
        raise ValueError(f"{TARGET} contains missing values.")

    df[TARGET] = pd.to_numeric(df[TARGET], errors="coerce")
    if df[TARGET].isna().any() or not np.isfinite(df[TARGET]).all():
        raise ValueError(f"{TARGET} must contain finite numeric values.")
    if (df[TARGET] <= 0).any():
        raise ValueError(f"{TARGET} must contain positive costs.")

    for column, allowed in ALLOWED_VALUES.items():
        unexpected = set(df[column].dropna().unique()) - allowed
        if unexpected:
            raise ValueError(
                f"Unexpected values in {column}: {sorted(unexpected)}"
            )

    for column, minimum, maximum in [
        ("planned_stay_days", 1, 30),
        ("planned_procedures", 0, 20),
        ("planned_investigations", 1, 30),
    ]:
        values = pd.to_numeric(df[column], errors="coerce")
        if values.isna().any() or not values.between(minimum, maximum).all():
            raise ValueError(
                f"{column} must be numeric and between {minimum} and {maximum}."
            )


def build_preprocessor() -> ColumnTransformer:
    numeric_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
    ])

    categorical_pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="most_frequent")),
        ("onehot", OneHotEncoder(handle_unknown="ignore")),
    ])

    return ColumnTransformer([
        ("numeric", numeric_pipeline, NUMERICAL_FEATURES),
        ("categorical", categorical_pipeline, CATEGORICAL_FEATURES),
    ])


def build_models() -> dict:
    return {
        "Linear Regression": LinearRegression(),
        "Random Forest": RandomForestRegressor(
            n_estimators=200,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
        ),
        "Extra Trees": ExtraTreesRegressor(
            n_estimators=200,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
        ),
        "Gradient Boosting": GradientBoostingRegressor(
            n_estimators=150,
            learning_rate=0.05,
            max_depth=3,
            loss="huber",
            random_state=42,
        ),
    }


def main():
    parser = argparse.ArgumentParser(
        description="Train and evaluate CareCost regression models."
    )
    parser.add_argument("--data", default=str(DEFAULT_DATA_PATH))
    parser.add_argument("--cv", type=int, default=5)
    parser.add_argument("--test-size", type=float, default=0.20)
    args = parser.parse_args()

    if args.cv < 2:
        raise ValueError("--cv must be at least 2.")
    if not 0.10 <= args.test_size <= 0.40:
        raise ValueError("--test-size must be between 0.10 and 0.40.")

    data_path = Path(args.data)
    if not data_path.is_absolute():
        data_path = PROJECT_ROOT / data_path
    if not data_path.exists():
        raise FileNotFoundError(f"Dataset not found: {data_path}")

    df = pd.read_csv(data_path)
    validate_dataset(df)

    X = df[FEATURES].copy()
    y = df[TARGET].astype(float).copy()

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=args.test_size,
        random_state=42,
    )

    cv = KFold(n_splits=args.cv, shuffle=True, random_state=42)
    scoring = {
        "mae": "neg_mean_absolute_error",
        "rmse": "neg_root_mean_squared_error",
        "r2": "r2",
    }

    model_results = []
    trained_pipelines = {}

    print("\nCARE COST INSIGHTS — MODEL COMPARISON")
    print("=" * 58)
    print(f"Dataset: {data_path}")
    print(f"Rows: {len(df):,} | Training: {len(X_train):,} | Test: {len(X_test):,}")
    print(f"Cross-validation folds: {args.cv}")

    for model_name, estimator in build_models().items():
        pipeline = Pipeline([
            ("preprocessor", build_preprocessor()),
            ("model", estimator),
        ])

        print(f"\nEvaluating {model_name}...")
        cv_result = cross_validate(
            pipeline,
            X_train,
            y_train,
            cv=cv,
            scoring=scoring,
            n_jobs=1,
            return_train_score=False,
        )

        mean_cv_mae = float(-np.mean(cv_result["test_mae"]))
        std_cv_mae = float(np.std(-cv_result["test_mae"]))
        mean_cv_rmse = float(-np.mean(cv_result["test_rmse"]))
        mean_cv_r2 = float(np.mean(cv_result["test_r2"]))

        # Fit a fresh pipeline on the full training partition.
        pipeline.fit(X_train, y_train)
        trained_pipelines[model_name] = pipeline

        model_results.append({
            "model": model_name,
            "cv_mae_mean": mean_cv_mae,
            "cv_mae_std": std_cv_mae,
            "cv_rmse_mean": mean_cv_rmse,
            "cv_r2_mean": mean_cv_r2,
        })

        print(
            f"CV MAE: INR {mean_cv_mae:,.2f} "
            f"(std {std_cv_mae:,.2f}) | "
            f"CV RMSE: INR {mean_cv_rmse:,.2f} | "
            f"CV R2: {mean_cv_r2:.4f}"
        )

    comparison = pd.DataFrame(model_results).sort_values(
        "cv_mae_mean", ascending=True
    )
    best_name = str(comparison.iloc[0]["model"])
    best_pipeline = trained_pipelines[best_name]

    # The hold-out test partition is used only after model selection.
    test_predictions = best_pipeline.predict(X_test)
    test_mae = float(mean_absolute_error(y_test, test_predictions))
    test_rmse = float(np.sqrt(mean_squared_error(y_test, test_predictions)))
    test_r2 = float(r2_score(y_test, test_predictions))

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)

    model_path = MODEL_DIR / "cost_prediction_model.pkl"
    joblib.dump(best_pipeline, model_path)

    comparison_path = REPORT_DIR / "model_comparison.csv"
    comparison.to_csv(comparison_path, index=False)

    evaluation = {
        "project": "CareCost Insights",
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "selected_model": best_name,
        "selection_metric": "lowest mean cross-validation MAE",
        "dataset_path": str(data_path),
        "dataset_rows": int(len(df)),
        "training_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "cv_folds": int(args.cv),
        "test_metrics": {
            "mae_inr": round(test_mae, 2),
            "rmse_inr": round(test_rmse, 2),
            "r2": round(test_r2, 5),
        },
        "features": FEATURES,
        "target": TARGET,
        "sklearn_version": sklearn.__version__,
        "python_version": platform.python_version(),
        "model_artifact": str(model_path.relative_to(PROJECT_ROOT)),
        "synthetic_data_disclaimer": (
            "Metrics describe performance on synthetic educational data, "
            "not real hospital costs or clinical outcomes."
        ),
    }

    metadata_path = MODEL_DIR / "model_metadata.json"
    metadata_path.write_text(json.dumps(evaluation, indent=2), encoding="utf-8")

    print("\n" + "=" * 58)
    print(f"SELECTED MODEL: {best_name}")
    print(f"Hold-out MAE:  INR {test_mae:,.2f}")
    print(f"Hold-out RMSE: INR {test_rmse:,.2f}")
    print(f"Hold-out R2:   {test_r2:.5f}")
    print(f"\nSaved model: {model_path}")
    print(f"Saved comparison: {comparison_path}")
    print(f"Saved metadata: {metadata_path}")
    print("\nTraining completed.")
    print("Reminder: test metrics are for synthetic data only.")


if __name__ == "__main__":
    main()
