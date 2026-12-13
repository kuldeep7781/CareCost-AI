
import joblib
import pandas as pd
import matplotlib.pyplot as plt

model = joblib.load("models/cost_prediction_model.pkl")

preprocessor = model.named_steps["preprocessor"]
regressor = model.named_steps["model"]

feature_names = preprocessor.get_feature_names_out()

if hasattr(regressor, "feature_importances_"):
    importance = regressor.feature_importances_
elif hasattr(regressor, "coef_"):
    importance = abs(regressor.coef_)
else:
    raise ValueError("Model does not support feature importance")

importance_df = pd.DataFrame({
    "feature": feature_names,
    "importance": importance
})

importance_df = importance_df.sort_values(
    by="importance",
    ascending=False
)

print(importance_df.head(15))

importance_df.head(15).sort_values(
    "importance"
).plot(
    x="feature",
    y="importance",
    kind="barh",
    legend=False,
    figsize=(10, 6)
)

plt.title("Top 15 Model Feature Importances")
plt.xlabel("Importance")
plt.tight_layout()
plt.show()
