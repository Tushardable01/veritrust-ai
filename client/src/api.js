const BASE = import.meta.env.VITE_API_URL || "/api";

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, options);
  } catch {
    throw new Error("Cannot reach the VeriTrust server. Check that it is running on port 5000.");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON response */
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status}).`);
  return data;
}

const json = (body) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  getHealth: () => request("/health"),
  uploadFile(file) {
    const form = new FormData();
    form.append("file", file);
    return request("/documents/upload", { method: "POST", body: form });
  },
  uploadText: (title, text) => request("/documents/text", json({ title, text })),
  loadDemo: () => request("/documents/demo", { method: "POST" }),
  verify: (documentId, prompt) => request("/chat/verify", json({ documentId, prompt })),
  getStats: (documentId) => request(`/chat/stats/${documentId}`),
};
