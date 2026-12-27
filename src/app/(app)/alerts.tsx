import { useTranslation } from "react-i18next";
import { SkeletonList } from "@/components/Marks";
import { Fetched, Notice, Panel, Screen, Toggle } from "@/components/ui";
import { useAlerts, useChangeAlerts } from "@/lib/data";

const KINDS = ["signups", "payments", "limits"] as const;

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
              {KINDS.filter((kind) => found[kind] !== undefined).map((kind) => (
                <Toggle
                  key={kind}
                  label={t(`alerts.${kind}`)}
                  tip={t(`alerts.${kind}Tip`)}
                  // Moves at once, and goes back if it isn't saved
                  value={
                    !!{ ...found, ...(change.isPending && change.variables) }[
                      kind
                    ]
                  }
                  onChange={(isOn) => {
                    if (!change.isPending) change.mutate({ [kind]: isOn });
                  }}
                />
              ))}
            </Panel>
            {change.error && <Notice>{change.error.message}</Notice>}
          </>
        )}
      </Fetched>
    </Screen>
  );
}
