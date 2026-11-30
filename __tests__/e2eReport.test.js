// QA1 (simulator tests and walkthrough reports): the walkthrough report's logic
// (scripts/e2e-report-lib.js). Figures come from a real run's expected.env.
const { parseEnv, esc, fill, stepStatuses } = require("../scripts/e2e-report-lib");

describe("parseEnv", () => {
  it("reads the expected figures, keeping commas and '=' in values", () => {
    const values = parseEnv("MONTH=November\nCAR_SAVED=1,260\n\nNOTE=a=b\n");
    expect(values).toEqual({ MONTH: "November", CAR_SAVED: "1,260", NOTE: "a=b" });
  });
});

describe("fill", () => {
  it("puts this run's figures into the notes; an unknown key stays visible", () => {
    const values = { LEFT: "172", WEEK_LEFT: "172.65" };
    expect(fill("Shows ${{LEFT}}: the server's ${{WEEK_LEFT}} rounded down.", values)).toBe(
      "Shows $172: the server's $172.65 rounded down.",
    );
    expect(fill("{{NOPE}} and {{toString}}", values)).toBe("{{NOPE}} and {{toString}}");
  });
});

describe("esc", () => {
  it("escapes HTML so notes and figures can't break the report", () => {
    expect(esc(`<img src=x onerror="a">&'`)).toBe("&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;");
    expect(esc(null)).toBe("");
  });
});

describe("stepStatuses", () => {
  const steps = [{ shot: "01-home" }, { shot: "02-details" }, { shot: "03-paid" }, { shot: "04-month" }];

  it("a passing flow: every step with its screenshot passed", () => {
    const shots = { "01-home": "a.png", "02-details": "b.png", "03-paid": "c.png", "04-month": "d.png" };
    expect(stepStatuses(steps, shots, true, null).map((s) => [s.n, s.status, s.image])).toEqual([
      [1, "passed", "a.png"],
      [2, "passed", "b.png"],
      [3, "passed", "c.png"],
      [4, "passed", "d.png"],
    ]);
  });

  it("a failed flow: the first step without a screenshot failed (with Maestro's screenshot), later ones not reached", () => {
    const shots = { "01-home": "a.png" };
    expect(stepStatuses(steps, shots, false, "fail.png").map((s) => [s.status, s.image])).toEqual([
      ["passed", "a.png"],
      ["failed", "fail.png"],
      ["not reached", null],
      ["not reached", null],
    ]);
  });

  it("a passing flow with a screenshot missing reports it instead of hiding it", () => {
    const shots = { "01-home": "a.png", "02-details": "b.png", "04-month": "d.png" };
    expect(stepStatuses(steps, shots, true, null)[2].status).toBe("missing");
  });
});
