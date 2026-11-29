const KEY = "routebook-loads";

export async function saveVanLoad(load) {
  await new Promise((resolve) => setTimeout(resolve, 350));
  try {
    const loads = JSON.parse(window.localStorage.getItem(KEY) || "[]");
    loads.push({ ...load, savedAt: new Date().toISOString() });
    window.localStorage.setItem(KEY, JSON.stringify(loads));
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not save this load in your browser. Please try again." };
  }
}
