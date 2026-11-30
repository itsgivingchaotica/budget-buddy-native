import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Mascot } from "@/components/brand/Mascot";
import { PressableBox } from "@/components/brand/ui";
import { CoachAvatar, CoachBubble, ErrorBubble, StarterChip, TypingBubble, UserBubble } from "@/components/coach/ChatParts";
import { colors, fonts, minTouch, radius } from "@/constants/Theme";
import { useCoachStore } from "@/store/coach";
import { MAX_QUESTION, STARTERS } from "@/utils/coach";

/**
 * C4: the Coach tab (bb-server/docs/product/SPEC_COACH_QA.md §8, screens/Coach.png,
 * Coach-Chat.png). Ask about your money; every figure in an answer comes from the
 * server (AS1/AS2) and each answer says what it was based on. The chat lives in
 * memory only (store/coach.ts): "New chat" and log out clear it.
 */
export default function CoachScreen() {
  const router = useRouter();
  const { items, pending, send, retry, clear } = useCoachStore();
  const [draft, setDraft] = useState("");
  const scroll = useRef<ScrollView>(null);

  // §8: new answers are announced to VoiceOver.
  const last = items[items.length - 1];
  useEffect(() => {
    if (last && last.kind !== "user") AccessibilityInfo.announceForAccessibility(`Coach: ${last.text}`);
  }, [last]);

  const ask = (question: string) => {
    if (!question.trim() || pending) return;
    setDraft("");
    void send(question);
  };
  const canSend = draft.trim().length > 0 && !pending;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <CoachAvatar size={52} />
        <View style={styles.titles}>
          <Text style={styles.title} accessibilityRole="header">
            Coach
          </Text>
          <Text style={styles.subtitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{items.length ? "Answers from your numbers" : "Answers from your own numbers"}</Text>
        </View>
        {items.length ? (
          <PressableBox onPress={() => { setDraft(""); clear(); }} accessibilityRole="button" accessibilityLabel="New chat" style={styles.newChat}>
            <Text style={styles.newChatText}>New chat</Text>
          </PressableBox>
        ) : null}
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scroll}
          style={styles.flex}
          contentContainerStyle={items.length ? styles.chat : styles.empty}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        >
          {items.length === 0 ? (
            <>
              <View style={styles.hero} accessible={false} importantForAccessibility="no-hide-descendants">
                <Mascot size={120} />
              </View>
              <Text style={styles.emptyTitle} accessibilityRole="header">
                Ask me about your money
              </Text>
              <Text style={styles.emptyBody}>I look up your spending, budgets and goals, and every number I give comes straight from the app.</Text>
              <View style={styles.chips}>
                {STARTERS.map((q) => (
                  <StarterChip key={q} text={q} onPress={() => ask(q)} disabled={pending} />
                ))}
              </View>
            </>
          ) : (
            items.map((item) =>
              item.kind === "user" ? (
                <UserBubble key={item.id} text={item.text} />
              ) : item.kind === "coach" ? (
                <CoachBubble key={item.id} item={item} onMakePlan={() => router.push("/onboarding")} />
              ) : (
                <ErrorBubble key={item.id} item={item} onRetry={() => void retry()} />
              ),
            )
          )}
          {pending ? <TypingBubble /> : null}
        </ScrollView>

        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder="Ask about your money"
            placeholderTextColor={colors.barkSecondary}
            maxLength={MAX_QUESTION}
            editable={!pending}
            returnKeyType="send"
            onSubmitEditing={() => ask(draft)}
            accessibilityLabel="Ask about your money"
            accessibilityHint={pending ? "Wait for the coach's answer" : undefined}
          />
          <PressableBox
            onPress={() => ask(draft)}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send"
            accessibilityState={{ disabled: !canSend }}
            style={[styles.send, !canSend && styles.sendDisabled]}
          >
            <Ionicons name="arrow-forward" size={24} color={colors.white} />
          </PressableBox>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.birch },
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  titles: { flex: 1 },
  title: { fontFamily: fonts.heading, fontSize: 28, color: colors.bark },
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.barkSecondary },
  newChat: {
    minHeight: minTouch,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: radius.chip,
    borderWidth: 1.5,
    borderColor: colors.pine,
  },
  newChatText: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: colors.pine },
  empty: { paddingHorizontal: 20, paddingBottom: 16, gap: 12 },
  hero: { alignItems: "center", marginTop: 8 },
  emptyTitle: { fontFamily: fonts.heading, fontSize: 24, color: colors.bark, textAlign: "center" },
  emptyBody: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.barkSecondary, textAlign: "center", marginBottom: 4 },
  chips: { gap: 10 },
  chat: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 20, gap: 16 },
  inputBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.birch,
  },
  input: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.chip,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
    paddingHorizontal: 18,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.bark,
  },
  send: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.pine, alignItems: "center", justifyContent: "center" },
  sendDisabled: { backgroundColor: colors.moss, opacity: 0.5 },
});
