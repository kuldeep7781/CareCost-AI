import { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw, Loader2, Trash2 } from "lucide-react";
import { deleteEpisode, getEpisodes } from "../services/api";

const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export default function EpisodesPage() {
  const [episodes, setEpisodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState("");

  const loadEpisodes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getEpisodes();
      setEpisodes(Array.isArray(data) ? data : data.episodes || []);
    } catch (err) {
      setError(err.response?.data?.message || "Could not load episodes. Check that Express and MongoDB are running.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadEpisodes(); }, [loadEpisodes]);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this episode record?")) return;
    setDeletingId(id);
    try {
      await deleteEpisode(id);
      setEpisodes((current) => current.filter((item) => item._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete episode.");
    } finally {
      setDeletingId("");
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Treatment Episodes</h2>
          <p className="mt-1 text-sm text-slate-500">Records stored in your MongoDB database.</p>
        </div>
        <button onClick={loadEpisodes} disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-60">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div className="flex items-center gap-2"><Activity className="text-blue-600" size={19} /><h3 className="font-semibold">All Episodes</h3></div>
          <span className="text-sm text-slate-500">{episodes.length} records</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-slate-500"><Loader2 className="animate-spin" size={20} /> Loading episodes...</div>
        ) : episodes.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-medium text-slate-700">No episodes found</p>
            <p className="mt-1 text-sm text-slate-500">Create a prediction and save its actual cost to add the first record.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>{["Treatment", "Age Band", "Region", "Predicted Cost", "Actual Cost", "Variance", "Deviation", "Status", ""].map((label) => <th key={label} className="whitespace-nowrap px-4 py-3 font-medium">{label}</th>)}</tr>
              </thead>
              <tbody>
                {episodes.map((ep) => (
                  <tr key={ep._id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-4 font-medium">{ep.treatment_category}</td>
                    <td className="whitespace-nowrap px-4 py-4">{ep.age_band}</td>
                    <td className="whitespace-nowrap px-4 py-4">{ep.region}</td>
                    <td className="whitespace-nowrap px-4 py-4">{money(ep.predicted_cost)}</td>
                    <td className="whitespace-nowrap px-4 py-4">{money(ep.actual_cost)}</td>
                    <td className={`whitespace-nowrap px-4 py-4 ${Number(ep.variance) > 0 ? "text-red-600" : "text-green-700"}`}>{money(ep.variance)}</td>
                    <td className="whitespace-nowrap px-4 py-4">{Number(ep.deviation_percentage || 0).toFixed(1)}%</td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${ep.status === "Over Budget" ? "bg-red-100 text-red-700" : ep.status === "Under Budget" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"}`}>{ep.status}</span>
                    </td>
                    <td className="px-4 py-4">
                      <button title="Delete episode" onClick={() => handleDelete(ep._id)} disabled={deletingId === ep._id}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50">
                        {deletingId === ep._id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
