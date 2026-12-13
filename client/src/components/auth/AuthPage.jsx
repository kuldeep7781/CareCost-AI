import { useState } from "react";
import { Activity, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isRegister = mode === "register";

  async function handleSubmit(event) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      if (isRegister) await register({ name, email, password });
      else await login({ email, password });
    } catch (err) {
      setError(err.response?.data?.message || "Authentication failed. Check your details and try again.");
    } finally { setBusy(false); }
  }

  return <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
    <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl">
      <div className="mb-7 text-center"><div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white"><Activity size={28}/></div><h1 className="text-2xl font-bold text-slate-900">CareCost Insights</h1><p className="mt-1 text-sm text-slate-500">Healthcare cost intelligence platform</p></div>
      <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1"><button type="button" onClick={() => {setMode("login");setError("");}} className={`rounded-md py-2 text-sm font-medium ${!isRegister ? "bg-white text-blue-700 shadow" : "text-slate-500"}`}>Sign in</button><button type="button" onClick={() => {setMode("register");setError("");}} className={`rounded-md py-2 text-sm font-medium ${isRegister ? "bg-white text-blue-700 shadow" : "text-slate-500"}`}>Create account</button></div>
      <form onSubmit={handleSubmit} className="space-y-4">
        {isRegister && <label className="block text-sm font-medium text-slate-700">Full name<div className="mt-1 flex items-center rounded-lg border px-3"><UserRound size={17} className="text-slate-400"/><input required minLength={2} maxLength={60} value={name} onChange={e=>setName(e.target.value)} className="w-full p-3 outline-none" placeholder="Your name"/></div></label>}
        <label className="block text-sm font-medium text-slate-700">Email<div className="mt-1 flex items-center rounded-lg border px-3"><Mail size={17} className="text-slate-400"/><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full p-3 outline-none" placeholder="name@example.com"/></div></label>
        <label className="block text-sm font-medium text-slate-700">Password<div className="mt-1 flex items-center rounded-lg border px-3"><LockKeyhole size={17} className="text-slate-400"/><input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} className="w-full p-3 outline-none" placeholder="At least 8 characters"/></div></label>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{busy ? "Please wait..." : isRegister ? "Create account" : "Sign in"}</button>
      </form>
      <p className="mt-5 text-center text-xs text-slate-400">New accounts are assigned the Viewer role by default.</p>
    </div>
  </div>;
}
