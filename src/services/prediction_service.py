
import joblib
import pandas as pd

MODEL_PATH = "models/cost_prediction_model.pkl"

# Load model once when the service starts
model = joblib.load(MODEL_PATH)


def predict_episode_cost(episode_data: dict):

    # Convert incoming dictionary into a DataFrame
    input_df = pd.DataFrame([episode_data])

    # Generate prediction
    prediction = model.predict(input_df)[0]

    return round(float(prediction), 2)
