import { useCallback, useEffect, useMemo, useState } from "react";
import PredictionPage from "./components/PredictionPage";
import ReportsPage from "./components/ReportsPage";
import AuthPage from "./components/auth/AuthPage";
import { useAuth } from "./context/AuthContext";
import EpisodesPage from "./components/EpisodesPage";
import AIAssistant from "./components/AIAssistant";
import { getAnalytics, getEpisodes } from "./services/api";
import {
  LayoutDashboard, Activity, BrainCircuit, FileText, Settings, Bell,
  Search, IndianRupee, TrendingUp, AlertTriangle, Plus, Menu, RefreshCw
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  CartesianGrid, BarChart, Bar
} from "recharts";

const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

function DashboardApp() {
  const { user, logout } = useAuth();
  const [page, setPage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [episodes, setEpisodes] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setDashboardError("");
    try {
      const [episodeData, analyticsData] = await Promise.all([getEpisodes(), getAnalytics()]);
      setEpisodes(Array.isArray(episodeData) ? episodeData : episodeData.episodes || []);
      setAnalytics(analyticsData);
    } catch (error) {
      setDashboardError(error.response?.data?.message || "Unable to load dashboard data from Express. Check the API and MongoDB.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard, page]);

  const categoryData = useMemo(() => {
    const counts = episodes.reduce((acc, ep) => {
      const name = ep.treatment_category || "Unknown";
      acc[name] = (acc[name] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [episodes]);

  // Calculate dashboard KPIs from the episode documents themselves.
  // This avoids displaying zero when the aggregation response is stale or
  // uses a different field shape. Support both snake_case and camelCase keys.
  const getActualCost = (episode) =>
    Number(episode.actual_cost ?? episode.actualCost ?? 0);

  const getDeviation = (episode) =>
    Number(episode.deviation_percentage ?? episode.deviationPercentage ?? 0);

  const totalEpisodes = episodes.length;

  const avgCost = totalEpisodes
    ? episodes.reduce((sum, episode) => sum + getActualCost(episode), 0) / totalEpisodes
    : 0;

  const overBudget = episodes.filter(
    (episode) => episode.status === "Over Budget"
  ).length;

  const avgDeviation = totalEpisodes
    ? episodes.reduce((sum, episode) => sum + getDeviation(episode), 0) / totalEpisodes
    : 0;

  const statusCounts = useMemo(() => {
    const counts = episodes.reduce((acc, episode) => {
      const status = episode.status || "Unknown";
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts).map(([status, count]) => ({
      _id: status,
      count
    }));
  }, [episodes]);

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard },
    ...(user?.role === "Viewer" ? [] : [{ name: "Predictions", icon: BrainCircuit }]),
    { name: "Episodes", icon: Activity },
    { name: "AI Assistant", icon: BrainCircuit },
    { name: "Reports", icon: FileText },
  ];

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800">
      <aside className={`${sidebarOpen ? "w-64" : "w-20"} flex shrink-0 flex-col bg-slate-950 text-white transition-all duration-300`}>
        <div className="border-b border-slate-800 p-6">
          <h1 className="text-xl font-bold text-blue-400">{sidebarOpen ? "CareCost Insights" : "CC"}</h1>
          {sidebarOpen && <p className="mt-2 text-xs text-slate-400">Healthcare Intelligence</p>}
        </div>
        <nav className="flex-1 space-y-2 p-4">
          {navigation.map((item) => {
            const Icon = item.icon;
            return <button key={item.name} onClick={() => setPage(item.name)}
              className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm transition ${page === item.name ? "bg-blue-600 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}>
              <Icon size={19} />{sidebarOpen && item.name}
            </button>;
          })}
        </nav>
        <div className="border-t border-slate-800 p-4">
          <button className="flex items-center gap-3 text-slate-400 hover:text-white"><Settings size={19} />{sidebarOpen && "Settings"}</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-4">
            <button onClick={() => setSidebarOpen((value) => !value)}><Menu size={22} /></button>
            <div><h2 className="text-lg font-semibold">{page}</h2><p className="text-xs text-slate-400">Healthcare cost intelligence platform</p></div>
          </div>
          <div className="flex items-center gap-4"><span className="hidden text-right sm:block"><span className="block text-sm font-semibold">{user?.name}</span><span className="block text-xs text-slate-400">{user?.role}</span></span><button onClick={logout} className="rounded-lg border px-3 py-2 text-sm hover:bg-slate-50">Logout</button></div>
        </header>

        <div className="space-y-6 p-6">
          {page === "Dashboard" && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-2xl font-bold">Overview</h2><p className="mt-1 text-sm text-slate-500">Live treatment episode costs and monitoring insights.</p></div>
                <div className="flex gap-2">
                  <button onClick={loadDashboard} disabled={loading} className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm hover:bg-slate-50"><RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh</button>
                  {user?.role === "Admin" || user?.role === "Analyst" ? (
                    <button onClick={() => setPage("Predictions")} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"><Plus size={17} /> New Prediction</button>
                  ) : null}
                </div>
              </div>

              {dashboardError && <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{dashboardError}</div>}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Metric title="Total Episodes" value={totalEpisodes} icon={Activity} color="blue" />
                <Metric title="Average Actual Cost" value={money(avgCost)} icon={IndianRupee} color="green" />
                <Metric title="Over Budget" value={overBudget} icon={AlertTriangle} color="orange" />
                <Metric title="Average Deviation" value={`${Number(avgDeviation).toFixed(1)}%`} icon={TrendingUp} color="purple" />
              </div>

              <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-2">
                  <h3 className="font-semibold">Budget Status Distribution</h3>
                  <p className="mt-1 text-xs text-slate-400">Actual episode counts grouped by monitoring status.</p>
                  <div className="mt-5 h-72">
                    {statusCounts.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={statusCounts.map((x) => ({ status: x._id, count: x.count }))}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="status" /><YAxis allowDecimals={false} /><Tooltip /><Area type="monotone" dataKey="count" stroke="#2563eb" fill="#2563eb" fillOpacity={0.12} /></AreaChart></ResponsiveContainer> : <EmptyChart loading={loading} />}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="font-semibold">Treatment Categories</h3>
                  <p className="mt-1 text-xs text-slate-400">Episode count by category.</p>
                  <div className="mt-5 h-72">
                    {categoryData.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={categoryData}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#3b82f6" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer> : <EmptyChart loading={loading} />}
                  </div>
                </div>
              </div>
              <RecentEpisodes episodes={episodes.slice(0, 5)} loading={loading} onViewAll={() => setPage("Episodes")} />
            </>
          )}

          {page === "Predictions" && (user?.role === "Admin" || user?.role === "Analyst")
            ? <PredictionPage />
            : page === "Predictions"
              ? <div className="rounded-xl border bg-white p-6 text-sm text-slate-600">Your account does not have permission to create predictions.</div>
              : null}
          {page === "Episodes" && <EpisodesPage />}
          {page === "AI Assistant" && <AIAssistant />}
          {page === "Reports" && <ReportsPage />}
        </div>
      </main>
    </div>
  );
}

function Metric({ title, value, icon: Icon, color }) {
  const colors = { blue: "bg-blue-100 text-blue-600", green: "bg-green-100 text-green-600", orange: "bg-orange-100 text-orange-600", purple: "bg-purple-100 text-purple-600" };
  return <div className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><p className="text-sm text-slate-500">{title}</p><div className={`rounded-lg p-2 ${colors[color]}`}><Icon size={19} /></div></div><h3 className="mt-4 text-2xl font-bold">{value}</h3></div>;
}

function EmptyChart({ loading }) {
  return <div className="flex h-full items-center justify-center text-sm text-slate-400">{loading ? "Loading chart data..." : "No episode data available yet."}</div>;
}

function RecentEpisodes({ episodes, loading, onViewAll }) {
  return <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
    <div className="flex items-center justify-between p-5"><div><h3 className="font-semibold">Recent Episodes</h3><p className="mt-1 text-xs text-slate-400">Latest records from MongoDB</p></div><button onClick={onViewAll} className="text-sm font-medium text-blue-600 hover:text-blue-700">View all</button></div>
    {loading && !episodes.length ? <p className="p-6 text-sm text-slate-400">Loading records...</p> : !episodes.length ? <p className="p-6 text-sm text-slate-400">No episodes saved yet. Create a prediction to get started.</p> :
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-500"><tr>{["Treatment", "Region", "Predicted", "Actual", "Status"].map((x) => <th key={x} className="px-5 py-3 font-medium">{x}</th>)}</tr></thead><tbody>{episodes.map((ep) => <tr key={ep._id} className="border-t border-slate-100"><td className="px-5 py-4 font-medium">{ep.treatment_category}</td><td className="px-5 py-4">{ep.region}</td><td className="px-5 py-4">{money(ep.predicted_cost)}</td><td className="px-5 py-4">{money(ep.actual_cost)}</td><td className="px-5 py-4">{ep.status}</td></tr>)}</tbody></table></div>}
  </div>;
}

function App() {
  const { user, initializing } = useAuth();
  if (initializing) return <div className="flex min-h-screen items-center justify-center text-slate-500">Loading your session...</div>;
  return user ? <DashboardApp /> : <AuthPage />;
}

export default App;
