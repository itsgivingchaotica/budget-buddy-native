// K-7 (number keyboard can't be closed in onboarding): iOS's number and
// decimal keypads have no Return or Done key, so once open they covered the
// chips and buttons below. Every number field uses this input: a TextInput
// (decimal keypad by default) with a Done bar above the keypad that closes it.
// Screens around these fields also close the keyboard on scroll
// (keyboardDismissMode="on-drag") and keep taps working while it's open
// (keyboardShouldPersistTaps="handled").
import React, { useId } from "react";
import { InputAccessoryView, Keyboard, Platform, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { PressableBox } from "@/components/brand/ui";
import { colors, fonts, minTouch } from "@/constants/Theme";

// K-8 (input hints too faint to read): hints default to colors.hint, since
// iOS's own placeholder colour is far too pale on our white fields.
export function NumberInput({ keyboardType = "decimal-pad", placeholderTextColor = colors.hint, ...props }: TextInputProps) {
  const barId = `number-done-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const ios = Platform.OS === "ios";
  return (
    <>
      <TextInput {...props} keyboardType={keyboardType} placeholderTextColor={placeholderTextColor} inputAccessoryViewID={ios ? barId : undefined} />
      {ios ? (
        <InputAccessoryView nativeID={barId}>
          <View style={styles.bar}>
            <PressableBox onPress={() => Keyboard.dismiss()} accessibilityRole="button" accessibilityLabel="Done, close the keyboard" style={styles.done}>
              <Text style={styles.doneText}>Done</Text>
            </PressableBox>
          </View>
        </InputAccessoryView>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", justifyContent: "flex-end", backgroundColor: colors.birch, borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 12 },
  done: { minHeight: minTouch, minWidth: minTouch, paddingHorizontal: 12, justifyContent: "center", alignItems: "center" },
  doneText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.pine },
});
