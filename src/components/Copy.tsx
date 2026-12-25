import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { RADIUS, useTheme } from "@/lib/theme";
import { Button, Text } from "./ui";

/** A text to take somewhere else, such as a key. */
export function Copy({ label, text }: { label: string; text: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      // It can still be selected and copied by hand
      () => undefined
    );
  return (
    <View style={{ gap: 6 }}>
      <Text kind="strong">{label}</Text>
      <View
        style={{
          gap: 10,
          padding: 12,
          borderRadius: RADIUS.control,
          borderWidth: 1,
          borderColor: theme.line,
          backgroundColor: theme.sunken,
        }}
      >
        <Text
          selectable
          style={{ fontFamily: "monospace", wordBreak: "break-all" } as object}
        >
          {text}
        </Text>
        <View style={{ alignItems: "flex-start" }}>
          <Button
            label={copied ? t("common.copied") : t("common.copy")}
            icon={copied ? "check" : "copy"}
            onPress={copy}
            faces={[
              { label: t("common.copy"), icon: "copy" },
              { label: t("common.copied"), icon: "check" },
            ]}
          />
        </View>
      </View>
    </View>
  );
}
