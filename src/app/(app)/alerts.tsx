import { type ComponentProps, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import {
  Button,
  Fetched,
  Notice,
  NumberField,
  Panel,
  Row,
  Screen,
  Text,
  Toggle,
} from "@/components/ui";
import { LAST_ACCOUNT, isSame, rulesOf, withPart } from "@/lib/alerts";
import { useAlerts, useChangeAlerts } from "@/lib/data";
import { dateAndTime } from "@/lib/dates";
import type { Alerts, SignupRules, SpikeRules } from "@/lib/types";

export default function AlertsPage() {
  const { t } = useTranslation();
  const alerts = useAlerts();
  return (
    <Screen title={t("alerts.title")} subtitle={t("alerts.text")}>
      <Fetched query={alerts} placeholder={<SkeletonList rows={3} />}>
        {(found) => (
          <>
            <Notice tone={found.to ? "muted" : "late"}>
              {found.to
                ? t("alerts.to", { email: found.to })
                : t("alerts.toNobody")}
            </Notice>
            {found.to && found.mail_problem && (
              <Notice tone="late">
                {t(`alerts.problems.${found.mail_problem}`)}
              </Notice>
            )}
            <Rules key={JSON.stringify(rulesOf(found))} found={found} />
          </>
        )}
      </Fetched>
    </Screen>
  );
}

function Rules({ found }: { found: Alerts }) {
  const { t } = useTranslation();
  const saved = rulesOf(found);
  const [draft, setDraft] = useState(saved);
  const change = useChangeAlerts();
  const { signups, spikes } = draft;
  const isChanged = !isSame(draft, saved);
  const setSignups = (next: Partial<SignupRules>) =>
    setDraft({ ...draft, signups: { ...signups, ...next } });
  const setSpikes = (next: Partial<SpikeRules>) =>
    setDraft({ ...draft, spikes: { ...spikes, ...next } });
  const untilAccount = (part: "each_until" | "batch_until" | "stop_at") => ({
    value: signups[part],
    max: LAST_ACCOUNT,
    onChange: (account: number) => setSignups(withPart(signups, part, account)),
  });
  return (
    <>
      <Panel>
        <Text kind="heading">{t("alerts.accounts")}</Text>
        <Text tone="muted">
          {t("alerts.soFar", { count: found.signups_so_far })}{" "}
          {found.signups_waiting > 0 &&
            t("alerts.waiting", { count: found.signups_waiting })}
        </Text>
        <Toggle
          label={t("alerts.accountsOn")}
          hint={t("alerts.accountsOnHint")}
          value={signups.enabled}
          onChange={(enabled) => setSignups({ enabled })}
        />
        <Values open={signups.enabled}>
          <Value
            label={t("alerts.eachUntil")}
            {...untilAccount("each_until")}
          />
          <Value
            label={t("alerts.batch")}
            min={1}
            max={100}
            value={signups.batch}
            onChange={(batch) => setSignups({ batch })}
          />
          <Value
            label={t("alerts.batchUntil")}
            {...untilAccount("batch_until")}
          />
          <Value
            label={t("alerts.laterBatch")}
            min={1}
            max={100}
            value={signups.later_batch}
            onChange={(later_batch) => setSignups({ later_batch })}
          />
          <Value
            label={t("alerts.stopAt")}
            hint={t("alerts.stopAtHint")}
            {...untilAccount("stop_at")}
          />
        </Values>
      </Panel>
      <Panel>
        <Text kind="heading">{t("alerts.spikes")}</Text>
        <Text tone="muted">
          {t("alerts.spikesText")}{" "}
          {found.checked_at
            ? t("alerts.checked", { date: dateAndTime(found.checked_at) })
            : t("alerts.neverChecked")}
        </Text>
        {found.problem && (
          <Notice tone="late">{t(`alerts.problems.${found.problem}`)}</Notice>
        )}
        <Toggle
          label={t("alerts.traffic")}
          hint={t("alerts.trafficHint")}
          value={spikes.traffic}
          onChange={(traffic) => setSpikes({ traffic })}
        />
        <Values open={spikes.traffic}>
          <Value
            label={t("alerts.trafficTimes")}
            min={2}
            max={100}
            value={spikes.traffic_times}
            onChange={(traffic_times) => setSpikes({ traffic_times })}
          />
          <Value
            label={t("alerts.trafficMinimum")}
            hint={t("alerts.trafficMinimumHint")}
            min={10}
            max={1_000_000}
            step={10}
            value={spikes.traffic_minimum}
            onChange={(traffic_minimum) => setSpikes({ traffic_minimum })}
          />
        </Values>
        <Toggle
          label={t("alerts.errors")}
          hint={t("alerts.errorsHint")}
          value={spikes.errors}
          onChange={(errors) => setSpikes({ errors })}
        />
        <Values open={spikes.errors}>
          <Value
            label={t("alerts.errorsPercent")}
            min={1}
            max={100}
            value={spikes.errors_percent}
            onChange={(errors_percent) => setSpikes({ errors_percent })}
          />
          <Value
            label={t("alerts.errorsMinimum")}
            min={1}
            max={100_000}
            value={spikes.errors_minimum}
            onChange={(errors_minimum) => setSpikes({ errors_minimum })}
          />
        </Values>
        <Values open={spikes.traffic || spikes.errors}>
          <Value
            label={t("alerts.quietHours")}
            hint={t("alerts.quietHoursHint")}
            min={1}
            max={168}
            value={spikes.quiet_hours}
            onChange={(quiet_hours) => setSpikes({ quiet_hours })}
          />
        </Values>
      </Panel>
      {change.error && <Notice>{change.error.message}</Notice>}
      <Row style={{ justifyContent: "flex-end" }} wrap>
        <Text kind="small" tone="muted" style={{ flex: 1, minWidth: 160 }}>
          {t(isChanged ? "logins.notSaved" : "logins.allSaved")}
        </Text>
        {isChanged && (
          <Button
            label={t("logins.undo")}
            onPress={() => {
              setDraft(saved);
              change.reset();
            }}
          />
        )}
        <Button
          kind="main"
          label={t("common.save")}
          disabled={!isChanged}
          busy={change.isPending}
          onPress={() => change.mutate(draft)}
        />
      </Row>
    </>
  );
}

/** All of the same size, with room for the largest one */
const Value = (props: ComponentProps<typeof NumberField>) => (
  <NumberField width={76} {...props} />
);

/** What a switch uses, which leaves with it. */
function Values({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <Reveal open={open} gap={12}>
      <View style={{ gap: 12, maxWidth: 520 }}>{children}</View>
    </Reveal>
  );
}
