import { type Href, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Actions } from "@/components/Actions";
import { Figure, Figures, Line, Tag } from "@/components/Lists";
import { SkeletonList } from "@/components/Marks";
import {
  ConfirmSheet,
  Fetched,
  Notice,
  Panel,
  Screen,
  Text,
} from "@/components/ui";
import { useCompany, useCreditRules, useSuspend } from "@/lib/data";
import { shortDate } from "@/lib/dates";
import { money } from "@/lib/metered";
import { cost, number, showCnpj } from "@/lib/numbers";
import { usePlanNames } from "@/lib/plan-names";
import { useIsWide } from "@/lib/theme";
import type { WholeCompany } from "@/lib/types";

export default function CompanyPage() {
  const { t } = useTranslation();
  const { id: app, company: id } = useLocalSearchParams<{
    id: string;
    company: string;
  }>();
  const company = useCompany(app, id);
  const { name, cnpj, city } = company.data ?? {};
  return (
    <Screen
      title={name ?? t("companies.one")}
      subtitle={cnpj && [showCnpj(cnpj), city].filter(Boolean).join(" · ")}
    >
      <Fetched query={company} placeholder={<SkeletonList rows={3} />}>
        {(data) => <Company app={app} company={data} />}
      </Fetched>
    </Screen>
  );
}

function Company({ app, company }: { app: string; company: WholeCompany }) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const planOf = usePlanNames(app);
  const currency = useCreditRules(app).data?.metered?.currency;
  const half = { flex: wide ? 1 : undefined, gap: 0 };
  return (
    <View style={{ maxWidth: 980, width: "100%", gap: 14 }}>
      {company.suspended && (
        <View style={{ flexDirection: "row" }}>
          <Tag text={t("companies.suspended")} />
        </View>
      )}
      <Panel>
        <Figures>
          <Figure name={t("companies.plan")} value={planOf(company.plan)} />
          <Figure
            name={t("companies.month")}
            value={number(company.services_of_the_month)}
          />
          <Figure name={t("companies.ai")} value={cost(company.ai_cost_usd)} />
          {company.credits !== null && (
            <Figure
              name={t("parts.creditsOnly")}
              value={
                currency
                  ? money(company.credits, currency)
                  : number(company.credits)
              }
            />
          )}
        </Figures>
      </Panel>
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          alignItems: wide ? "flex-start" : "stretch",
          gap: 14,
        }}
      >
        <Panel style={half}>
          <Text kind="heading">{t("people.title")}</Text>
          {company.team.map((one, index) => (
            <Line
              key={one.id}
              first={!index}
              avatar
              title={one.name}
              text={t("companies.member", {
                role: t(`companies.roles.${one.role}`),
                date: shortDate(one.seen_at),
              })}
              onPress={() =>
                router.navigate(`/people/${app}/${one.id}` as Href)
              }
            />
          ))}
        </Panel>
        <Panel style={half}>
          <Text kind="heading">{t("companies.planAndCredits")}</Text>
          <Line
            first
            title={t("companies.plan")}
            text={planOf(company.plan)}
            onPress={() => router.navigate(`/apps/${app}/plans` as Href)}
          />
          <Line
            title={t("companies.ownRules")}
            text={t("companies.ownRulesText")}
            onPress={() =>
              router.navigate(`/apps/${app}/credits/${company.id}` as Href)
            }
          />
        </Panel>
      </View>
      <Suspend app={app} company={company} />
    </View>
  );
}

function Suspend({ app, company }: { app: string; company: WholeCompany }) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);
  const suspend = useSuspend(app, company.id);
  const { suspended, name } = company;
  return (
    <Panel>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text kind="strong">
            {t(suspended ? "companies.goBack" : "companies.suspendOne")}
          </Text>
          <Text kind="small" tone="muted">
            {t(suspended ? "companies.goBackText" : "companies.suspendText")}
          </Text>
        </View>
        <Actions
          others={[
            suspended
              ? {
                  label: t("logins.turnOn"),
                  busy: suspend.isPending,
                  onPress: () => suspend.mutate(false),
                }
              : {
                  label: t("logins.turnOff"),
                  onPress: () => setIsAsking(true),
                },
          ]}
        />
      </View>
      {suspend.error && <Notice>{suspend.error.message}</Notice>}
      <ConfirmSheet
        open={isAsking}
        title={t("companies.suspendNamed", { name })}
        message={t("companies.suspendText")}
        action={t("logins.turnOff")}
        busy={suspend.isPending}
        onClose={() => setIsAsking(false)}
        onConfirm={() =>
          suspend.mutate(true, { onSettled: () => setIsAsking(false) })
        }
      />
    </Panel>
  );
}
