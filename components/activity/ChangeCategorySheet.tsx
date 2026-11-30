// Client #22: "Change category" for a row the coach categorized (owner,
// 2026-11-30): the row summary with "Categorized by your coach", Review's
// chips (current category marked, 1-2 alternatives, More…), and before
// saving "Also updates N other rows from <merchant>" when that applies. The
// server supplies the options and the count (correction_preview) and makes
// the change (the same correction as Review, with Undo).
import React, { useEffect, useState } from "react";
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Body, Button, Chip, ErrorBox, LinkButton, Loading, NETWORK_ERROR } from "@/components/brand/ui";
import { colors, fonts, radius } from "@/constants/Theme";
import { correctionPreview, pickCategory, type CategoryRef, type CorrectionPreview, type Transaction } from "@/utils/activityApi";
import { alsoUpdatesNote } from "@/utils/byCoach";
import { formatDayWithWeekday, formatMoney } from "@/utils/format";

export type Saved = { category: CategoryRef; alsoUpdated: number; correctionId: number };

export function ChangeCategorySheet({
  transaction,
  allCategories,
  onClose,
  onSaved,
}: {
  transaction: Transaction | null;
  /** Every category the user may pick (Transfers excluded, as on Review). */
  allCategories: CategoryRef[];
  onClose: () => void;
  onSaved: (saved: Saved) => void;
}) {
  const insets = useSafeAreaInsets();
  const [options, setOptions] = useState<CorrectionPreview | null>(null);
  const [picked, setPicked] = useState<CategoryRef | null>(null);
  const [count, setCount] = useState<number | undefined>(undefined);
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fresh options each time a row is opened.
  useEffect(() => {
    setOptions(null);
    setPicked(null);
    setCount(undefined);
    setMore(false);
    setError(null);
    if (!transaction) return;
    let cancelled = false;
    correctionPreview(transaction.id)
      .then((o) => !cancelled && setOptions(o))
      .catch(() => !cancelled && setError(NETWORK_ERROR));
    return () => {
      cancelled = true;
    };
  }, [transaction]);

  const choose = async (category: CategoryRef) => {
    if (!transaction) return;
    setPicked(category);
    setCount(undefined);
    setMore(false);
    try {
      const preview = await correctionPreview(transaction.id, category.slug);
      setCount(preview.also_updates ?? 0);
      const note = alsoUpdatesNote(preview.also_updates, preview.merchant);
      AccessibilityInfo.announceForAccessibility(`${category.name} selected.${note ? ` ${note}.` : ""}`);
    } catch {
      setError(NETWORK_ERROR);
    }
  };

  const save = async () => {
    if (!transaction || !picked) return;
    setSaving(true);
    setError(null);
    try {
      const result = await pickCategory(transaction.id, picked.slug);
      onSaved({ category: picked, alsoUpdated: result.also_updated, correctionId: result.correction_id });
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setSaving(false);
    }
  };

  const money = transaction ? formatMoney(transaction.amount) : null;
  const current = options?.current ?? null;
  const note = picked && options ? alsoUpdatesNote(count, options.merchant) : null;
  const choices = more ? allCategories.filter((c) => c.slug !== current?.slug) : options?.alternatives ?? [];

  return (
    <Modal visible={!!transaction} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
        <Text style={styles.title} accessibilityRole="header">
          Change category
        </Text>
        {transaction && money ? (
          <View style={styles.summary} accessible accessibilityLabel={`${transaction.description}, ${formatDayWithWeekday(transaction.posted_on)}, ${money.text}. Categorized by your coach.`}>
            <View style={styles.topRow}>
              <Text style={styles.merchant} numberOfLines={2}>
                {transaction.description}
              </Text>
              <Text style={[styles.amount, { color: money.direction === "in" ? colors.pine : colors.bark }]}>{money.text}</Text>
            </View>
            <Body secondary>{formatDayWithWeekday(transaction.posted_on)}</Body>
            <View style={styles.byCoach}>
              <Ionicons name="sparkles-outline" size={14} color={colors.pine} />
              <Text style={styles.byCoachText}>Categorized by your coach</Text>
            </View>
          </View>
        ) : null}

        {error ? <ErrorBox message={error} /> : null}
        {!options && !error ? <Loading /> : null}

        {options ? (
          <ScrollView contentContainerStyle={styles.chips} style={styles.chipScroll}>
            {current && !more ? <Chip size="large" tone="positive" label={`${current.name} · now`} /> : null}
            {choices.map((c) => (
              <Chip key={c.id} size="large" label={c.name} selected={picked?.slug === c.slug} onPress={() => choose(c)} />
            ))}
            {!more ? <Chip size="large" label="More…" onPress={() => setMore(true)} /> : null}
          </ScrollView>
        ) : null}

        {note ? (
          <Text style={styles.note} accessibilityLiveRegion="polite">
            {note}
          </Text>
        ) : null}

        <Button
          label={saving ? "Saving…" : picked ? `Save: ${picked.name}` : "Pick a category"}
          onPress={save}
          disabled={!picked || count === undefined || saving}
          busy={saving}
        />
        <LinkButton label="Cancel" center onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(58, 42, 30, 0.35)" },
  sheet: { backgroundColor: colors.birch, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, padding: 20, gap: 12, maxHeight: "80%" },
  title: { fontFamily: fonts.heading, fontSize: 20, color: colors.bark },
  summary: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, gap: 4 },
  topRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  merchant: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.bark },
  amount: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
  byCoach: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  byCoachText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.pine },
  chipScroll: { flexGrow: 0 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  note: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: colors.chestnut },
});
