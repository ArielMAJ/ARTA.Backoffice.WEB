import { useEffect, useState } from "react";
import { Animated, Platform, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/lib/theme";
import { go } from "./motion";

/** The shape of what is coming, with a light that passes over it. */
export function Skeleton({
  height,
  width = "100%",
}: {
  height: number;
  width?: number | `${number}%`;
}) {
  const theme = useTheme();
  const [light] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const pass = Animated.loop(
      Animated.sequence([go(light, 1, 700), go(light, 0, 700)])
    );
    pass.start();
    return () => pass.stop();
  }, [light]);
  return (
    <Animated.View
      aria-hidden
      style={{
        height,
        width,
        borderRadius: 8,
        backgroundColor: theme.edge,
        opacity: light.interpolate({
          inputRange: [0, 1],
          outputRange: [0.55, 1],
        }),
      }}
    />
  );
}

/** Rows of a list that is still coming. */
export function SkeletonList({ rows = 5, height = 76 }) {
  const { t } = useTranslation();
  return (
    <View accessibilityLabel={t("common.loading")} style={{ gap: 10 }}>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} height={height} />
      ))}
    </View>
  );
}

/** Numbers of the same width, so that the columns stay aligned. Only on the web */
export const aligned = Platform.select({
  web: { fontVariant: ["tabular-nums" as const] },
  default: { fontVariant: ["tabular-nums" as const] },
});
