import { router, useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { CreditsPart } from "@/components/Credits";
import { FeaturesPart } from "@/components/Features";
import { KeysPart } from "@/components/Keys";
import { LoginsPart, StartLogins } from "@/components/Logins";
import { SkeletonList } from "@/components/Marks";
import { PlansPart } from "@/components/Plans";
import {
  Button,
  Choice,
  Empty,
  Fetched,
  Notice,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useApps } from "@/lib/data";
import type { App, Apps } from "@/lib/types";

const PARTS = ["logins", "features", "credits", "plans", "keys"] as const;
type Part = (typeof PARTS)[number];

export default function AppPage() {
  const { t } = useTranslation();
  const { id, part: asked } = useLocalSearchParams<{
    id: string;
    part: string;
  }>();
  const apps = useApps();
  const found = apps.data?.apps.find((one) => one.id === id)?.logins;
  const parts = PARTS.filter((one) => {
    const service = one === "plans" ? "billing" : one;
    // The ones that came after only appear where they are taken care of
    return (
      (service !== "logins" && service !== "billing") ||
      apps.data?.services.includes(service)
    );
  });
  const part = PARTS.find((one) => one === asked) ?? "features";
  return (
    <Screen
      title={found?.name ?? id}
      subtitle={found ? `${id} · ${found.url}` : undefined}
    >
      <View style={{ maxWidth: 640 }}>
        <Choice<Part>
          name={t("apps.parts")}
          options={parts.map((value) => ({
            value,
            label: t(`parts.${value}`),
          }))}
          value={part}
          onChange={(next) => router.setParams({ part: next })}
        />
      </View>
      <Fetched query={apps} placeholder={<SkeletonList rows={3} />}>
        {(data) => <PartOf key={part} id={id} part={part} data={data} />}
      </Fetched>
    </Screen>
  );
}

function PartOf({ id, part, data }: { id: string; part: Part; data: Apps }) {
  const { t } = useTranslation();
  const app: App | undefined = data.apps.find((one) => one.id === id);
  if (!app) return <Empty message={t("apps.notHere")} />;
  if (part === "keys") return <KeysPart app={app} />;
  const service =
    part === "features" ? "flags" : part === "plans" ? "billing" : part;
  if (data.unavailable.includes(service)) {
    return (
      <Notice tone="late">
        {t("apps.unavailable", { service: t(`services.${service}`) })}
      </Notice>
    );
  }
  if (part === "logins") {
    return app.logins ? (
      <LoginsPart app={id} logins={app.logins} />
    ) : (
      <StartLogins app={id} />
    );
  }
  if (!app[service]) {
    return (
      <Empty message={t(`apps.no.${service as "flags"}`)}>
        <Text tone="muted">{t("keys.notThere")}</Text>
        <Row>
          <Button
            label={t("parts.keys")}
            onPress={() => router.setParams({ part: "keys" })}
          />
        </Row>
      </Empty>
    );
  }
  if (part === "plans") return <PlansPart app={id} />;
  return part === "features" ? (
    <FeaturesPart app={id} />
  ) : (
    <CreditsPart app={id} />
  );
}
