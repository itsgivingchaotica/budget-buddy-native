// K-7 (number keyboard can't be closed in onboarding): every number field has a
// Done bar; the screens around them close the keyboard on scroll and keep taps
// working while it's open.
import fs from "fs";
import path from "path";
import React from "react";
import { InputAccessoryView, Keyboard, ScrollView, Text, TextInput } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { NumberInput } from "@/components/brand/NumberInput";
import { Sheet } from "@/components/plan/Sheet";

jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);

describe("K-7: number fields can always be closed", () => {
  it("NumberInput: a decimal keypad with a Done bar (its own id) that closes the keyboard", () => {
    const dismiss = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    render(<NumberInput accessibilityLabel="Emergency fund amount" value="1000" onChangeText={() => {}} />);
    const input = screen.UNSAFE_getByType(TextInput);
    const bar = screen.UNSAFE_getByType(InputAccessoryView);
    expect(input.props.keyboardType).toBe("decimal-pad");
    expect(input.props.inputAccessoryViewID).toBeTruthy();
    expect(bar.props.nativeID).toBe(input.props.inputAccessoryViewID);
    fireEvent.press(screen.getByRole("button", { name: "Done, close the keyboard" }));
    expect(dismiss).toHaveBeenCalled();
    dismiss.mockRestore();
  });

  it("NumberInput keeps a given keypad (whole dollars) and gives each field its own bar", () => {
    render(
      <>
        <NumberInput accessibilityLabel="Budget" keyboardType="number-pad" />
        <NumberInput accessibilityLabel="Bill amount" />
      </>,
    );
    const [budget, bill] = screen.UNSAFE_getAllByType(TextInput);
    expect(budget.props.keyboardType).toBe("number-pad");
    expect(budget.props.inputAccessoryViewID).not.toBe(bill.props.inputAccessoryViewID);
  });

  it("the Plan sheets (budget, bill, set-aside) close the keyboard on scroll and keep taps working", () => {
    render(
      <Sheet visible title="Dining Out budget" onClose={() => {}}>
        <Text>body</Text>
      </Sheet>,
    );
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(scroll.props.keyboardDismissMode).toBe("on-drag");
    expect(scroll.props.keyboardShouldPersistTaps).toBe("handled");
  });

  it("onboarding's scroll view closes the keyboard on scroll and keeps taps working", () => {
    const source = fs.readFileSync(path.join(__dirname, "../app/onboarding/index.tsx"), "utf8");
    expect(source).toMatch(/<ScrollView[^>]*keyboardShouldPersistTaps="handled"[^>]*keyboardDismissMode="on-drag"/);
  });

  it("every number field in the app uses NumberInput (no bare TextInput with a keypad)", () => {
    const files: string[] = [];
    const walk = (dir: string) =>
      fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (p.endsWith(".tsx")) files.push(p);
      });
    ["../app", "../components"].forEach((d) => walk(path.join(__dirname, d)));
    const offenders = files.filter((f) => !f.endsWith("NumberInput.tsx")).flatMap((f) => {
      const src = fs.readFileSync(f, "utf8");
      const elements = src.match(/<TextInput\b[^>]*?\/>/gs) ?? [];
      return elements.filter((el) => /keyboardType=/.test(el)).map(() => path.relative(path.join(__dirname, ".."), f));
    });
    expect(offenders).toEqual([]);
    const numberFields = files.reduce((n, f) => n + (fs.readFileSync(f, "utf8").match(/<NumberInput\b/g) ?? []).length, 0);
    expect(numberFields).toBeGreaterThanOrEqual(10); // onboarding 7, Plan 3
  });
});
