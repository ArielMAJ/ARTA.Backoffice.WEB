import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "@/lib/theme";
import { Avatar, Icon, Text } from "./ui";

/** One of a list, which opens its own page when it has one. */
export function Line({
  title,
  text,
  mark,
  avatar,
  right,
  first,
  onPress,
}: {
  title: string;
  text?: string;
  mark?: ReactNode;
  avatar?: boolean;
  right?: string;
  first?: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? "link" : undefined}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 58,
        paddingVertical: 9,
        borderTopWidth: first ? 0 : 1,
        borderColor: theme.edge,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {avatar && <Avatar name={title} />}
      <View style={{ flex: 1, gap: 1 }}>
        <Text kind="strong" numberOfLines={1}>
          {title}
        </Text>
        {!!text && (
          <Text kind="small" tone="muted" numberOfLines={onPress ? 1 : 3}>
            {text}
          </Text>
        )}
      </View>
      {mark}
      {!!right && (
        <Text kind="small" tone="muted">
          {right}
        </Text>
      )}
      {onPress && <Icon name="chevron-right" color={theme.muted} />}
    </Pressable>
  );
}

/** What is different about it, such as being blocked. */
export function Tag({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: 9,
        paddingVertical: 2,
        borderRadius: 11,
        borderWidth: 1,
        borderColor: theme.danger,
      }}
    >
      <Text kind="small" tone="danger">
        {text}
      </Text>
    </View>
  );
}

export function Fact({ name, value }: { name: string; value: string }) {
  return (
    <View
      style={{ flexDirection: "row", justifyContent: "space-between", gap: 16 }}
    >
      <Text tone="muted">{name}</Text>
      <Text style={{ flexShrink: 1, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

export function Figure({ name, value }: { name: string; value: string }) {
  return (
    <View style={{ gap: 1 }}>
      <Text kind="small" tone="muted">
        {name}
      </Text>
      <Text kind="figure" style={{ fontSize: 24, lineHeight: 30 }}>
        {value}
      </Text>
    </View>
  );
}

/** Some numbers side by side, as many as fit in each line. */
export const Figures = ({ children }: { children: ReactNode }) => (
  <View
    style={{
      flexDirection: "row",
      flexWrap: "wrap",
      columnGap: 32,
      rowGap: 12,
    }}
  >
    {children}
  </View>
);
