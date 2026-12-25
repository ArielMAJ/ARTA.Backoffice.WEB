import { type Href, Redirect, Slot, usePathname } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SkeletonList } from "@/components/Marks";
import { Navigation } from "@/components/Navigation";
import { PasswordAgain } from "@/components/PasswordAgain";
import { Button, Notice } from "@/components/ui";
import { useSession } from "@/lib/me";
import { useIsWide, useTheme } from "@/lib/theme";
import { useVisits } from "@/lib/way-back";

export default function AppLayout() {
  const { t } = useTranslation();
  const theme = useTheme();
  const session = useSession();
  if (session.data?.me) return <Pages />;
  if (session.data) return <LogInFirst left={session.data.left} />;
  return (
    <View style={{ flex: 1, padding: 24, backgroundColor: theme.ground }}>
      {session.error ? (
        <View style={{ flex: 1, justifyContent: "center", gap: 12 }}>
          <Notice>{session.error.message}</Notice>
          <Button
            label={t("common.tryAgain")}
            onPress={() => session.refetch()}
          />
        </View>
      ) : (
        <SkeletonList />
      )}
    </View>
  );
}

function Pages() {
  const wide = useIsWide();
  useVisits();
  return (
    <View style={{ flex: 1, flexDirection: wide ? "row" : "column" }}>
      <Navigation />
      <View style={{ flex: 1 }}>
        <Slot />
      </View>
      <PasswordAgain />
    </View>
  );
}

/** And come back to the same page */
function LogInFirst({ left }: { left?: boolean }) {
  const path = usePathname();
  const [from] = useState(path);
  const query = from === "/" || left ? "" : `?from=${encodeURIComponent(from)}`;
  return <Redirect href={`/login${query}` as Href} />;
}
