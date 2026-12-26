import { useTranslation } from "react-i18next";
import { SkeletonList } from "@/components/Marks";
import { Fetched, Notice, Panel, Screen, Toggle } from "@/components/ui";
import { useAlerts, useChangeAlerts } from "@/lib/data";

export default function AlertsPage() {
  const { t } = useTranslation();
  const alerts = useAlerts();
  const change = useChangeAlerts();
  return (
    <Screen title={t("alerts.title")} subtitle={t("alerts.text")}>
      <Fetched query={alerts} placeholder={<SkeletonList rows={1} />}>
        {(found) => (
          <>
            <Panel>
              <Toggle
                label={t("alerts.accountsOn")}
                hint={t("alerts.accountsOnHint")}
                // Moves at once, and goes back if it isn't saved
                value={(change.isPending ? change.variables : found).signups}
                onChange={(signups) => {
                  if (!change.isPending) change.mutate({ signups });
                }}
              />
            </Panel>
            {change.error && <Notice>{change.error.message}</Notice>}
          </>
        )}
      </Fetched>
    </Screen>
  );
}
