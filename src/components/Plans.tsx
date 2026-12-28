import { type Href, router } from "expo-router";
import { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useOffer, useSales, useSubscribers } from "@/lib/data";
import { shortDate } from "@/lib/dates";
import { number } from "@/lib/numbers";
import { price } from "@/lib/offer";
import { font, useTheme } from "@/lib/theme";
import type { Subscriber } from "@/lib/types";
import { Coupons } from "./Coupons";
import { TrialsPanel } from "./Trials";
import { Skeleton, SkeletonList, aligned } from "./Marks";
import { OfferPanels } from "./Offer";
import { Button, Fetched, Field, Icon, Panel, Row, Text } from "./ui";

/** What the app sells, and who pays. */
export function PlansPart({ app }: { app: string }) {
  return (
    <>
      <Summary app={app} />
      <OfferPanels app={app} />
      <Coupons app={app} />
      <TrialsPanel app={app} />
      <Subscribers app={app} />
    </>
  );
}

function Summary({ app }: { app: string }) {
  const { t } = useTranslation();
  const sales = useSales(app);
  const nameOf = usePlanName(app);
  return (
    <Panel>
      <Text kind="heading">{t("plans.summary")}</Text>
      <Fetched query={sales} placeholder={<Skeleton height={60} />}>
        {(all) => (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              columnGap: 32,
              rowGap: 12,
            }}
          >
            {[
              [t("plans.monthly"), price(all.monthly)],
              [t("plans.received"), price(all.received)],
              // Never added to the reais, and only when there is something
              ...(all.monthly_usd
                ? [[t("plans.monthlyUsd"), price(all.monthly_usd, "USD")]]
                : []),
              ...(all.received_usd
                ? [[t("plans.receivedUsd"), price(all.received_usd, "USD")]]
                : []),
              ...Object.entries(all.by_plan).map(([plan, count]) => [
                t("plans.with", { plan: nameOf(plan) }),
                number(count),
              ]),
              [t("plans.trials"), number(all.trials)],
              [t("plans.late"), number(all.late)],
              [t("plans.ended"), number(all.ended)],
            ].map(([label, value]) => (
              <View key={label}>
                <Text kind="small" tone="muted">
                  {label}
                </Text>
                <Text
                  style={{
                    fontFamily: font.bold,
                    fontSize: 22,
                    lineHeight: 30,
                  }}
                >
                  {value}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Fetched>
    </Panel>
  );
}

/** One that isn't sold anymore only has its id */
function usePlanName(app: string) {
  const plans = useOffer(app).data?.plans ?? [];
  return (id: string) => plans.find((plan) => plan.id === id)?.name ?? id;
}

const STATUSES = ["trial", "active", "late", "ended"] as const;
const isStatus = (text: string): text is (typeof STATUSES)[number] =>
  STATUSES.includes(text as "trial");

function Subscribers({ app }: { app: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const nameOf = usePlanName(app);
  const [search, setSearch] = useState("");
  const all = useSubscribers(app, useDeferredValue(search.trim()));
  const about = (one: Subscriber) => {
    const status = one.ended_at ? "ended" : one.status;
    return [
      isStatus(status) ? t(`plans.statuses.${status}`) : status,
      t("plans.since", { date: shortDate(one.created_at) }),
      !one.ended_at &&
        one.period_ends_at &&
        t(one.ends_at_period ? "plans.ends" : "plans.renews", {
          date: shortDate(one.period_ends_at),
        }),
    ]
      .filter(Boolean)
      .join(" · ");
  };
  return (
    <Panel>
      <Text kind="heading">{t("plans.subscribers")}</Text>
      <View style={{ maxWidth: 380 }}>
        <Field
          name={t("plans.searchSubscribers")}
          placeholder={t("plans.searchSubscribers")}
          autoCapitalize="none"
          autoCorrect={false}
          value={search}
          onChangeText={setSearch}
        />
      </View>
      <Fetched query={all} placeholder={<SkeletonList rows={2} />}>
        {({ pages }) =>
          pages[0].length ? (
            <View>
              {pages.flat().map((one) => (
                <Pressable
                  key={one.owner + one.created_at}
                  accessibilityRole="link"
                  onPress={() =>
                    router.navigate(
                      `/apps/${app}/credits/${encodeURIComponent(one.owner)}` as Href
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
                      {`${nameOf(one.plan)} · ${one.owner}`}
                    </Text>
                    <Text
                      kind="small"
                      tone={
                        one.status === "late" && !one.ended_at
                          ? "late"
                          : "muted"
                      }
                    >
                      {about(one)}
                    </Text>
                  </View>
                  <Text kind="figure" style={aligned}>
                    {price(one.price, one.currency)}
                  </Text>
                  <Icon name="chevron-right" color={theme.muted} />
                </Pressable>
              ))}
              {all.hasNextPage && (
                <Row>
                  <Button
                    label={t("common.showMore")}
                    busy={all.isFetchingNextPage}
                    onPress={() => all.fetchNextPage()}
                  />
                </Row>
              )}
            </View>
          ) : (
            <Text tone="muted">{t("plans.noSubscribers")}</Text>
          )
        }
      </Fetched>
    </Panel>
  );
}
