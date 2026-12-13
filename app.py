
import streamlit as st
import requests
import pandas as pd
import plotly.express as px

API_URL = "http://127.0.0.1:8000"

st.set_page_config(
    page_title="CareCost Insights",
    page_icon="🏥",
    layout="wide"
)

st.title("🏥 CareCost Insights")
st.caption("Healthcare Episode Cost Prediction & Monitoring")

# Check backend connection
try:
    requests.get(f"{API_URL}/health", timeout=5).raise_for_status()
except requests.RequestException:
    st.error("Backend is not running. Start FastAPI first.")
    st.stop()

st.sidebar.title("Navigation")

page = st.sidebar.radio(
    "Choose a page",
    ["Cost Prediction", "Cost Monitoring"]
)


# --------------------------------
# COST PREDICTION PAGE
# --------------------------------

if page == "Cost Prediction":

    st.header("Predict Treatment Cost")

    with st.form("prediction_form"):

        col1, col2 = st.columns(2)

        with col1:
            age_band = st.selectbox(
                "Age Band",
                ["18-30", "31-45", "46-60", "60+"]
            )

            treatment_category = st.selectbox(
                "Treatment Category",
                ["Oncology", "Cardiology", "Orthopedics", "General Surgery"]
            )

            complexity = st.selectbox(
                "Complexity",
                ["Low", "Medium", "High"]
            )

            region = st.selectbox(
                "Region",
                ["Central", "North", "South", "West"]
            )

        with col2:
            planned_stay_days = st.number_input(
                "Planned Stay Days", 1, 30, 5
            )

            planned_procedures = st.number_input(
                "Planned Procedures", 0, 20, 3
            )

            planned_investigations = st.number_input(
                "Planned Investigations", 1, 30, 4
            )

            insurance_category = st.selectbox(
                "Insurance",
                ["Private", "Public", "Self-Pay"]
            )

        submitted = st.form_submit_button(
            "Predict Cost",
            use_container_width=True
        )

    if submitted:

        payload = {
            "age_band": age_band,
            "treatment_category": treatment_category,
            "complexity": complexity,
            "region": region,
            "planned_stay_days": planned_stay_days,
            "planned_procedures": planned_procedures,
            "planned_investigations": planned_investigations,
            "insurance_category": insurance_category
        }

        try:
            response = requests.post(
                f"{API_URL}/predict",
                json=payload,
                timeout=15
            )

            response.raise_for_status()

            st.session_state["prediction"] = response.json()
            st.session_state["episode_input"] = payload
            st.session_state["episode_saved"] = False

        except requests.RequestException as error:
            st.error(f"Prediction failed: {error}")

    # Show prediction
    if "prediction" in st.session_state:

        result = st.session_state["prediction"]

        st.divider()
        st.subheader("Prediction Result")

        st.metric(
            "Estimated Treatment Cost",
            f"₹{result['predicted_cost']:,.2f}"
        )

        st.caption(f"Model: {result['model']}")

        st.info(result["disclaimer"])

        st.subheader("Record Actual Cost")

        actual_cost = st.number_input(
            "Enter Actual Cost (INR)",
            min_value=1.0,
            value=1000.0,
            step=1000.0,
            key="actual_cost"
        )

        if st.button(
            "Save Episode",
            disabled=st.session_state.get("episode_saved", False)
        ):

            try:
                response = requests.post(
                    f"{API_URL}/episodes",
                    json={
                        "episode": st.session_state["episode_input"],
                        "predicted_cost": result["predicted_cost"],
                        "actual_cost": actual_cost
                    },
                    timeout=15
                )

                response.raise_for_status()

                st.session_state["episode_saved"] = True

                st.success("Episode saved successfully!")

                saved_record = response.json()

                st.write(
                    f"Status: {saved_record['status']}"
                )

                st.write(
                    f"Cost deviation: "
                    f"{saved_record['deviation_percentage']}%"
                )

            except requests.RequestException as error:
                st.error(f"Saving failed: {error}")


# --------------------------------
# COST MONITORING PAGE
# --------------------------------

elif page == "Cost Monitoring":

    st.header("Cost Monitoring Dashboard")

    try:
        response = requests.get(
            f"{API_URL}/episodes",
            timeout=10
        )

        response.raise_for_status()

        records = response.json()

        if not records:
            st.info("No episodes recorded yet.")

        else:
            df = pd.DataFrame(records)

            col1, col2, col3, col4 = st.columns(4)

            col1.metric("Total Episodes", len(df))

            col2.metric(
                "Average Predicted Cost",
                f"₹{df['predicted_cost'].mean():,.0f}"
            )

            col3.metric(
                "Average Actual Cost",
                f"₹{df['actual_cost'].mean():,.0f}"
            )

            over_budget = (
                df["status"] == "Over Budget"
            ).sum()

            col4.metric("Over Budget", int(over_budget))

            st.divider()

            # Cost comparison
            st.subheader("Predicted vs Actual Cost")

            chart_data = df.melt(
                id_vars=["episode_id"],
                value_vars=["predicted_cost", "actual_cost"],
                var_name="Cost Type",
                value_name="Cost"
            )

            fig = px.bar(
                chart_data,
                x="episode_id",
                y="Cost",
                color="Cost Type",
                barmode="group"
            )

            st.plotly_chart(fig, use_container_width=True)

            # Category comparison
            st.subheader("Average Cost by Treatment Category")

            category_data = df.groupby(
                "treatment_category"
            )[["predicted_cost", "actual_cost"]].mean().reset_index()

            category_chart = px.bar(
                category_data,
                x="treatment_category",
                y=["predicted_cost", "actual_cost"],
                barmode="group"
            )

            st.plotly_chart(
                category_chart,
                use_container_width=True
            )

            # Records
            st.subheader("Episode History")

            st.dataframe(
                df,
                use_container_width=True,
                hide_index=True
            )

            # Alerts
            alerts = df[df["status"] == "Over Budget"]

            if not alerts.empty:
                st.warning(
                    f"{len(alerts)} episode(s) exceeded the cost threshold."
                )

                st.dataframe(
                    alerts,
                    use_container_width=True,
                    hide_index=True
                )

    except requests.RequestException as error:
        st.error(f"Unable to load records: {error}")
