// QA1 (simulator tests and walkthrough reports): the report's logic, kept apart
// from file handling so Jest can test it (__tests__/e2eReport.test.js).
// Used by scripts/e2e-report.mjs. Plain CommonJS, no dependencies.

/** "KEY=VALUE" lines → { KEY: "VALUE" }; the value may contain "=" or ","; blank lines skipped. */
function parseEnv(text) {
  const out = {};
  for (const line of String(text ?? "").split("\n")) {
    const at = line.indexOf("=");
    if (at > 0) out[line.slice(0, at)] = line.slice(at + 1);
  }
  return out;
}

/** HTML-escape everything that goes into the report (notes, figures, paths). */
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** "{{LEFT}}" → this run's figure; an unknown key stays visible ("{{NOPE}}") so a gap shows. */
function fill(text, values) {
  return String(text ?? "").replace(/\{\{(\w+)\}\}/g, (match, key) => (Object.hasOwn(values, key) ? values[key] : match));
}

/**
 * Each step's status and image, in order.
 *   shots:        { "01-home": "path.png", … } screenshots the flow took
 *   passed:       the flow's exit status was 0
 *   failureShot:  Maestro's screenshot when the flow stopped (or null)
 * A step with its screenshot passed (its checks ran before the screenshot).
 * In a failed flow, the first step without one is where it failed (shown with
 * the failure screenshot); later steps weren't reached. In a passing flow a
 * missing screenshot is reported, never hidden.
 */
function stepStatuses(steps, shots, passed, failureShot) {
  let failureShown = false;
  return steps.map((step, i) => {
    const shot = shots[step.shot];
    if (shot) return { ...step, n: i + 1, status: "passed", image: shot };
    if (passed) return { ...step, n: i + 1, status: "missing", image: null };
    if (!failureShown) {
      failureShown = true;
      return { ...step, n: i + 1, status: "failed", image: failureShot || null };
    }
    return { ...step, n: i + 1, status: "not reached", image: null };
  });
}

module.exports = { parseEnv, esc, fill, stepStatuses };
