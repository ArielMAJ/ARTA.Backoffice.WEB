import { type Href, router } from "expo-router";
import { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useCompanies, useTotals } from "@/lib/data";
import { cost, number } from "@/lib/numbers";
import { usePlanNames } from "@/lib/plan-names";
import type { Company } from "@/lib/types";
import { Actions } from "./Actions";
import { Figure, Figures, Line, Tag } from "./Lists";
import { SkeletonList } from "./Marks";
import { Fetched, Field, Panel, Text } from "./ui";

const TOTALS = [
  "companies",
  "people",
  "active_people",
  "services",
  "services_by_ai",
] as const;

/** The companies of an app, which only the app itself knows. */
export function CompaniesPart({ app }: { app: string }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const totals = useTotals(app);
  const companies = useCompanies(app, useDeferredValue(search.trim()));
  const planOf = usePlanNames(app);
  const about = (one: Company) =>
    [
      planOf(one.plan),
      t("companies.people", { count: one.people }),
      t("companies.aiCost", { cost: cost(one.ai_cost_usd) }),
    ].join(" · ");
  return (
    <>
      <Fetched query={totals} placeholder={<SkeletonList rows={1} />}>
        {(data) => (
          <Panel>
            <Figures>
              {TOTALS.map((name) => (
                <Figure
                  key={name}
                  name={t(`companies.totals.${name}`)}
                  value={number(data[name])}
                />
              ))}
            </Figures>
          </Panel>
        )}
      </Fetched>
      <View style={{ maxWidth: 420, width: "100%" }}>
        <Field
          name={t("companies.search")}
          placeholder={t("companies.search")}
          autoCorrect={false}
          value={search}
          onChangeText={setSearch}
        />
      </View>
      <Fetched query={companies} placeholder={<SkeletonList rows={4} />}>
        {({ pages }) => (
          <Panel style={{ gap: 0, paddingVertical: 6 }}>
            {pages.flat().map((one, index) => (
              <Line
                key={one.id}
                first={!index}
                title={one.name}
                text={about(one)}
                mark={one.suspended && <Tag text={t("companies.suspended")} />}
                onPress={() =>
                  router.navigate(`/apps/${app}/companies/${one.id}` as Href)
                }
              />
            ))}
            {!pages[0].length && (
              <Text tone="muted" style={{ paddingVertical: 12 }}>
                {t("companies.none")}
              </Text>
            )}
            {companies.hasNextPage && (
              <Actions
                start
                others={[
                  {
                    label: t("common.showMore"),
                    busy: companies.isFetchingNextPage,
                    onPress: () => companies.fetchNextPage(),
                  },
                ]}
              />
            )}
          </Panel>
        )}
      </Fetched>
    </>
  );
}
