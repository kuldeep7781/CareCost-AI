import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

# Load dataset
df = pd.read_csv("data/episodes.csv")

# 1. Dataset dimensions
print("Dataset shape:", df.shape)

# 2. Column information
print("\nDataset information:")
df.info()

# 3. Statistical summary
print("\nStatistical summary:")
print(df.describe())

# 4. Missing values
print("\nMissing values:")
print(df.isnull().sum())

# 5. Target distribution
print("\nCost distribution:")
print(df["actual_episode_cost"].describe())

# 6. Average cost by treatment category
print("\nAverage cost by category:")
print(
    df.groupby("treatment_category")[
        "actual_episode_cost"
    ].mean().sort_values(ascending=False)
)

# 7. Visualize cost distribution
plt.figure(figsize=(9, 5))
sns.histplot(data=df, x="actual_episode_cost", kde=True)
plt.title("Distribution of Treatment Episode Costs")
plt.xlabel("Episode Cost (INR)")
plt.tight_layout()
plt.show()

# 8. Compare average cost by complexity
plt.figure(figsize=(8, 5))
sns.barplot(
    data=df,
    x="complexity",
    y="actual_episode_cost",
    order=["Low", "Medium", "High"]
)
plt.title("Average Cost by Treatment Complexity")
plt.tight_layout()
plt.show()
