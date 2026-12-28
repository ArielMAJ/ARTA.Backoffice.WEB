import { type Href, router } from "expo-router";
import { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useChangeRules, useCreditRules, useOwners } from "@/lib/data";
import { dateAndTime } from "@/lib/dates";
import { meterDraft, readMeter } from "@/lib/metered";
import { number, readAmount } from "@/lib/numbers";
import { useTheme } from "@/lib/theme";
import type { CreditRules } from "@/lib/types";
import { Amount, Amounts, amountOf, written } from "./Amounts";
import { SkeletonList, aligned } from "./Marks";
import { MeteredForm } from "./Metered";
import { QualityPanel, UploadsPanel } from "./Quality";
import { UsagePanel } from "./Usage";
import {
  Button,
  Choice,
  Fetched,
  Field,
  Icon,
  Label,
  Notice,
  Panel,
  Row,
  Text,
} from "./ui";

export function CreditsPart({
  app,
  hasOwnAi,
}: {
  app: string;
  /** The app says how its AI is doing, and what can be sent to it */
  hasOwnAi?: boolean;
}) {
  return (
    <>
      <UsagePanel app={app} />
      {hasOwnAi && <QualityPanel app={app} />}
      {hasOwnAi && <UploadsPanel app={app} />}
      <OwnersPanel app={app} />
      <RulesPanel app={app} />
    </>
  );
}

function RulesPanel({ app }: { app: string }) {
  const { t } = useTranslation();
  const rules = useCreditRules(app);
  return (
    <Panel>
      <Label kind="heading" tip={t("credits.rulesTip")}>
        {t("credits.rules")}
      </Label>
      <Fetched query={rules} placeholder={<SkeletonList rows={3} />}>
        {({ used_today, defaults: _, ...saved }) => (
          <>
            <Text>{t("credits.usedToday", { count: used_today })}</Text>
            <RulesForm key={JSON.stringify(saved)} app={app} rules={saved} />
          </>
        )}
      </Fetched>
    </Panel>
  );
}

const ACTION = /^[a-z][a-z0-9_-]{0,39}$/;

function RulesForm({ app, rules }: { app: string; rules: CreditRules }) {
  const { t } = useTranslation();
  const [starting, setStarting] = useState(written(rules.starting_credits));
  const [allowance, setAllowance] = useState(written(rules.allowance));
  const [period, setPeriod] = useState(rules.allowance_period);
  const [ownerLimit, setOwnerLimit] = useState(
    written(rules.owner_daily_limit)
  );
  const [session, setSession] = useState(
    written(rules.session_allowance ?? null)
  );
  const [allLimit, setAllLimit] = useState(written(rules.project_daily_limit));
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(rules.prices).map(([name, price]) => [name, `${price}`])
    )
  );
  const { metered } = rules;
  const [meter, setMeter] = useState(() => metered && meterDraft(metered));
  const read = meter && metered && readMeter(meter, metered.currency);
  const [action, setAction] = useState("");
  const save = useChangeRules(app);
  const texts = [
    starting,
    allowance,
    ownerLimit,
    session,
    allLimit,
    ...Object.values(prices),
  ];
  const next: CreditRules = {
    starting_credits: amountOf(starting),
    allowance: amountOf(allowance),
    allowance_period: period,
    // An older ARTA.Credits doesn't know it, and only the ones that have it say it
    ...((session.trim() || "session_allowance" in rules) && {
      session_allowance: readAmount(session) ?? null,
    }),
    owner_daily_limit: readAmount(ownerLimit) ?? null,
    project_daily_limit: readAmount(allLimit) ?? null,
    prices: Object.fromEntries(
      Object.entries(prices).map(([name, price]) => [name, amountOf(price)])
    ),
    ...(read && { metered: read }),
  };
  const isWrong =
    texts.some((text) => readAmount(text) === undefined) || (!!meter && !read);
  const isSame = JSON.stringify(sorted(next)) === JSON.stringify(sorted(rules));
  return (
    <View style={{ gap: 14 }}>
      <Amounts>
        <Amount
          label={t("credits.starting")}
          tip={t("credits.startingTip")}
          value={starting}
          onChange={setStarting}
        />
        <Amount
          label={t("credits.allowance")}
          tip={t("credits.allowanceTip")}
          value={allowance}
          onChange={setAllowance}
        />
      </Amounts>
      <View style={{ maxWidth: 360 }}>
        <Choice
          label={t("credits.period")}
          options={(["day", "week", "month"] as const).map((value) => ({
            value,
            label: t(`credits.periods.${value}`),
          }))}
          value={period}
          onChange={setPeriod}
        />
      </View>
      <Amounts>
        <Amount
          label={t("credits.ownerLimit")}
          tip={t("credits.ownerLimitTip")}
          empty={t("common.noLimit")}
          value={ownerLimit}
          onChange={setOwnerLimit}
        />
        <Amount
          label={t("credits.allLimit")}
          tip={t("credits.allLimitTip")}
          empty={t("common.noLimit")}
          value={allLimit}
          onChange={setAllLimit}
        />
        <Amount
          label={t("credits.session")}
          tip={t("credits.sessionTip")}
          empty={t("common.noLimit")}
          value={session}
          onChange={setSession}
        />
      </Amounts>
      <Label kind="strong" tip={t("credits.pricesTip")}>
        {t("credits.prices")}
      </Label>
      <Amounts>
        {Object.entries(prices).map(([name, price]) => (
          <Amount
            key={name}
            label={name}
            value={price}
            onChange={(value) => setPrices({ ...prices, [name]: value })}
          />
        ))}
      </Amounts>
      {meter && metered && (
        <MeteredForm
          draft={meter}
          currency={metered.currency}
          onChange={setMeter}
        />
      )}
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1, maxWidth: 260 }}>
          <Field
            label={t("credits.action")}
            tip={t("credits.actionTip")}
            autoCapitalize="none"
            autoCorrect={false}
            value={action}
            onChangeText={(text) =>
              setAction(text.toLowerCase().replace(/[^a-z0-9_-]/g, "-"))
            }
          />
        </View>
        <Button
          icon="plus"
          label={t("common.add")}
          disabled={!ACTION.test(action) || action in prices}
          onPress={() => {
            setPrices({ ...prices, [action]: "1" });
            setAction("");
          }}
        />
      </Row>
      {save.error && <Notice>{save.error.message}</Notice>}
      <Row>
        <Button
          kind="main"
          label={t("common.save")}
          disabled={isWrong || isSame}
          busy={save.isPending}
          onPress={() => save.mutate(next)}
        />
      </Row>
    </View>
  );
}

/** In the same order, to compare them */
const sorted = ({ prices, metered, ...rules }: CreditRules) => [
  Object.entries(rules).sort(),
  Object.entries(prices).sort(),
  Object.entries(metered ?? {}).sort(),
];

function OwnersPanel({ app }: { app: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [search, setSearch] = useState("");
  const owners = useOwners(app, useDeferredValue(search.trim()));
  return (
    <Panel>
      <Label kind="heading" tip={t("credits.ownersTip")}>
        {t("credits.owners")}
      </Label>
      <View style={{ maxWidth: 380 }}>
        <Field
          name={t("credits.search")}
          placeholder={t("credits.search")}
          autoCapitalize="none"
          autoCorrect={false}
          value={search}
          onChangeText={setSearch}
        />
      </View>
      <Fetched query={owners} placeholder={<SkeletonList rows={3} />}>
        {({ pages }) =>
          pages[0].length ? (
            <View>
              {pages.flat().map((owner) => (
                <Pressable
                  key={owner.id}
                  accessibilityRole="link"
                  onPress={() =>
                    router.navigate(
                      `/apps/${app}/credits/${encodeURIComponent(owner.id)}` as Href
                    )
                  }
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 10,
                    borderTopWidth: 1,
                    borderColor: theme.edge,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <View style={{ flex: 1 }}>
                    <Text kind="strong" numberOfLines={1}>
                      {owner.account?.email ?? owner.id}
                    </Text>
                    <Text kind="small" tone="muted">
                      {owner.account && `ID ${owner.id} · `}
                      {owner.last_used_at
                        ? t("credits.used", {
                            count: owner.used,
                            date: dateAndTime(owner.last_used_at),
                          })
                        : t("credits.neverUsed")}
                    </Text>
                  </View>
                  <Text kind="figure" style={aligned}>
                    {number(owner.credits)}
                  </Text>
                  <Icon name="chevron-right" color={theme.muted} />
                </Pressable>
              ))}
            </View>
          ) : (
            <Text tone="muted">{t("credits.nobody")}</Text>
          )
        }
      </Fetched>
      {owners.hasNextPage && (
        <Row>
          <Button
            label={t("common.showMore")}
            busy={owners.isFetchingNextPage}
            onPress={() => owners.fetchNextPage()}
          />
        </Row>
      )}
    </Panel>
  );
}
