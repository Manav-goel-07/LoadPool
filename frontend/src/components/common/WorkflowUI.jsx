import { rupees } from "../../utils/shipments";

export function Field({ label, children }) { return <label className="form-field">{label}{children}</label>; }
export function Stat({ label, value, icon }) { return <div className="stat-card"><span className="stat-icon">{icon}</span><div><span>{label}</span><strong>{value}</strong></div></div>; }
export function Quote({ label, value, detail, highlight }) { return <div className={highlight ? "quote-cell quote-highlight" : "quote-cell"}><span>{label}</span><strong>{rupees(value)}</strong><small>{detail}</small></div>; }
export function Empty({ title, text }) { return <div className="empty-state"><span>↗</span><strong>{title}</strong><p>{text}</p></div>; }
