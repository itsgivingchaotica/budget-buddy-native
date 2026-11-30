// C4 (coach chat screen): the chat's building blocks (design Coach.png,
// Coach-Chat.png; SPEC_COACH_QA §8). Text only: every figure is in the server's
// reply; amounts are only made bold.
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Mascot } from "@/components/brand/Mascot";
import { PressableBox } from "@/components/brand/ui";
import { colors, fonts, minTouch, radius } from "@/constants/Theme";
import { moneyParts, sourcesLine, type ChatItem } from "@/utils/coach";

/** The mascot in a Fern circle: the header and each coach answer. */
export function CoachAvatar({ size = 36 }: { size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Mascot size={size * 1.15} />
    </View>
  );
}

export function UserBubble({ text }: { text: string }) {
  return (
    <View style={styles.userRow} accessible accessibilityLabel={`You: ${text}`}>
      <View style={styles.userBubble}>
        <Text style={styles.userText}>{text}</Text>
      </View>
    </View>
  );
}

export function CoachBubble({ item, onMakePlan }: { item: Extract<ChatItem, { kind: "coach" }>; onMakePlan: () => void }) {
  const based = sourcesLine(item.sources);
  return (
    <View style={styles.coachBlock}>
      <View style={styles.coachRow}>
        <CoachAvatar />
        <View style={styles.coachBubble} accessible accessibilityLabel={`Coach: ${item.text}`}>
          <Text style={styles.coachText}>
            {moneyParts(item.text).map((part, i) =>
              part.bold ? (
                <Text key={i} style={styles.bold}>
                  {part.text}
                </Text>
              ) : (
                part.text
              ),
            )}
          </Text>
        </View>
      </View>
      {based ? (
        <View style={styles.sources}>
          <Ionicons name="reorder-three" size={16} color={colors.dayHeader} />
          <Text style={styles.sourcesText}>{based}</Text>
        </View>
      ) : null}
      {item.actions.includes("make_plan") ? (
        <PressableBox onPress={onMakePlan} accessibilityRole="button" accessibilityLabel="Make a plan" style={styles.action}>
          <Text style={styles.actionText}>Make a plan</Text>
          <Ionicons name="arrow-forward" size={16} color={colors.pine} />
        </PressableBox>
      ) : null}
    </View>
  );
}

export function ErrorBubble({ item, onRetry }: { item: Extract<ChatItem, { kind: "error" }>; onRetry: () => void }) {
  return (
    <View style={styles.coachBlock}>
      <View style={styles.coachRow}>
        <CoachAvatar />
        <View style={[styles.coachBubble, styles.errorBubble]} accessible accessibilityLabel={`Coach: ${item.text}`}>
          <View style={styles.errorHead}>
            <Ionicons name="alert-circle" size={18} color={colors.emberDark} />
            <Text style={[styles.coachText, styles.errorText]}>{item.text}</Text>
          </View>
        </View>
      </View>
      {item.retryable ? (
        <PressableBox onPress={onRetry} accessibilityRole="button" accessibilityLabel="Retry" style={styles.action}>
          <Ionicons name="refresh" size={16} color={colors.pine} />
          <Text style={styles.actionText}>Retry</Text>
        </PressableBox>
      ) : null}
    </View>
  );
}

/** Three dots while the coach answers (§8 "typing indicator"). */
export function TypingBubble() {
  return (
    <View style={styles.coachRow} accessible accessibilityLabel="The coach is answering">
      <CoachAvatar />
      <View style={[styles.coachBubble, styles.typing]}>
        <View style={[styles.dot, { backgroundColor: colors.moss }]} />
        <View style={[styles.dot, { backgroundColor: colors.moss, opacity: 0.7 }]} />
        <View style={[styles.dot, { backgroundColor: colors.moss, opacity: 0.4 }]} />
      </View>
    </View>
  );
}

export function StarterChip({ text, onPress, disabled }: { text: string; onPress: () => void; disabled?: boolean }) {
  return (
    <PressableBox onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={text} style={styles.chip}>
      <Text style={styles.chipText}>{text}</Text>
    </PressableBox>
  );
}

const styles = StyleSheet.create({
  avatar: { backgroundColor: colors.fern, alignItems: "center", justifyContent: "flex-end", overflow: "hidden" },
  userRow: { flexDirection: "row", justifyContent: "flex-end", paddingLeft: 48 },
  userBubble: { backgroundColor: colors.pine, borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 12 },
  userText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.white },
  coachBlock: { gap: 6 },
  coachRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingRight: 24 },
  coachBubble: { flexShrink: 1, backgroundColor: colors.card, borderRadius: 20, borderBottomLeftRadius: 6, paddingHorizontal: 16, paddingVertical: 12 },
  coachText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.bark },
  bold: { fontFamily: fonts.bodySemiBold },
  sources: { flexDirection: "row", gap: 6, marginLeft: 44, alignItems: "flex-start" },
  sourcesText: { flex: 1, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.dayHeader },
  action: {
    marginLeft: 44,
    alignSelf: "flex-start",
    minHeight: minTouch,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius.chip,
    borderWidth: 1.5,
    borderColor: colors.pine,
    backgroundColor: colors.card,
  },
  actionText: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: colors.pine },
  errorBubble: { backgroundColor: colors.reviewChip },
  errorHead: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  errorText: { flex: 1, color: colors.emberDark },
  typing: { flexDirection: "row", gap: 6, paddingVertical: 16 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  chip: {
    minHeight: minTouch,
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  chipText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.bark },
});
