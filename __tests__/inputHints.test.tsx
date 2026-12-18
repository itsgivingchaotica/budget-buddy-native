// K-8 (input hints too faint to read): every input hint uses colors.hint, a
// colour with accessible contrast (WCAG AA: at least 4.5:1) against the white
// fields and the birch background. iOS's own placeholder colour is about 1.7:1.
import fs from "fs";
import path from "path";
import React from "react";
import { TextInput } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { NumberInput } from "@/components/brand/NumberInput";
import { colors } from "@/constants/Theme";

// WCAG 2 relative luminance and contrast ratio.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("K-8: input hints are readable", () => {
  it("contrast maths matches known values (black on white 21:1; white on white 1:1)", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
  });

  it("colors.hint passes AA on white (6.28:1) and on birch (5.58:1), and stays lighter than typed text", () => {
    expect(contrast(colors.hint, colors.white)).toBeCloseTo(6.28, 2);
    expect(contrast(colors.hint, colors.birch)).toBeCloseTo(5.58, 2);
    expect(contrast(colors.hint, colors.white)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.bark, colors.white)).toBeGreaterThan(contrast(colors.hint, colors.white) + 5);
  });

  it("NumberInput uses colors.hint by default", () => {
    render(<NumberInput accessibilityLabel="Debt balance" placeholder="Balance" />);
    expect(screen.UNSAFE_getByType(TextInput).props.placeholderTextColor).toBe(colors.hint);
  });

  it("every TextInput with a hint, in app/ and components/, sets placeholderTextColor={colors.hint}", () => {
    const root = path.join(__dirname, "..");
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (p.endsWith(".tsx")) files.push(p);
      }
    };
    ["app", "components"].forEach((d) => walk(path.join(root, d)));
    const missing: string[] = [];
    let checked = 0;
    for (const f of files) {
      const src = fs.readFileSync(f, "utf8");
      for (const m of src.matchAll(/<TextInput\b[\s\S]*?\/>/g)) {
        if (!/\bplaceholder=/.test(m[0])) continue;
        checked++;
        if (!m[0].includes("placeholderTextColor={colors.hint}")) missing.push(path.relative(root, f));
      }
      for (const m of src.matchAll(/<NumberInput\b[\s\S]*?\/>/g)) {
        if (/placeholderTextColor=/.test(m[0]) && !m[0].includes("placeholderTextColor={colors.hint}")) missing.push(path.relative(root, f));
      }
    }
    expect(missing).toEqual([]);
    expect(checked).toBeGreaterThanOrEqual(6); // coach, new account, bill and goal names, bill sheet, set-aside note
  });
});
