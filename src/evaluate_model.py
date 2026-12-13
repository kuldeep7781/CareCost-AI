"""
CareCost Insights — model evaluation and explainability.

Run from project root AFTER running src/train_model.py:
    python src/evaluate_model.py

Optional:
    python src/evaluate_model.py --data data/episodes.csv --sample-size 5000

Outputs:
    reports/evaluation_metrics.json
    reports/test_predictions.csv
    reports/actual_vs_predicted.png
    reports/residuals_vs_predicted.png
    reports/residual_distribution.png
    reports/permutation_feature_importance.csv
    reports/permutation_feature_importance.png

Important:
- Recreates the same deterministic 80/20 hold-out split used by train_model.py.
- Uses the saved complete sklearn Pipeline.
- Permutation importance is calculated on a sample for reasonable runtime.
- All results describe synthetic educational data only.
"""

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn
from sklearn.inspection import permutation_importance
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA = PROJECT_ROOT / "data" / "episodes.csv"
MODEL_PATH = PROJECT_ROOT / "models" / "cost_prediction_model.pkl"
REPORT_DIR = PROJECT_ROOT / "reports"

TARGET = "actual_episode_cost"
FEATURES = [
    "planned_stay_days",
    "planned_procedures",
    "planned_investigations",
    "age_band",
    "treatment_category",
    "complexity",
    "region",
    "insurance_category",
]


def main():
    parser = argparse.ArgumentParser(description="Evaluate CareCost trained model.")
    parser.add_argument("--data", default=str(DEFAULT_DATA))
    parser.add_argument("--sample-size", type=int, default=5000)
    args = parser.parse_args()

    data_path = Path(args.data)
    if not data_path.is_absolute():
        data_path = PROJECT_ROOT / data_path

    if not data_path.exists():
        raise FileNotFoundError(f"Dataset not found: {data_path}")
    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Model not found: {MODEL_PATH}. Run python src/train_model.py first."
        )

    df = pd.read_csv(data_path)
    required = FEATURES + [TARGET]
    missing = sorted(set(required) - set(df.columns))
    if missing:
        raise ValueError(f"Dataset is missing columns: {missing}")
    if df.empty or df[TARGET].isna().any():
        raise ValueError("Dataset is empty or target contains missing values.")

    X = df[FEATURES].copy()
    y = pd.to_numeric(df[TARGET], errors="raise").astype(float)

    _, X_test, _, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42
    )

    model = joblib.load(MODEL_PATH)
    predictions = np.asarray(model.predict(X_test), dtype=float)
    residuals = y_test.to_numpy() - predictions

    mae = float(mean_absolute_error(y_test, predictions))
    rmse = float(np.sqrt(mean_squared_error(y_test, predictions)))
    r2 = float(r2_score(y_test, predictions))
    mean_error = float(np.mean(residuals))
    median_absolute_error = float(np.median(np.abs(residuals)))

    REPORT_DIR.mkdir(parents=True, exist_ok=True)

    prediction_frame = pd.DataFrame({
        "actual_cost": y_test.to_numpy(),
        "predicted_cost": predictions,
        "residual_actual_minus_predicted": residuals,
        "absolute_error": np.abs(residuals),
        "absolute_percentage_error": (
            np.abs(residuals) / np.maximum(np.abs(y_test.to_numpy()), 1e-9)
        ) * 100,
    })
    prediction_frame.to_csv(REPORT_DIR / "test_predictions.csv", index=False)

    metrics = {
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset_rows": int(len(df)),
        "test_rows": int(len(X_test)),
        "mae_inr": round(mae, 2),
        "rmse_inr": round(rmse, 2),
        "r2": round(r2, 5),
        "mean_error_actual_minus_predicted_inr": round(mean_error, 2),
        "median_absolute_error_inr": round(median_absolute_error, 2),
        "model_artifact": str(MODEL_PATH.relative_to(PROJECT_ROOT)),
        "sklearn_version": sklearn.__version__,
        "interpretation_note": (
            "Residual = actual cost minus predicted cost. Positive residual "
            "means underprediction; negative residual means overprediction. "
            "All metrics are based on synthetic educational data."
        ),
    }
    (REPORT_DIR / "evaluation_metrics.json").write_text(
        json.dumps(metrics, indent=2), encoding="utf-8"
    )

    # 1. Actual vs predicted.
    fig, ax = plt.subplots(figsize=(8, 6))
    ax.scatter(y_test, predictions, alpha=0.45, s=18)
    low = float(min(y_test.min(), predictions.min()))
    high = float(max(y_test.max(), predictions.max()))
    ax.plot([low, high], [low, high], linestyle="--")
    ax.set(
        title="Actual vs Predicted Episode Cost",
        xlabel="Actual cost (INR)",
        ylabel="Predicted cost (INR)",
    )
    ax.text(
        0.03, 0.97, f"MAE: INR {mae:,.0f}\nRMSE: INR {rmse:,.0f}\nR²: {r2:.3f}",
        transform=ax.transAxes, va="top",
        bbox={"boxstyle": "round", "facecolor": "white", "alpha": 0.8},
    )
    fig.tight_layout()
    fig.savefig(REPORT_DIR / "actual_vs_predicted.png", dpi=160)
    plt.close(fig)

    # 2. Residuals vs predicted.
    fig, ax = plt.subplots(figsize=(8, 6))
    ax.scatter(predictions, residuals, alpha=0.45, s=18)
    ax.axhline(0, linestyle="--")
    ax.set(
        title="Residuals vs Predicted Cost",
        xlabel="Predicted cost (INR)",
        ylabel="Residual: actual - predicted (INR)",
    )
    fig.tight_layout()
    fig.savefig(REPORT_DIR / "residuals_vs_predicted.png", dpi=160)
    plt.close(fig)

    # 3. Residual distribution.
    fig, ax = plt.subplots(figsize=(8, 6))
    ax.hist(residuals, bins=40, edgecolor="black", alpha=0.8)
    ax.axvline(0, linestyle="--")
    ax.set(
        title="Distribution of Prediction Residuals",
        xlabel="Residual: actual - predicted (INR)",
        ylabel="Number of episodes",
    )
    fig.tight_layout()
    fig.savefig(REPORT_DIR / "residual_distribution.png", dpi=160)
    plt.close(fig)

    # 4. Model-agnostic permutation importance on a bounded sample.
    sample_size = min(max(args.sample_size, 100), len(X_test))
    rng = np.random.default_rng(42)
    selected = rng.choice(len(X_test), size=sample_size, replace=False)
    X_sample = X_test.iloc[selected]
    y_sample = y_test.iloc[selected]

    importance = permutation_importance(
        model,
        X_sample,
        y_sample,
        scoring="neg_mean_absolute_error",
        n_repeats=3,
        random_state=42,
        n_jobs=1,
    )

    importance_frame = pd.DataFrame({
        "feature": FEATURES,
        "mae_increase_when_shuffled": importance.importances_mean,
        "importance_std": importance.importances_std,
    }).sort_values("mae_increase_when_shuffled", ascending=False)

    importance_frame.to_csv(
        REPORT_DIR / "permutation_feature_importance.csv", index=False
    )

    plot_data = importance_frame.sort_values("mae_increase_when_shuffled")
    fig, ax = plt.subplots(figsize=(9, 6))
    ax.barh(
        plot_data["feature"],
        plot_data["mae_increase_when_shuffled"],
        xerr=plot_data["importance_std"],
        capsize=3,
    )
    ax.set(
        title="Permutation Feature Importance",
        xlabel="Increase in MAE when feature is shuffled (INR)",
        ylabel="Input feature",
    )
    fig.tight_layout()
    fig.savefig(REPORT_DIR / "permutation_feature_importance.png", dpi=160)
    plt.close(fig)

    print("\nCARECOST INSIGHTS — MODEL EVALUATION")
    print("=" * 48)
    print(f"Test records: {len(X_test):,}")
    print(f"MAE:  INR {mae:,.2f}")
    print(f"RMSE: INR {rmse:,.2f}")
    print(f"R²:   {r2:.5f}")
    print(f"Mean residual: INR {mean_error:,.2f}")
    print("\nTop features by permutation importance:")
    print(importance_frame.head(5).to_string(index=False))
    print(f"\nReports saved to: {REPORT_DIR}")
    print("Reminder: evaluation is based on synthetic educational data.")


if __name__ == "__main__":
    main()
