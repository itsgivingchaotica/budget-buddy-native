// C6 (plan approval screen), SPEC_ONBOARDING_PLAN §6.5 and §7 with D-034
// (plan draft honesty and display), screens/Onboard-4-Plan.png: the coach's
// draft plan. Every figure comes from Rails (PL1 plan drafting, PL2 plan
// approval); changes go to the draft only (PATCH) until "Approve plan".
import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { NumberInput } from "@/components/brand/NumberInput";
import { Button, Card, Chip, ErrorBox, LinkButton, Loading, NETWORK_ERROR, PressableBox } from "@/components/brand/ui";
import { Mascot } from "@/components/brand/Mascot";
import { billAmount } from "@/components/plan/BillsSection";
import { BudgetSheet } from "@/components/plan/BudgetSheet";
import { Sheet } from "@/components/plan/Sheet";
import { colors, fonts, radius } from "@/constants/Theme";
import { apiError } from "@/utils/activityApi";
import { dollarsDown } from "@/utils/money";
import { GOAL_DATE_CHOICES, goalDateLabel, monthsAhead } from "@/utils/onboarding";
import { billLine, fitLine, goalText, keptMessage, monthsLine, unplannedLine, usualText, visibleCategories } from "@/utils/planDraft";
import { adjustDraft, approveDraft, createDraft, currentPlan, type DraftBill, type DraftChanges, type DraftGoal, type PlanDraft } from "@/utils/planDraftApi";
import { parseMoneyInput } from "@/utils/plan";

const RATE_LIMITED = "You've asked for 5 plans today. Try again tomorrow, or adjust this one.";

export function PlanStep({ today, onHome, onScrollTo }: { today: string; onHome: () => void; onScrollTo?: (y: number) => void }) {
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [approved, setApproved] = useState<{ message: string | null } | null>(null);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [budgetFor, setBudgetFor] = useState<{ slug: string; name: string; amount: number } | null>(null);
  const [billFor, setBillFor] = useState<DraftBill | null>(null);
  const [dateFor, setDateFor] = useState<DraftGoal | null>(null);
  const [offsets, setOffsets] = useState({ step: 0, budgets: 0 });

  const fail = (e: unknown) => setError(apiError(e).status === 429 ? RATE_LIMITED : NETWORK_ERROR);

  // The open draft if there is one, else a new one from the coach.
  const load = useCallback(async () => {
    setError(null);
    setStale(false);
    try {
      const { plan_proposal: current } = await currentPlan();
      if (current?.status === "approved") return setApproved({ message: null });
      if (current && current.status === "draft" && !current.stale) return setDraft(current);
      setDraft(await createDraft());
    } catch (e) {
      fail(e);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    setBusy(true);
    setError(null);
    try {
      setDraft(await createDraft());
      setStale(false);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const adjust = async (changes: DraftChanges) => {
    if (!draft) return;
    const updated = await adjustDraft(draft.id, changes);
    setDraft(updated);
  };

  const approve = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const result = await approveDraft(draft.id);
      if (result.status === "stale") return setStale(true);
      const message = keptMessage(result.kept);
      if (message) setApproved({ message });
      else onHome();
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setBusy(false);
    }
  };

  if (approved) {
    return (
      <Card style={styles.done}>
        <Mascot size={110} />
        <Text style={styles.doneTitle} accessibilityRole="header">
          Your plan is approved
        </Text>
        {approved.message ? <Text style={styles.doneBody}>{approved.message}</Text> : null}
        <Button label="Go to Home" onPress={onHome} />
      </Card>
    );
  }
  if (stale) {
    return (
      <Card style={styles.done}>
        <Text style={styles.doneTitle} accessibilityRole="header">
          Your plan needs a refresh
        </Text>
        <Text style={styles.doneBody}>Your numbers changed since I drafted this. I&apos;ll draft it again from the latest data.</Text>
        {error ? <ErrorBox message={error} /> : null}
        <Button label="Refresh my plan" onPress={refresh} busy={busy} />
      </Card>
    );
  }
  if (!draft) return error ? <ErrorBox message={error} onRetry={load} /> : <Loading />;

  const { shown, hidden } = visibleCategories(draft.categories, expanded);
  const fit = fitLine(draft);
  const unplanned = unplannedLine(draft);
  const goals = [...draft.goals].sort((a, b) => draft.goal_order.indexOf(a.key) - draft.goal_order.indexOf(b.key));

  return (
    <View
      testID="plan-step"
      style={styles.wrap}
      onLayout={(e) => {
        // Read the event now: React Native clears it before a state updater runs.
        const y = e.nativeEvent.layout.y;
        setOffsets((o) => ({ ...o, step: y }));
      }}
    >
      <View style={styles.coach}>
        <Mascot size={56} />
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>{draft.intro}</Text>
          <Text style={styles.months}>{monthsLine(draft.months)}</Text>
        </View>
      </View>

      <Card style={styles.card}>
        <View
          testID="plan-budgets"
          onLayout={(e) => {
            const y = e.nativeEvent.layout.y;
            setOffsets((o) => ({ ...o, budgets: y }));
          }}
          style={styles.cardHead}
        >
          <Text style={styles.cardTitle} accessibilityRole="header">
            Everyday budgets
          </Text>
          <Text style={styles.perMonth}>per month</Text>
        </View>
        {shown.map((c) => {
          const changed = c.option === "trim" || c.option === "stretch";
          return (
            <PressableBox
              key={c.category}
              onPress={() => setBudgetFor({ slug: c.category, name: c.name, amount: Math.round(Number(c.amount)) })}
              accessibilityRole="button"
              accessibilityLabel={`${c.name}, ${dollarsDown(c.amount)} a month. ${usualText(c)}. Adjust`}
              style={styles.row}
            >
              <View style={styles.rowText}>
                <Text style={styles.rowName}>{c.name}</Text>
                <Text style={[styles.rowSub, changed && styles.changed]}>{usualText(c)}</Text>
                {changed && c.reason ? <Text style={[styles.rowSub, styles.changed]}>{c.reason}</Text> : null}
              </View>
              <Text style={styles.rowAmount}>{dollarsDown(c.amount)}</Text>
            </PressableBox>
          );
        })}
        {hidden > 0 ? <LinkButton label={`Show ${hidden} more ${hidden === 1 ? "category" : "categories"}`} onPress={() => setExpanded(true)} /> : null}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          Bills
        </Text>
        {draft.bills.length === 0 ? <Text style={styles.rowSub}>No regular bills in this plan.</Text> : null}
        {draft.bills.map((b) => (
          <PressableBox
            key={b.key}
            onPress={() => setBillFor(b)}
            accessibilityRole="button"
            accessibilityLabel={`${billLine(b)}, ${billAmount(b.amount)}${b.included ? "" : ", left out"}. Edit`}
            style={styles.row}
          >
            <Text style={[styles.billText, !b.included && styles.off]}>{billLine(b)}</Text>
            <Text style={[styles.rowAmount, !b.included && styles.off]}>{b.included ? billAmount(b.amount) : "Left out"}</Text>
          </PressableBox>
        ))}
      </Card>

      {goals.length > 0 ? (
        <Card style={styles.card}>
          <Text style={styles.cardTitle} accessibilityRole="header">
            Goals
          </Text>
          {goals.map((g, i) => {
            const t = goalText(g, today);
            return (
              <View key={g.key} style={[styles.goal, i > 0 && styles.divider]}>
                <View style={styles.goalTop}>
                  <Text style={styles.rowName}>{t.title}</Text>
                  <Text style={styles.goalHead}>{t.headline}</Text>
                </View>
                <Text style={styles.rowSub}>{t.line}</Text>
                {t.whatIf ? <Text style={styles.whatIf}>{t.whatIf}</Text> : null}
                {t.addDate ? <LinkButton label="Add a date" onPress={() => setDateFor(g)} /> : null}
              </View>
            );
          })}
        </Card>
      ) : null}

      <View style={[styles.fit, fit.over && styles.fitOver]}>
        <Text style={[styles.fitText, fit.over && styles.fitOverText]}>{fit.text}</Text>
        {unplanned ? <Text style={styles.unplanned}>{unplanned}</Text> : null}
      </View>

      <Text style={styles.footer}>Nothing is saved until you approve. Estimates assume a fixed APR and no new charges.</Text>
      {error ? <ErrorBox message={error} /> : null}
      <View style={styles.buttons}>
        <Button
          label="Adjust"
          variant="secondary"
          onPress={() => {
            setExpanded(true);
            onScrollTo?.(offsets.step + offsets.budgets);
          }}
          style={styles.flex}
        />
        <Button label="Approve plan" onPress={approve} busy={busy} disabled={busy} style={styles.flex} />
      </View>

      <BudgetSheet
        target={budgetFor}
        onClose={() => setBudgetFor(null)}
        onSaved={() => setBudgetFor(null)}
        onSave={(slug, amount) => adjust({ budgets: [{ category: slug, amount: String(amount) }] })}
        note="Changes this draft only. Nothing is saved until you approve."
      />
      <BillDraftSheet bill={billFor} onClose={() => setBillFor(null)} onSave={(changes) => adjust({ bills: [changes] }).then(() => setBillFor(null))} />
      <GoalDateSheet
        goal={dateFor}
        today={today}
        onClose={() => setDateFor(null)}
        onSave={(date) => adjust({ goals: [{ key: dateFor!.key, date }] }).then(() => setDateFor(null))}
      />
    </View>
  );
}

/** Edit a bill on the draft: its name (D-034), amount, or leave it out. */
function BillDraftSheet({
  bill,
  onClose,
  onSave,
}: {
  bill: DraftBill | null;
  onClose: () => void;
  onSave: (changes: { key: string; name: string; amount: string; included: boolean }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [included, setIncluded] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bill) return;
    setName(bill.name);
    setAmount(bill.amount);
    setIncluded(bill.included);
    setError(null);
  }, [bill]);

  const money = parseMoneyInput(amount);
  const valid = name.trim() !== "" && money !== null && Number(money) > 0;
  const save = async () => {
    if (!bill || !valid) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ key: bill.key, name: name.trim(), amount: money!, included });
    } catch {
      setError("Couldn't save that. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet visible={!!bill} title="Edit bill" onClose={onClose}>
      <Text style={styles.label}>Name</Text>
      <TextInput value={name} onChangeText={setName} accessibilityLabel="Bill name" style={styles.input} maxLength={80} />
      <Text style={styles.label}>Amount each month</Text>
      <NumberInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" accessibilityLabel="Bill amount" style={styles.input} />
      <View style={styles.chips}>
        <Chip size="large" label="In the plan" selected={included} onPress={() => setIncluded(true)} />
        <Chip size="large" label="Leave it out" selected={!included} onPress={() => setIncluded(false)} />
      </View>
      {error ? <ErrorBox message={error} /> : null}
      <Button label="Save to the draft" onPress={save} busy={saving} disabled={!valid || saving} />
    </Sheet>
  );
}

/** D-034: give an undated goal a date; Rails (G2) then works out the weekly amount. */
function GoalDateSheet({ goal, today, onClose, onSave }: { goal: DraftGoal | null; today: string; onClose: () => void; onSave: (date: string) => Promise<void> }) {
  const [date, setDate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDate(null);
    setError(null);
  }, [goal]);

  const save = async () => {
    if (!date) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(date);
    } catch {
      setError("Couldn't save that. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet visible={!!goal} title="Add a date" onClose={onClose}>
      <Text style={styles.label}>When do you want {goal?.name || "this goal"}?</Text>
      <View style={styles.chips}>
        {GOAL_DATE_CHOICES.map((m) => {
          const d = monthsAhead(today, m);
          return <Chip key={m} size="large" label={goalDateLabel(d, today)} selected={date === d} onPress={() => setDate(d)} />;
        })}
      </View>
      {error ? <ErrorBox message={error} /> : null}
      <Button label="Save to the draft" onPress={save} busy={saving} disabled={!date || saving} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  flex: { flex: 1 },
  coach: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  bubble: { flex: 1, backgroundColor: colors.card, borderRadius: 20, borderTopLeftRadius: 6, paddingHorizontal: 16, paddingVertical: 12, gap: 6 },
  bubbleText: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.bark },
  months: { fontFamily: fonts.body, fontSize: 14, color: colors.barkSecondary },
  card: { padding: 18, gap: 12 },
  cardHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  cardTitle: { fontFamily: fonts.heading, fontSize: 22, color: colors.bark },
  perMonth: { fontFamily: fonts.body, fontSize: 15, color: colors.barkSecondary },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  rowText: { flex: 1, gap: 2 },
  rowName: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.bark },
  rowSub: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.barkSecondary },
  changed: { color: colors.chestnut },
  rowAmount: { fontFamily: fonts.bodySemiBold, fontSize: 18, color: colors.bark },
  billText: { flex: 1, fontFamily: fonts.body, fontSize: 16, color: colors.bark },
  off: { color: colors.barkSecondary, textDecorationLine: "line-through" },
  goal: { gap: 6, paddingTop: 4 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14 },
  goalTop: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  goalHead: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.bark, flexShrink: 1, textAlign: "right" },
  whatIf: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.pine, backgroundColor: colors.fern, borderRadius: radius.card, padding: 14 },
  fit: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, gap: 6 },
  fitOver: { backgroundColor: colors.reviewChip },
  fitText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.pine },
  fitOverText: { color: colors.chestnut },
  unplanned: { fontFamily: fonts.body, fontSize: 15, color: colors.bark },
  footer: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.barkSecondary, textAlign: "center" },
  buttons: { flexDirection: "row", gap: 12 },
  done: { padding: 24, gap: 14, alignItems: "center" },
  doneTitle: { fontFamily: fonts.heading, fontSize: 24, color: colors.bark, textAlign: "center" },
  doneBody: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.barkSecondary, textAlign: "center" },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.bark },
  input: { minHeight: 48, borderRadius: radius.button, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 17, color: colors.bark },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
