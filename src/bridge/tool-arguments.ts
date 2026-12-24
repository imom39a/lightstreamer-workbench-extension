// Accept JSON from any debugger realm and keep a private copy of the inputs.
// Reject lossy conversions (including Date.toJSON) before validating a Draft.
export function copyArguments(args: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(args, function (key, value: unknown) {
    if (value === this[key] && (
      value === null || typeof value === "string" || typeof value === "boolean" || Number.isFinite(value) ||
      // Browser automation can pass ordinary objects from a different realm.
      Array.isArray(value) || Object.prototype.toString.call(value) === "[object Object]"
    )) return value;
    throw new TypeError("Expected JSON arguments.");
  }));
}
