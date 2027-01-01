// How the settings panel talks to a tool. Every tool page ends up with one handle:
//   { get(): settings, apply(settings): optional note for the user }   (either may be async)
import { useEffect, useRef } from "react";

// React tools call this with their current get/apply; the handle itself stays stable.
export function useToolHandle(onHandle, get, apply) {
  const latest = useRef(null);
  useEffect(() => { latest.current = { get, apply }; });
  useEffect(() => {
    if (!onHandle) return;
    onHandle({ get: () => latest.current.get(), apply: (v) => latest.current.apply(v) });
    return () => onHandle(null);
  }, [onHandle]);
}

// Known keys only, in the type the tool uses; anything missing or unusable falls back to the default.
export function mergeSettings(defaults, saved) {
  const out = { ...defaults };
  for (const k in defaults) {
    const d = defaults[k], v = saved?.[k];
    if (typeof d === "string" && typeof v === "number") out[k] = String(v);
    else if (typeof v === typeof d && v !== null && Array.isArray(v) === Array.isArray(d)) out[k] = v;
  }
  return out;
}
