// An Undo toast for 5 seconds: Plan (goal set-asides, SCREENS_PLAN §5) and
// Activity ("by coach" corrections, client #22). Moved from app/(tabs)/plan.tsx.
import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text } from "react-native";
import { PressableBox } from "@/components/brand/ui";
import { colors, fonts, minTouch, radius } from "@/constants/Theme";

export const UNDO_MS = 5000;

/** "Set aside for Car fund · Undo", for 5 seconds (SCREENS_PLAN §5). */
export function UndoToast({ message, onUndo, onDone }: { message: string; onUndo: () => void; onDone: () => void }) {
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    const timer = setTimeout(onDone, UNDO_MS);
    return () => clearTimeout(timer);
  }, [opacity, onDone]);
  return (
    <Animated.View style={[styles.toast, { opacity }]} accessibilityLiveRegion="polite">
      <Text style={styles.toastText}>{message}</Text>
      <PressableBox onPress={onUndo} accessibilityRole="button" accessibilityLabel="Undo" style={styles.undo}>
        <Text style={styles.undoText}>Undo</Text>
      </PressableBox>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: { position: "absolute", left: 16, right: 16, bottom: 16, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.bark, borderRadius: radius.card, paddingLeft: 16 },
  toastText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.white },
  undo: { minHeight: minTouch + 8, paddingHorizontal: 18, justifyContent: "center" },
  undoText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.fern },
});
