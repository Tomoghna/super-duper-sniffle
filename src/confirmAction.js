import { Alert, Platform } from "react-native";

export function confirmAction(title, message, confirmLabel, onConfirm, options = {}) {
  const { cancelLabel = "Cancel", destructive = false } = options;
  if (Platform.OS === "web") {
    if (globalThis.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }

  Alert.alert(title, message, [
    { text: cancelLabel, style: "cancel" },
    { text: confirmLabel, style: destructive ? "destructive" : "default", onPress: onConfirm },
  ]);
}
