import { type Href, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { AddApp } from "@/components/AddApp";
import { SkeletonList } from "@/components/Marks";
import {
  Button,
  Empty,
  Fetched,
  Icon,
  Notice,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useApps } from "@/lib/data";
import { font, useTheme } from "@/lib/theme";
import type { App, Apps } from "@/lib/types";

export default function AppsPage() {
  const { t } = useTranslation();
  const apps = useApps();
  const [adding, setAdding] = useState(false);
  return (
    <Screen
      title={t("apps.title")}
      subtitle={t("apps.text")}
      actions={
        <Button
          kind="main"
          icon="plus"
          label={t("apps.add")}
          onPress={() => setAdding(true)}
        />
      }
    >
      <Fetched query={apps} placeholder={<SkeletonList rows={3} height={86} />}>
        {(data) => <List {...data} />}
      </Fetched>
      <AddApp open={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}

function List({ apps, unavailable }: Apps) {
  const { t } = useTranslation();
  return (
    <>
      {unavailable.map((service) => (
        <Notice key={service} tone="late">
          {t("apps.unavailable", { service: t(`services.${service}`) })}
        </Notice>
      ))}
      {!apps.length && !unavailable.length && (
        <Empty message={t("apps.none")} />
      )}
      {apps.map((app) => (
        <AppRow key={app.id} app={app} />
      ))}
    </>
  );
}

function AppRow({ app }: { app: App }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { logins, credits, flags } = app;
  const parts = [
    logins &&
      (logins.is_active
        ? logins.methods.map((one) => t(`logins.methods.${one}`)).join(", ")
        : t("apps.isOff")),
    flags && t("apps.on", { count: flags.on }),
    credits && t("apps.usedToday", { count: credits.used_today }),
    credits && t("apps.owners", { count: credits.owners }),
  ].filter((part) => part !== null);
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() =>
        router.navigate(
          `/apps/${app.id}/${logins ? "logins" : flags ? "features" : "credits"}` as Href
        )
      }
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
    >
      <Panel>
        <Row gap={14}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontFamily: font.figure, fontSize: 21 }}>
              {app.id}
            </Text>
            <Row wrap gap={0}>
              {parts.map((part) => (
                <Text
                  key={part}
                  kind="small"
                  tone="muted"
                  style={{ marginRight: 18 }}
                >
                  {part}
                </Text>
              ))}
            </Row>
          </View>
          <Icon name="chevron-right" color={theme.muted} />
        </Row>
      </Panel>
    </Pressable>
  );
}
