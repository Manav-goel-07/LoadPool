import { useState } from "react";
import { call } from "../../services/api";
import { VEHICLES } from "../../utils/shipments";
import SiteLink from "../../components/common/SiteLink";

export default function LoginBox({ mode = "login", initialRole = "shipper", onSignedIn }) {
  const [role, setRole] = useState(initialRole);
  const [form, setForm] = useState({ email: "", password: "", vehicle_type: "Pickup", registration: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const registering = mode === "register";
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const result = await call(registering ? "/register" : "/login", "POST", registering ? { ...form, role } : form);
      sessionStorage.setItem("token", result.token);
      onSignedIn(await call("/me"));
    } catch (err) { setError(err.message); sessionStorage.removeItem("token"); }
    finally { setBusy(false); }
  }
  return <section className="login-box" id="login-box" aria-labelledby="login-heading">
    <div className="login-box-top"><span className="login-symbol" aria-hidden="true">↗</span><span>LOADPOOL ACCESS</span></div>
    <h2 id="login-heading">{registering ? "Join LoadPool" : "Welcome back"}</h2>
    <p>{registering ? "Create an account to get started." : "Sign in to your freight workspace."}</p>
    <form onSubmit={submit}>
      {registering && <fieldset className="role-picker"><legend>Account type</legend>
        <div>{[["shipper", "Shipper"], ["driver", "Transporter"]].map(([value, label]) =>
          <button key={value} type="button" aria-pressed={role === value} className={role === value ? "chosen" : ""} onClick={() => setRole(value)}>{label}</button>)}</div>
      </fieldset>}
      <label>Email address<input type="email" autoComplete="email" required placeholder="you@company.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
      <label>Password<input type="password" autoComplete={registering ? "new-password" : "current-password"} minLength="8" required placeholder={registering ? "At least 8 characters" : "Enter your password"} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
      {registering && role === "driver" && <>
        <label>Truck size<select value={form.vehicle_type} onChange={e => setForm({ ...form, vehicle_type: e.target.value })}>{VEHICLES.map(v => <option key={v}>{v}</option>)}</select></label>
        <label>Vehicle registration<input required placeholder="e.g. HR 55 AB 1234" value={form.registration} onChange={e => setForm({ ...form, registration: e.target.value })} /></label>
      </>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="login-submit" disabled={busy}>{busy ? "Please wait…" : registering ? "Create account" : "Sign in"} <span aria-hidden="true">→</span></button>
    </form>
    <div className="login-switch">{registering ? "Already have an account?" : "New to LoadPool?"} {" "}
      <SiteLink to={registering ? "/login" : "/register"}>{registering ? "Sign in" : "Create an account"} <span aria-hidden="true">↗</span></SiteLink>
    </div>
  </section>;
}
