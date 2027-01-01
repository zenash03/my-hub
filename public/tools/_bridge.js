// Lets the Hub read and set an embedded tool's settings. Hub side: src/settings/bridge.js
// The tool defines window.hubGetSettings() and window.hubApplySettings(settings).
(function () {
  if (window.parent === window) return; // opened on its own, outside the Hub
  const send = (msg) => window.parent.postMessage(msg, location.origin);
  const ready = () => { if (window.hubGetSettings && window.hubApplySettings) send({ type: "hub:ready" }); };
  addEventListener("message", (e) => {
    if (e.source !== window.parent || e.origin !== location.origin) return;
    const { type, id, settings } = e.data || {};
    if (type === "hub:ping") return ready();
    try {
      if (type === "hub:getSettings") send({ type: "hub:settings", id, settings: JSON.parse(JSON.stringify(window.hubGetSettings())) });
      if (type === "hub:applySettings") { window.hubApplySettings(settings); send({ type: "hub:applied", id }); }
    } catch {
      send({ type: "hub:error", id, error: "The tool could not read those settings." });
    }
  });
  addEventListener("DOMContentLoaded", ready); // runs after the tool's own module script
})();
