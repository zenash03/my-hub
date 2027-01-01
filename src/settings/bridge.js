// Hub side of the postMessage bridge to embedded tools. Tool side: public/tools/_bridge.js
const TIMEOUT = 4000;

// Calls onHandle(handle) once the tool in the iframe is ready. Returns a cleanup function.
export function connectFrame(frame, onHandle) {
  const waiting = new Map();
  let n = 0;
  const post = (msg) => frame.contentWindow?.postMessage(msg, location.origin);
  const ask = (type, settings) => new Promise((resolve, reject) => {
    const id = ++n;
    const timer = setTimeout(() => { waiting.delete(id); reject(new Error("The tool did not answer.")); }, TIMEOUT);
    waiting.set(id, { resolve, reject, timer });
    post({ type, id, settings });
  });
  const handle = { get: () => ask("hub:getSettings"), apply: (s) => ask("hub:applySettings", s) };

  const onMessage = (e) => {
    if (e.source !== frame.contentWindow || e.origin !== location.origin) return;
    const { type, id, settings, error } = e.data || {};
    if (type === "hub:ready") onHandle(handle);
    const w = waiting.get(id);
    if (!w) return;
    clearTimeout(w.timer); waiting.delete(id);
    if (error) w.reject(new Error(error)); else w.resolve(settings);
  };
  // Covers a tool that announced itself before we were listening.
  const ping = () => post({ type: "hub:ping" });

  addEventListener("message", onMessage);
  frame.addEventListener("load", ping);
  return () => {
    removeEventListener("message", onMessage);
    frame.removeEventListener("load", ping);
    waiting.forEach((w) => clearTimeout(w.timer));
    onHandle(null);
  };
}
