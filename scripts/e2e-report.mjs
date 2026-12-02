// QA1 (simulator tests and walkthrough reports), D-037: builds REPORT.html for
// one bin/e2e run folder. Plain Node, no dependencies.
//
//   node scripts/e2e-report.mjs test-runs/<date>-<task>
//
// Reads the folder bin/e2e wrote (meta.env, <flow>.status, <flow>.expected.env,
// <flow>.mp4, maestro/<flow>/…/takeScreenshot/*.png) and .maestro/<flow>.notes.json
// (step cards, "try it yourself", observations). {{KEY}} in the notes is filled
// with this run's expected figures, the same values the flow asserted.
// The report is a local file next to its screenshots and videos; nothing is
// uploaded.
import fs from "node:fs";
import path from "node:path";
import lib from "./e2e-report-lib.js";

const { parseEnv, esc, fill, stepStatuses } = lib;

const run = process.argv[2];
if (!run || !fs.existsSync(run)) {
  console.error("usage: node scripts/e2e-report.mjs <run folder>");
  process.exit(2);
}
const clientRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

const readEnv = (file) => (fs.existsSync(file) ? parseEnv(fs.readFileSync(file, "utf8")) : {});
const rel = (file) => path.relative(run, file).split(path.sep).join("/");

// Every file under a folder whose name matches.
function findAll(dir, test) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? findAll(p, test) : test(p) ? [p] : [];
  });
}

const meta = readEnv(path.join(run, "meta.env"));
const flows = (meta.FLOWS || "").split(" ").filter(Boolean).map((name) => {
  const notes = JSON.parse(fs.readFileSync(path.join(clientRoot, ".maestro", `${name}.notes.json`), "utf8"));
  const values = readEnv(path.join(run, `${name}.expected.env`));
  const statusFile = path.join(run, `${name}.status`);
  const passed = fs.existsSync(statusFile) && fs.readFileSync(statusFile, "utf8").trim() === "0";
  const shots = findAll(path.join(run, "maestro", name), (p) => p.includes(`${path.sep}takeScreenshot${path.sep}`) && p.endsWith(".png"));
  const failureShots = findAll(path.join(run, "maestro", name), (p) => p.includes(`${path.sep}screenshots${path.sep}`) && p.endsWith(".png"));
  const video = fs.existsSync(path.join(run, `${name}.mp4`)) ? `${name}.mp4` : null;
  const shotsByName = Object.fromEntries(shots.map((p) => [path.basename(p, ".png"), rel(p)]));
  // The screen when the flow stopped, if it failed.
  const steps = stepStatuses(notes.steps, shotsByName, passed, failureShots.length ? rel(failureShots.at(-1)) : null);
  const secondsFile = path.join(run, `${name}.seconds`);
  const seconds = fs.existsSync(secondsFile) ? Number(fs.readFileSync(secondsFile, "utf8").trim()) : null;
  return { name, notes, values, passed, video, steps, seconds };
});

const allPassed = flows.every((f) => f.passed);
const badge = (status) => {
  const label = { passed: "Passed", failed: "Failed here", "not reached": "Not reached", missing: "No screenshot" }[status] || status;
  return `<span class="badge ${status === "passed" ? "ok" : "bad"}">${esc(label)}</span>`;
};

const limits = [
  "Real keyboard feel and haptics: the simulator types with the Mac keyboard.",
  "Sign-in: Kinde's email-code sign-in was done by hand once; the flows never sign in.",
  "Performance and scrolling smoothness: the simulator runs on the Mac's processor, not a phone's.",
  flows.some((f) => f.notes.state === "first_run")
    ? "Face ID, push notifications and the camera aren't exercised. The Files picker is, with CSVs copied into the simulator's Files app."
    : "Face ID, push notifications, camera and the Files picker (CSV import) aren't exercised.",
  /SE/.test(meta.SIMULATOR || "") ? `Larger screens: this run uses ${meta.SIMULATOR} only.` : `Small screens: this run uses ${meta.SIMULATOR || "one simulator"} only; the iPhone SE run is separate.`,
];
const duration = (s) => (s == null || Number.isNaN(s) ? "" : ` · ${Math.floor(s / 60)} min ${s % 60} s`);

const flowMap = (f) =>
  f.steps
    .filter((s, i, all) => i === 0 || s.screen !== all[i - 1].screen)
    .map((s) => `<span class="node">${esc(s.screen)}</span>`)
    .join('<span class="arrow" aria-hidden="true">→</span>');

const card = (f, s) => `
  <article class="card" id="${esc(f.name)}-${s.n}">
    <div class="card-head"><span class="num">${s.n}</span><h4>${esc(fill(s.did, f.values))}</h4>${badge(s.status)}</div>
    <div class="card-body">
      ${s.image ? `<a href="${esc(s.image)}"><img src="${esc(s.image)}" alt="${esc(s.screen)} screenshot" loading="lazy"></a>` : '<div class="noimg">No screenshot</div>'}
      <dl>
        <dt>What to notice</dt><dd>${esc(fill(s.notice, f.values))}</dd>
        <dt>Under the hood</dt><dd><code>${esc(fill(s.hood, f.values))}</code></dd>
        <dt>Checks</dt><dd>${esc(s.spec)}</dd>
      </dl>
    </div>
  </article>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Walkthrough ${esc(meta.TASK)}</title>
<style>
  :root { --bg: #F6F1E7; --card: #FFFFFF; --text: #3A2A1E; --muted: #5B4A3C; --pine: #2F5D46; --fern: #DCE6D2; --ember: #A8432B; --line: #E6DCCF; --chip: #F6E7DA; }
  @media (prefers-color-scheme: dark) { :root { --bg: #1E1814; --card: #2A221C; --text: #F3ECE2; --muted: #CDBFAE; --pine: #8FC0A2; --fern: #2E4536; --ember: #F08B6E; --line: #43372D; --chip: #4A2E22; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; }
  main { max-width: 1040px; margin: 0 auto; padding: 24px 16px 64px; }
  h1 { font-size: 30px; margin: 0 0 4px; } h2 { font-size: 22px; margin: 40px 0 12px; } h3 { font-size: 19px; margin: 28px 0 8px; } h4 { font-size: 16px; margin: 0; flex: 1; }
  .lead { color: var(--muted); margin: 0 0 20px; }
  .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px 24px; background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 16px 20px; }
  .summary div { display: flex; flex-direction: column; align-items: flex-start; } .summary span:not(.badge) { color: var(--muted); font-size: 13px; }
  .badge { font-size: 13px; font-weight: 600; padding: 2px 10px; border-radius: 999px; white-space: nowrap; }
  .ok { background: var(--fern); color: var(--pine); } .bad { background: var(--chip); color: var(--ember); }
  .videos { display: flex; gap: 16px; flex-wrap: wrap; }
  .videos figure { margin: 0; background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 12px; }
  .videos video { width: 260px; max-width: 100%; border-radius: 10px; display: block; }
  figcaption { font-size: 14px; color: var(--muted); margin-top: 6px; }
  .map { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 8px 0 16px; }
  .node { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 6px 12px; font-size: 14px; }
  .arrow { color: var(--muted); }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 16px; margin: 0 0 16px; }
  .card-head { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
  .num { flex: none; width: 28px; height: 28px; border-radius: 50%; background: var(--pine); color: var(--card); display: grid; place-items: center; font-weight: 700; font-size: 14px; }
  .card-body { display: grid; grid-template-columns: 240px 1fr; gap: 20px; align-items: start; }
  .card-body img { width: 100%; border-radius: 12px; border: 1px solid var(--line); display: block; }
  .noimg { height: 120px; display: grid; place-items: center; color: var(--muted); border: 1px dashed var(--line); border-radius: 12px; }
  dl { margin: 0; } dt { font-size: 13px; font-weight: 600; color: var(--muted); margin-top: 10px; } dt:first-child { margin-top: 0; } dd { margin: 2px 0 0; }
  code { font: 13.5px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: normal; overflow-wrap: anywhere; }
  ul { padding-left: 20px; } li { margin: 4px 0; }
  .try li { list-style: none; margin-left: -20px; } .try li::before { content: "☐ "; color: var(--muted); }
  @media (max-width: 640px) { .card-body { grid-template-columns: 1fr; } .card-body img { max-width: 280px; } }
</style>
</head>
<body>
<main>
  <h1>Walkthrough: ${esc(meta.TASK)}</h1>
  <p class="lead">Simulator run on demo data. ${allPassed ? "All flows passed." : "Some flows failed: see the red badges."} Screenshots open full size when tapped.</p>

  <section class="summary" aria-label="Run summary">
    <div><span>Task</span>${esc(meta.TASK)}</div>
    <div><span>Branch · commit</span>${esc(meta.BRANCH)} · ${esc(meta.COMMIT)}</div>
    <div><span>Simulator</span>${esc(meta.SIMULATOR)} · ${esc(meta.RUNTIME)}</div>
    <div><span>Demo reset</span>${esc(meta.RESET_AT)}</div>
    ${flows.map((f) => `<div><span>Flow: ${esc(f.notes.title)} (state ${esc(f.notes.state || "none")})</span>${badge(f.passed ? "passed" : "failed")}${esc(duration(f.seconds))}</div>`).join("")}
  </section>

  <h2>Videos</h2>
  <div class="videos">
    ${flows.map((f) => (f.video ? `<figure><video src="${esc(f.video)}" controls muted playsinline preload="metadata"></video><figcaption>${esc(f.notes.title)}: the whole flow</figcaption></figure>` : `<figure><figcaption>${esc(f.notes.title)}: no video recorded</figcaption></figure>`)).join("")}
  </div>

  <h2>Flow map</h2>
  ${flows.map((f) => `<h3>${esc(f.notes.title)}</h3><div class="map">${flowMap(f)}</div>`).join("")}

  <h2>Step by step</h2>
  ${flows.map((f) => `<h3>${esc(f.notes.title)}</h3><p class="lead">${esc(f.notes.summary)}</p>${f.steps.map((s) => card(f, s)).join("")}`).join("")}

  ${flows.some((f) => f.notes.observations?.length) ? `<h2>Noticed during the run</h2><ul>${flows.flatMap((f) => (f.notes.observations || []).map((o) => `<li><strong>${esc(f.notes.title)}:</strong> ${esc(fill(o, f.values))}</li>`)).join("")}</ul>` : ""}

  <h2>Try it yourself (optional)</h2>
  ${flows.map((f) => `<h3>${esc(f.notes.title)}</h3><ul class="try">${f.notes.try.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`).join("")}

  <h2>Simulator limits</h2>
  <p class="lead">This run couldn't check these; each needs a real-phone check when it matters.</p>
  <ul>${limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
</main>
</body>
</html>
`;

fs.writeFileSync(path.join(run, "REPORT.html"), html);
console.log(`e2e: wrote ${path.join(run, "REPORT.html")}`);
