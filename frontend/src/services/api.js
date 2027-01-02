const API = import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function call(path, method = "GET", body) {
  let res;
  try { res = await fetch(API + path, { method, headers: { "Content-Type": "application/json",
    Authorization: `Bearer ${sessionStorage.getItem("token")}` }, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error(`Can't reach the API at ${API}. Check that the backend is running and that ${API}/health opens.`); }
  let data = null;
  if (res.status !== 204) {
    const raw = await res.text();
    try { data = raw ? JSON.parse(raw) : null; }
    catch { data = { detail: raw.slice(0, 500) || `API returned HTTP ${res.status}` }; }
  }
  if (res.status === 401 && path !== "/login" && path !== "/register") { sessionStorage.clear(); window.location.reload(); }
  if (!res.ok) throw new Error(Array.isArray(data?.detail)
    ? data.detail.map(d => d.msg).join(", ") : data?.detail || "Something went wrong");
  return data;
}
