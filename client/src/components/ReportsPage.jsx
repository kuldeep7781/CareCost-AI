import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download, FileText, RefreshCw, IndianRupee, Activity,
  AlertTriangle, TrendingUp, CalendarDays
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend
} from "recharts";
import { getEpisodes } from "../services/api";

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const COLORS = ["#2563eb", "#f97316", "#16a34a", "#8b5cf6", "#64748b"];

function dateValue(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function Metric({ label, value, icon: Icon, tone = "blue" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
    orange: "bg-orange-50 text-orange-600",
    purple: "bg-purple-50 text-purple-600"
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        <span className={`rounded-lg p-2 ${tones[tone]}`}><Icon size={18} /></span>
      </div>
      <p className="mt-4 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function ReportsPage() {
  const [episodes, setEpisodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [category, setCategory] = useState("All");
  const [region, setRegion] = useState("All");

  const loadEpisodes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getEpisodes();
      setEpisodes(Array.isArray(result) ? result : result?.episodes || []);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
        "Unable to load report data. Check Express and MongoDB."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEpisodes();
  }, [loadEpisodes]);

  const categories = useMemo(
    () => [...new Set(episodes.map((ep) => ep.treatment_category).filter(Boolean))].sort(),
    [episodes]
  );

  const regions = useMemo(
    () => [...new Set(episodes.map((ep) => ep.region).filter(Boolean))].sort(),
    [episodes]
  );

  const filtered = useMemo(() => episodes.filter((ep) => {
    const created = dateValue(ep.createdAt || ep.created_at);
    if (fromDate && (!created || created < new Date(`${fromDate}T00:00:00`))) return false;
    if (toDate && (!created || created > new Date(`${toDate}T23:59:59.999`))) return false;
    if (category !== "All" && ep.treatment_category !== category) return false;
    if (region !== "All" && ep.region !== region) return false;
    return true;
  }), [episodes, fromDate, toDate, category, region]);

  const summary = useMemo(() => {
    const count = filtered.length;
    const sum = (field) => filtered.reduce((total, ep) => total + Number(ep[field] || 0), 0);
    const overBudget = filtered.filter((ep) => ep.status === "Over Budget").length;
    return {
      count,
      avgActual: count ? sum("actual_cost") / count : 0,
      avgPredicted: count ? sum("predicted_cost") / count : 0,
      overBudget,
      avgDeviation: count ? sum("deviation_percentage") / count : 0,
      totalActual: sum("actual_cost"),
      totalPredicted: sum("predicted_cost")
    };
  }, [filtered]);

  const categoryData = useMemo(() => {
    const grouped = {};
    filtered.forEach((ep) => {
      const key = ep.treatment_category || "Unknown";
      if (!grouped[key]) grouped[key] = { category: key, episodes: 0, actual: 0, predicted: 0 };
      grouped[key].episodes += 1;
      grouped[key].actual += Number(ep.actual_cost || 0);
      grouped[key].predicted += Number(ep.predicted_cost || 0);
    });
    return Object.values(grouped).sort((a, b) => b.actual / b.episodes - a.actual / a.episodes)
      .map((item) => ({
        ...item,
        averageActual: Math.round(item.actual / item.episodes),
        averagePredicted: Math.round(item.predicted / item.episodes)
      }));
  }, [filtered]);

  const regionData = useMemo(() => {
    const grouped = {};
    filtered.forEach((ep) => {
      const key = ep.region || "Unknown";
      if (!grouped[key]) grouped[key] = { region: key, episodes: 0, actual: 0 };
      grouped[key].episodes += 1;
      grouped[key].actual += Number(ep.actual_cost || 0);
    });
    return Object.values(grouped).map((item) => ({
      ...item,
      averageActual: Math.round(item.actual / item.episodes)
    }));
  }, [filtered]);

  const statusData = useMemo(() => {
    const grouped = {};
    filtered.forEach((ep) => {
      const key = ep.status || "Unknown";
      grouped[key] = (grouped[key] || 0) + 1;
    });
    return Object.entries(grouped).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const exportCsv = () => {
    const headers = [
      "Episode ID", "Created At", "Treatment Category", "Region", "Complexity",
      "Predicted Cost", "Actual Cost", "Variance", "Deviation Percentage", "Status"
    ];
    const rows = filtered.map((ep) => [
      ep._id || "",
      ep.createdAt || ep.created_at || "",
      ep.treatment_category || "",
      ep.region || "",
      ep.complexity || "",
      ep.predicted_cost ?? "",
      ep.actual_cost ?? "",
      ep.variance ?? "",
      ep.deviation_percentage ?? "",
      ep.status || ""
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "carecost-insights-report.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const printReport = () => window.print();

  return (
    <section className="space-y-5">
      <style>{`
        @media print {
          body { background: white !important; }
          aside, header, .report-controls, .no-print { display: none !important; }
          main { width: 100% !important; }
          .report-print-area { padding: 0 !important; }
          .report-card { break-inside: avoid; box-shadow: none !important; }
        }
      `}</style>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Reports & Analytics</h2>
          <p className="mt-1 text-sm text-slate-500">
            Cost performance reports based on saved MongoDB episodes.
          </p>
        </div>
        <div className="report-controls flex flex-wrap gap-2">
          <button onClick={loadEpisodes} disabled={loading}
            className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
          <button onClick={exportCsv} disabled={!filtered.length}
            className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50">
            <Download size={16} /> Export CSV
          </button>
          <button onClick={printReport} disabled={!filtered.length}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50">
            <FileText size={16} /> Print / Save PDF
          </button>
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      <div className="report-controls report-card grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-sm text-slate-600">
          <span className="mb-1 flex items-center gap-2"><CalendarDays size={15} /> From date</span>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="text-sm text-slate-600">
          <span className="mb-1 flex items-center gap-2"><CalendarDays size={15} /> To date</span>
          <input type="date" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <label className="text-sm text-slate-600">
          <span className="mb-1 block">Treatment category</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="All">All categories</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="text-sm text-slate-600">
          <span className="mb-1 block">Region</span>
          <select value={region} onChange={(e) => setRegion(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2">
            <option value="All">All regions</option>
            {regions.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <div className="sm:col-span-2 xl:col-span-4 flex items-center justify-between border-t pt-3 text-xs text-slate-500">
          <span>{filtered.length} of {episodes.length} episodes included</span>
          <button onClick={() => { setFromDate(""); setToDate(""); setCategory("All"); setRegion("All"); }}
            className="font-medium text-blue-600 hover:underline">Clear filters</button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border bg-white p-12 text-center text-slate-500">Loading report data...</div>
      ) : !episodes.length ? (
        <div className="rounded-xl border bg-white p-12 text-center">
          <Activity className="mx-auto mb-3 text-slate-400" size={32} />
          <p className="font-semibold">No episode data available</p>
          <p className="mt-1 text-sm text-slate-500">Save treatment episodes before generating a report.</p>
        </div>
      ) : !filtered.length ? (
        <div className="rounded-xl border bg-white p-12 text-center text-slate-500">
          No episodes match the selected filters. Clear filters or change the date range.
        </div>
      ) : (
        <div className="report-print-area space-y-5">
          <div className="hidden print:block">
            <h1 className="text-2xl font-bold">CareCost Insights — Cost Analytics Report</h1>
            <p className="mt-1 text-sm text-slate-500">Generated {new Date().toLocaleString("en-IN")}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Episodes analysed" value={summary.count} icon={Activity} />
            <Metric label="Average actual cost" value={money(summary.avgActual)} icon={IndianRupee} tone="green" />
            <Metric label="Over-budget episodes" value={summary.overBudget} icon={AlertTriangle} tone="orange" />
            <Metric label="Average deviation" value={`${summary.avgDeviation.toFixed(1)}%`} icon={TrendingUp} tone="purple" />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <div className="report-card rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-semibold">Average predicted vs actual cost</h3>
              <p className="mt-1 text-xs text-slate-500">Average episode cost by treatment category.</p>
              <div className="mt-4 h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} margin={{ bottom: 35 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="category" angle={-20} textAnchor="end" interval={0} height={65} />
                    <YAxis tickFormatter={(value) => `₹${Number(value).toLocaleString("en-IN")}`} />
                    <Tooltip formatter={(value) => money(value)} />
                    <Legend />
                    <Bar dataKey="averagePredicted" name="Predicted average" fill="#64748b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="averageActual" name="Actual average" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="report-card rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="font-semibold">Budget status distribution</h3>
              <p className="mt-1 text-xs text-slate-500">Number of episodes in each monitoring status.</p>
              <div className="mt-4 h-80">
                {statusData.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="48%" outerRadius={105} label>
                        {statusData.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <p className="pt-20 text-center text-sm text-slate-400">No status data.</p>}
              </div>
            </div>
          </div>

          <div className="report-card rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold">Regional cost analysis</h3>
            <p className="mt-1 text-xs text-slate-500">Average actual episode cost by region.</p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="region" />
                  <YAxis tickFormatter={(value) => `₹${Number(value).toLocaleString("en-IN")}`} />
                  <Tooltip formatter={(value) => money(value)} />
                  <Bar dataKey="averageActual" name="Average actual cost" fill="#0d9488" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="report-card overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b p-5">
              <h3 className="font-semibold">Treatment category breakdown</h3>
              <p className="mt-1 text-xs text-slate-500">Actual totals and average costs for the selected records.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    {["Category", "Episodes", "Total actual cost", "Average actual", "Average predicted"].map((label) =>
                      <th key={label} className="whitespace-nowrap px-4 py-3 font-medium">{label}</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {categoryData.map((item) => (
                    <tr key={item.category} className="border-t">
                      <td className="px-4 py-3 font-medium">{item.category}</td>
                      <td className="px-4 py-3">{item.episodes}</td>
                      <td className="px-4 py-3">{money(item.actual)}</td>
                      <td className="px-4 py-3">{money(item.averageActual)}</td>
                      <td className="px-4 py-3">{money(item.averagePredicted)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="no-print text-xs text-slate-400">
            Reports are calculated from the currently stored synthetic episode records. They are for educational analytics, not real-world clinical or billing decisions.
          </p>
        </div>
      )}
    </section>
  );
}
