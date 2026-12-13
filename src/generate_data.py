"""
Generate reproducible synthetic treatment-episode cost data.

Usage from project root:
    python src/generate_data.py
    python src/generate_data.py --rows 50000 --seed 42

This dataset is synthetic and must not be interpreted as real healthcare pricing.
The output schema intentionally matches the existing FastAPI EpisodeInput model.
"""

import argparse
from pathlib import Path

import numpy as np
import pandas as pd


AGE_BANDS = ["18-30", "31-45", "46-60", "60+"]
TREATMENT_CATEGORIES = [
    "Oncology", "Cardiology", "Orthopedics", "General Surgery"
]
COMPLEXITIES = ["Low", "Medium", "High"]
REGIONS = ["Central", "North", "South", "West"]
INSURANCE_CATEGORIES = ["Private", "Public", "Self-Pay"]

EXPECTED_COLUMNS = [
    "episode_id",
    "age_band",
    "treatment_category",
    "complexity",
    "region",
    "planned_stay_days",
    "planned_procedures",
    "planned_investigations",
    "insurance_category",
    "actual_episode_cost",
]


def generate_dataset(rows: int = 10_000, seed: int = 42) -> pd.DataFrame:
    if rows < 100:
        raise ValueError("rows must be at least 100")

    rng = np.random.default_rng(seed)

    data = pd.DataFrame({
        "age_band": rng.choice(
            AGE_BANDS, size=rows, p=[0.20, 0.27, 0.30, 0.23]
        ),
        "treatment_category": rng.choice(
            TREATMENT_CATEGORIES,
            size=rows,
            p=[0.22, 0.27, 0.25, 0.26],
        ),
        "complexity": rng.choice(
            COMPLEXITIES, size=rows, p=[0.28, 0.47, 0.25]
        ),
        "region": rng.choice(
            REGIONS, size=rows, p=[0.25, 0.25, 0.25, 0.25]
        ),
        "planned_stay_days": rng.integers(1, 16, size=rows),
        "planned_procedures": rng.integers(0, 6, size=rows),
        "planned_investigations": rng.integers(1, 10, size=rows),
        "insurance_category": rng.choice(
            INSURANCE_CATEGORIES, size=rows, p=[0.40, 0.35, 0.25]
        ),
    })

    # Illustrative cost drivers in INR. These are assumptions for a
    # synthetic ML exercise, not estimates of real hospital charges.
    category_cost = {
        "Oncology": 78_000,
        "Cardiology": 68_000,
        "Orthopedics": 52_000,
        "General Surgery": 43_000,
    }
    complexity_cost = {"Low": 12_000, "Medium": 32_000, "High": 62_000}
    age_cost = {"18-30": 0, "31-45": 3_000, "46-60": 7_000, "60+": 12_000}
    region_multiplier = {
        "Central": 1.00, "North": 1.04, "South": 1.07, "West": 1.10
    }
    insurance_adjustment = {
        "Private": 5_000, "Public": -2_000, "Self-Pay": 0
    }

    base_cost = (
        25_000
        + data["treatment_category"].map(category_cost)
        + data["complexity"].map(complexity_cost)
        + data["age_band"].map(age_cost)
        + data["planned_stay_days"] * 5_200
        + data["planned_procedures"] * 7_500
        + data["planned_investigations"] * 2_300
        + data["insurance_category"].map(insurance_adjustment)
    )

    # A small interaction term creates a non-linear relationship for
    # tree-based models to learn, without changing the API feature schema.
    high_complexity_stay = (
        (data["complexity"] == "High").astype(int)
        * data["planned_stay_days"] * 1_100
    )
    oncology_investigations = (
        (data["treatment_category"] == "Oncology").astype(int)
        * data["planned_investigations"] * 900
    )

    expected_cost = (
        base_cost + high_complexity_stay + oncology_investigations
    ) * data["region"].map(region_multiplier)

    # Heteroscedastic noise: more complex episodes have slightly wider
    # cost variation. The random seed makes every run reproducible.
    noise_scale = np.where(data["complexity"].eq("High"), 15_000, 10_000)
    noise = rng.normal(loc=0, scale=noise_scale, size=rows)

    data["actual_episode_cost"] = np.maximum(
        20_000, expected_cost + noise
    ).round(2)

    data.insert(
        0, "episode_id",
        [f"EP{i:06d}" for i in range(1, rows + 1)]
    )

    data = data[EXPECTED_COLUMNS]
    validate_dataset(data)
    return data


def validate_dataset(data: pd.DataFrame) -> None:
    if list(data.columns) != EXPECTED_COLUMNS:
        raise ValueError("Generated dataset columns do not match the API schema.")

    if data.isnull().any().any():
        raise ValueError("Generated dataset contains missing values.")

    if data["episode_id"].duplicated().any():
        raise ValueError("episode_id values must be unique.")

    if not data["actual_episode_cost"].gt(0).all():
        raise ValueError("All episode costs must be positive.")

    valid_values = {
        "age_band": AGE_BANDS,
        "treatment_category": TREATMENT_CATEGORIES,
        "complexity": COMPLEXITIES,
        "region": REGIONS,
        "insurance_category": INSURANCE_CATEGORIES,
    }
    for column, allowed in valid_values.items():
        unexpected = set(data[column].unique()) - set(allowed)
        if unexpected:
            raise ValueError(f"Unexpected values in {column}: {unexpected}")

    if not data["planned_stay_days"].between(1, 30).all():
        raise ValueError("planned_stay_days is outside the API range.")
    if not data["planned_procedures"].between(0, 20).all():
        raise ValueError("planned_procedures is outside the API range.")
    if not data["planned_investigations"].between(1, 30).all():
        raise ValueError("planned_investigations is outside the API range.")


def main():
    parser = argparse.ArgumentParser(description="Generate CareCost synthetic data.")
    parser.add_argument("--rows", type=int, default=10_000)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--output", type=str, default="data/episodes.csv")
    args = parser.parse_args()

    dataset = generate_dataset(rows=args.rows, seed=args.seed)

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    dataset.to_csv(output_path, index=False)

    print("Synthetic dataset generated successfully.")
    print(f"Rows: {len(dataset):,}")
    print(f"Columns: {len(dataset.columns)}")
    print(f"Output: {output_path}")
    print(f"Seed: {args.seed}")
    print(f"Average episode cost: INR {dataset['actual_episode_cost'].mean():,.2f}")
    print(f"Minimum episode cost: INR {dataset['actual_episode_cost'].min():,.2f}")
    print(f"Maximum episode cost: INR {dataset['actual_episode_cost'].max():,.2f}")
    print("\nTreatment category counts:")
    print(dataset["treatment_category"].value_counts().to_string())
    print("\nValidation: passed")


if __name__ == "__main__":
    main()
