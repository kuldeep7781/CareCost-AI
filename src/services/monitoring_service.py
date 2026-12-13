
def calculate_cost_deviation(predicted_cost, actual_cost):

    if predicted_cost <= 0:
        raise ValueError("Predicted cost must be greater than zero")

    if actual_cost < 0:
        raise ValueError("Actual cost cannot be negative")

    variance = actual_cost - predicted_cost

    deviation_percentage = (
        variance / predicted_cost
    ) * 100

    if deviation_percentage > 10:
        status = "Over Budget"

    elif deviation_percentage < -10:
        status = "Under Budget"

    else:
        status = "Within Budget"

    return {
        "predicted_cost": round(predicted_cost, 2),
        "actual_cost": round(actual_cost, 2),
        "variance": round(variance, 2),
        "deviation_percentage": round(deviation_percentage, 2),
        "status": status
    }
