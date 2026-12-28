import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useTrials } from "@/lib/data";
import { shortDate } from "@/lib/dates";
import { number } from "@/lib/numbers";
import { font, useTheme } from "@/lib/theme";
import type { TrialReason } from "@/lib/types";
import { Skeleton } from "./Marks";
import { Fetched, Label, Panel, Text } from "./ui";

const REASONS: TrialReason[] = [
  "email",
  "document",
  "card",
  "browser",
  "person",
];

/** Who tried to have a second one, and who may be the same person. */
export function TrialsPanel({ app }: { app: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const trials = useTrials(app);
  return (
    <Panel>
      <Label kind="heading" tip={t("plans.trial.tip")}>
        {t("plans.trial.title")}
      </Label>
      <Fetched query={trials} placeholder={<Skeleton height={60} />}>
        {({ refused, alike, names }) => (
          <>
            <Text tone="muted">{t("plans.trial.refused")}</Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                columnGap: 32,
                rowGap: 12,
              }}
            >
              {REASONS.map((reason) => (
                <View key={reason}>
                  <Text kind="small" tone="muted">
                    {t(`plans.trial.reasons.${reason}`)}
                  </Text>
                  <Text
                    style={{
                      fontFamily: font.bold,
                      fontSize: 22,
                      lineHeight: 30,
                    }}
                  >
                    {number(refused[reason] ?? 0)}
                  </Text>
                </View>
              ))}
            </View>
            <Text kind="strong">{t("plans.trial.alike")}</Text>
            <Text tone="muted">
              {t(alike.length ? "plans.trial.alikeText" : "plans.trial.none")}
            </Text>
            <View>
              {alike.map(({ owners, began_at: days }) => (
                <View
                  key={owners.join()}
                  style={{
                    paddingVertical: 10,
                    borderTopWidth: 1,
                    borderColor: theme.edge,
                  }}
                >
                  <Text kind="strong">
                    {owners.map((id) => names[id] ?? id).join(" · ")}
                  </Text>
                  <Text kind="small" tone="muted">
                    {t("plans.trial.days", {
                      days: days.map(shortDate).join(", "),
                    })}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </Fetched>
    </Panel>
  );
}
