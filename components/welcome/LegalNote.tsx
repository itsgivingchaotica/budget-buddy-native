import React from "react";
import { Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScreenHeader } from "@/components/brand/ui";
import { colors, fonts } from "@/constants/Theme";

export type LegalKind = "terms" | "privacy";

/** A labelled bullet: the label is bold, then the text. */
type Bullet = { label: string; text: string };
type Section = { heading?: string; paragraphs?: string[]; bullets?: Bullet[]; after?: string[] };

export const PRIVACY_EMAIL = "privacy@siobhan-ebert.dev";

/**
 * Terms (MVP note, SCREENS_WELCOME.md §4.3) and the privacy note (PRIV1,
 * privacy basics, server #86). The privacy text is the Planner's approved
 * wording (2026-12-13); its facts come from D-016 (files discarded), D-025
 * (coach chats not saved), D-026 (what Claude sees), D-046 (backups up to
 * 37 days) and Anthropic's API data terms, cited in the PR.
 */
export const LEGAL_NOTES: Record<LegalKind, { title: string; sections: Section[] }> = {
  terms: {
    title: "Terms",
    sections: [
      {
        paragraphs: [
          "Budget Buddy is a portfolio project, not financial advice.",
          "It helps you see and plan your spending from bank exports you choose to upload. Check anything important with your bank.",
        ],
      },
    ],
  },
  privacy: {
    title: "Your privacy",
    sections: [
      {
        heading: "What we store",
        paragraphs: [
          "Your name and email; your accounts and the transactions from the files you import (the files themselves are read, then discarded); your budgets, bills and goals; and your answers to the setup questions.",
          "Coach chats aren't saved: they disappear when you close the app.",
        ],
      },
      {
        heading: "How it's protected",
        paragraphs: [
          "Everything travels over HTTPS and is stored encrypted on Amazon Web Services in the US. We back it up every night; each backup is encrypted and kept for up to 37 days. Only the app's owner can reach the servers.",
          "No ads, no analytics, and your data is never sold.",
        ],
      },
      {
        heading: "Who sees what",
        bullets: [
          { label: "Amazon Web Services", text: "hosts the app and its backups." },
          { label: "Kinde", text: "handles sign-in. It sees your name and email, not your transactions." },
          {
            label: "Anthropic (Claude), sorting transactions:",
            text: "when our own rules can't tell which category a transaction belongs to, its description, amount and account type are sent to Claude.",
          },
          {
            label: "Anthropic (Claude), the coach:",
            text: "your questions are sent to Claude, together with the figures the coach looks up for you. Those figures can include category, bill and goal names.",
          },
        ],
        after: [
          "When Claude suggests setup questions or drafts your plan, it sees your setup choices and category names only, never amounts, merchant names or descriptions.",
          "Anthropic deletes this data within 30 days and doesn't use it to train its models. It keeps data flagged for misuse for longer, as its policy says.",
        ],
      },
      {
        heading: "Export or delete your data",
        paragraphs: [
          `Email ${PRIVACY_EMAIL} (forwarded by Cloudflare). We'll send you a copy of all your data, or delete it all. Deleted data stays in backups until they expire, for up to 37 days.`,
        ],
      },
    ],
  },
};

/**
 * A simple in-app note (Birch, back button). Opened from Welcome's legal line
 * (no sign-in needed) and, for privacy, from the account sheet.
 */
export function LegalNote({ kind, onClose }: { kind: LegalKind | null; onClose: () => void }) {
  const note = kind ? LEGAL_NOTES[kind] : null;
  return (
    <Modal visible={!!note} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <ScrollView contentContainerStyle={styles.content}>
          {note ? (
            <>
              <ScreenHeader backLabel="Back" title={note.title} onBack={onClose} />
              {note.sections.map((s, i) => (
                <View key={s.heading ?? i} style={styles.section}>
                  {s.heading ? (
                    <Text style={styles.heading} accessibilityRole="header">
                      {s.heading}
                    </Text>
                  ) : null}
                  {(s.paragraphs ?? []).map((p) => (
                    <Text key={p} style={styles.paragraph}>
                      {p}
                    </Text>
                  ))}
                  {(s.bullets ?? []).map((b) => (
                    <View key={b.label} style={styles.bullet}>
                      <Text style={styles.dot} accessibilityElementsHidden importantForAccessibility="no">
                        •
                      </Text>
                      <Text style={styles.paragraph}>
                        <Text style={styles.label}>{b.label}</Text> {b.text}
                      </Text>
                    </View>
                  ))}
                  {(s.after ?? []).map((p) => (
                    <Text key={p} style={styles.paragraph}>
                      {p}
                    </Text>
                  ))}
                </View>
              ))}
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.birch },
  content: { padding: 24, gap: 20 },
  section: { gap: 10 },
  heading: { fontFamily: fonts.heading, fontSize: 20, color: colors.bark },
  paragraph: { flexShrink: 1, fontFamily: fonts.body, fontSize: 17, lineHeight: 25, color: colors.bark },
  label: { fontFamily: fonts.bodySemiBold },
  bullet: { flexDirection: "row", gap: 8 },
  dot: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25, color: colors.bark },
});
