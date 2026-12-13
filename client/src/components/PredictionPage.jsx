import { useState } from "react";
import { predictCost, saveEpisode } from "../services/api";
import {
  BrainCircuit,
  IndianRupee,
  Loader2,
  Save,
  CheckCircle2,
} from "lucide-react";

const initialForm = {
  age_band: "46-60",
  treatment_category: "Oncology",
  complexity: "High",
  region: "Central",
  planned_stay_days: 5,
  planned_procedures: 3,
  planned_investigations: 4,
  insurance_category: "Private",
};

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

function getApiErrorMessage(error, fallback) {
  const data = error?.response?.data;
  const detail = data?.detail;

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const field = Array.isArray(item?.loc)
          ? item.loc.filter((part) => part !== "body").join(".")
          : "";
        return field ? `${field}: ${item?.msg || "Invalid value"}` : item?.msg || "Invalid input";
      })
      .join(" | ");
  }

  if (typeof detail === "string") return detail;
  if (typeof data?.message === "string") return data.message;
  if (typeof data?.error === "string") return data.error;
  if (typeof error?.message === "string") return error.message;

  return fallback;
}

export default function PredictionPage() {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [actualCost, setActualCost] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [savedEpisode, setSavedEpisode] = useState(null);

  const update = (key, value) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const numericEpisode = () => ({
    ...form,
    planned_stay_days: Number(form.planned_stay_days),
    planned_procedures: Number(form.planned_procedures),
    planned_investigations: Number(form.planned_investigations),
  });

  const handlePredict = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setResult(null);
    setSavedEpisode(null);

    try {
      const data = await predictCost(numericEpisode());
      const predicted =
        data?.predicted_cost ?? data?.prediction ?? data?.predictedCost;

      if (!Number.isFinite(Number(predicted))) {
        throw new Error("Prediction response did not contain a valid predicted cost.");
      }

      setResult({ ...data, predicted_cost: Number(predicted) });
    } catch (error) {
      setMessage(
        getApiErrorMessage(
          error,
          "Prediction service unavailable. Check that the FastAPI server is running."
        )
      );
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!result) return;

    if (
      actualCost === "" ||
      !Number.isFinite(Number(actualCost)) ||
      Number(actualCost) <= 0
    ) {
      setMessage("Enter an actual cost greater than zero.");
      setMessageType("error");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const response = await saveEpisode({
        episode: numericEpisode(),
        predicted_cost: result.predicted_cost,
        actual_cost: Number(actualCost),
      });

      const record = response?.episode || response;
      setSavedEpisode(record);
      setMessage(`Episode saved successfully. Status: ${record?.status || "Recorded"}.`);
      setMessageType("success");
    } catch (error) {
      setMessage(
        getApiErrorMessage(
          error,
          "Could not save episode. Check the Express API and MongoDB connection."
        )
      );
      setMessageType("error");
    } finally {
      setSaving(false);
    }
  };

  const SelectField = ({ label, field, options }) => (
    <label className="block">
      <span className="text-sm font-medium text-slate-600">{label}</span>
      <select
        value={form[field]}
        onChange={(event) => update(field, event.target.value)}
        className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3 outline-none focus:border-blue-500"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );

  const NumberField = ({ label, field, min, max }) => (
    <label className="block">
      <span className="text-sm font-medium text-slate-600">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        required
        value={form[field]}
        onChange={(event) => update(field, event.target.value)}
        className="mt-2 w-full rounded-lg border border-slate-200 p-3 outline-none focus:border-blue-500"
      />
    </label>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Treatment Cost Prediction</h2>
        <p className="mt-1 text-sm text-slate-500">
          Estimate an episode cost, then record its actual cost in MongoDB.
        </p>
      </div>

      <form
        onSubmit={handlePredict}
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <h3 className="mb-5 font-semibold">Episode Information</h3>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <SelectField
            label="Age Band"
            field="age_band"
            options={["18-30", "31-45", "46-60", "60+"]}
          />
          <SelectField
            label="Treatment Category"
            field="treatment_category"
            options={["Oncology", "Cardiology", "Orthopedics", "General Surgery"]}
          />
          <SelectField
            label="Complexity"
            field="complexity"
            options={["Low", "Medium", "High"]}
          />
          <SelectField
            label="Region"
            field="region"
            options={["Central", "North", "South", "West"]}
          />
          <NumberField
            label="Planned Stay (Days)"
            field="planned_stay_days"
            min="1"
            max="30"
          />
          <NumberField
            label="Planned Procedures"
            field="planned_procedures"
            min="0"
            max="20"
          />
          <NumberField
            label="Planned Investigations"
            field="planned_investigations"
            min="1"
            max="30"
          />
          <SelectField
            label="Insurance Category"
            field="insurance_category"
            options={["Private", "Public", "Self-Pay"]}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-6 flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="animate-spin" size={18} />
          ) : (
            <BrainCircuit size={18} />
          )}
          {loading ? "Predicting..." : "Predict Episode Cost"}
        </button>
      </form>

      {message && (
        <div
          role="alert"
          className={`rounded-lg p-4 text-sm ${
            messageType === "error"
              ? "bg-red-50 text-red-700"
              : messageType === "success"
                ? "bg-green-50 text-green-700"
                : "bg-blue-50 text-blue-800"
          }`}
        >
          {message}
        </div>
      )}

      {result && (
        <div className="rounded-xl border border-blue-100 bg-white p-6">
          <div className="flex items-center gap-2 text-blue-600">
            <IndianRupee size={22} />
            <h3 className="font-semibold">Prediction Result</h3>
          </div>

          <p className="mt-4 text-sm text-slate-500">Estimated Episode Cost</p>
          <h2 className="mt-1 text-3xl font-bold text-slate-900">
            {money(result.predicted_cost)}
          </h2>
          <p className="mt-2 text-xs text-slate-500">
            Model: {result.model || "CareCost ML model"} · Synthetic-data prototype
          </p>

          {!savedEpisode ? (
            <div className="mt-6 border-t pt-5">
              <h4 className="font-semibold">Record Actual Cost</h4>
              <div className="mt-3 flex flex-wrap gap-3">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={actualCost}
                  onChange={(event) => setActualCost(event.target.value)}
                  placeholder="Actual cost in INR"
                  className="min-w-0 flex-1 rounded-lg border p-3"
                />
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-3 text-white disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="animate-spin" size={17} />
                  ) : (
                    <Save size={17} />
                  )}
                  {saving ? "Saving..." : "Save Episode"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-lg bg-green-50 p-4 text-green-800">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 size={18} /> Saved to MongoDB
              </div>
              <p className="mt-1 text-sm">
                Actual: {money(savedEpisode.actual_cost)} · Variance:{" "}
                {money(savedEpisode.variance)} · {savedEpisode.status}
              </p>
              <p className="mt-1 text-xs">
                Open Episodes to view the saved record.
              </p>
            </div>
          )}

          <p className="mt-5 text-xs text-slate-400">
            Educational prototype using synthetic data. Not for clinical or
            actual billing decisions.
          </p>
        </div>
      )}
    </div>
  );
}
