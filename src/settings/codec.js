// Export codes: <MODULE>:<lz-string compressed settings JSON>.
import LZString from "lz-string";

const CODE_RE = /^([A-Z]{3,4}):([A-Za-z0-9+\-$]+)$/i;

export const encode = (code, settings) => `${code}:${LZString.compressToEncodedURIComponent(JSON.stringify(settings))}`;

// Returns { code, settings }, or null when the text is not a readable export code.
// Whitespace is dropped because chat apps wrap long codes.
export function decode(text) {
  const m = CODE_RE.exec(text.replace(/\s+/g, ""));
  if (!m) return null;
  try {
    const settings = JSON.parse(LZString.decompressFromEncodedURIComponent(m[2]));
    return settings && typeof settings === "object" && !Array.isArray(settings) ? { code: m[1].toUpperCase(), settings } : null;
  } catch { return null; }
}
