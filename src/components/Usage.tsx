import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useUsage } from "@/lib/data";
import { lastDays, shortDay } from "@/lib/dates";
import { cost, number } from "@/lib/numbers";
import { font, useTheme } from "@/lib/theme";
import type { Usage } from "@/lib/types";
import { type Total, sumUsage } from "@/lib/usage";
import { Skeleton, aligned } from "./Marks";
import { Choice, Fetched, Panel, Row, Text } from "./ui";

const PERIODS = [7, 30, 90];

/** How much an app used, and what it really cost. */
export function UsagePanel({ app }: { app: string }) {
  const { t } = useTranslation();
  const [days, setDays] = useState(30);
  const usage = useUsage(app, days);
  return (
    <Panel>
      <Text kind="heading">{t("usage.title")}</Text>
      <View style={{ maxWidth: 360 }}>
        <Choice
          name={t("usage.period")}
          options={PERIODS.map((value) => ({
            value,
            label: t("usage.days", { count: value }),
          }))}
          value={days}
          onChange={setDays}
        />
      </View>
      <Fetched query={usage} placeholder={<Skeleton height={260} />}>
        {(data) => <Summary usage={data} days={data.period} />}
      </Fetched>
    </Panel>
  );
}

function Summary({ usage, days }: { usage: Usage; days: number }) {
  const { t } = useTranslation();
  const { byDay, byAction, total } = sumUsage(usage, lastDays(days));
  if (!total.uses) return <Text tone="muted">{t("usage.none")}</Text>;
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 32 }}>
        <Figure label={t("usage.credits")} value={number(total.credits)} />
        <Figure label={t("usage.uses")} value={number(total.uses)} />
        <Figure label={t("usage.cost")} value={cost(total.cost)} />
      </View>
      <Days key={days} days={byDay} />
      <Actions rows={byAction} />
      {usage.without_cost > 0 && (
        <Text kind="small" tone="muted">
          {t("usage.withoutCost", { count: usage.without_cost })}
        </Text>
      )}
    </View>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text kind="small" tone="muted">
        {label}
      </Text>
      <Text style={{ fontFamily: font.bold, fontSize: 26, lineHeight: 34 }}>
        {value}
      </Text>
    </View>
  );
}

const HEIGHT = 120;

/** Credits of each day. The line on top is of the one that is pointed at. */
function Days({ days }: { days: Total[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [chosen, setChosen] = useState<string | null>(null);
  const most = Math.max(...days.map(({ credits }) => credits), 1);
  const pointed = days.find(({ name }) => name === chosen);
  const say = ({ name, uses, credits }: Total) =>
    t("usage.day", {
      day: shortDay(name),
      credits: number(credits),
      uses: number(uses),
    });
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text kind="small" tone={pointed ? "ink" : "muted"}>
          {pointed ? say(pointed) : t("usage.byDay")}
        </Text>
        <Text kind="small" tone="muted" style={aligned}>
          {t("usage.most", { most: number(most) })}
        </Text>
      </Row>
      <View
        style={{
          flexDirection: "row",
          height: HEIGHT,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderTopColor: theme.edge,
          borderBottomColor: theme.line,
        }}
      >
        {days.map((day) => (
          <Pressable
            key={day.name}
            accessibilityRole="button"
            accessibilityLabel={say(day)}
            // The ones without anything would only be in the way of the keyboard
            tabIndex={day.uses ? 0 : -1}
            onPress={() => setChosen(chosen === day.name ? null : day.name)}
            onHoverIn={() => setChosen(day.name)}
            onHoverOut={() => setChosen(null)}
            style={{
              flex: 1,
              justifyContent: "flex-end",
              alignItems: "center",
              backgroundColor:
                chosen === day.name ? theme.sunken : "transparent",
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 24,
                // Two of the ground between one and the other
                borderColor: chosen === day.name ? theme.sunken : theme.surface,
                borderRightWidth: days.length > 31 ? 1 : 2,
                height: day.credits
                  ? Math.max(3, (day.credits / most) * (HEIGHT - 6))
                  : 0,
              }}
            >
              <View
                style={{
                  flex: 1,
                  borderTopLeftRadius: days.length > 31 ? 1 : 4,
                  borderTopRightRadius: days.length > 31 ? 1 : 4,
                  backgroundColor: theme.accent,
                }}
              />
            </View>
          </Pressable>
        ))}
      </View>
      <Row style={{ justifyContent: "space-between" }}>
        {[days[0], days[days.length - 1]].map(({ name }) => (
          <Text key={name} kind="small" tone="muted">
            {shortDay(name)}
          </Text>
        ))}
      </Row>
    </View>
  );
}

function Actions({ rows }: { rows: Total[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const cell = { flex: 1, textAlign: "right" as const };
  const last = { ...cell, flex: 1.5 };
  return (
    <View role="table">
      <View
        role="row"
        style={{ flexDirection: "row", gap: 8, paddingBottom: 4 }}
      >
        {(["action", "uses", "credits", "cost"] as const).map((name) => (
          <Text
            key={name}
            role="columnheader"
            kind="small"
            tone="muted"
            style={
              name === "action" ? { flex: 1.2 } : name === "cost" ? last : cell
            }
          >
            {t(`usage.${name}`)}
          </Text>
        ))}
      </View>
      {rows.map(({ name, uses, credits, cost: spent }) => (
        <View
          key={name}
          role="row"
          style={{
            flexDirection: "row",
            gap: 8,
            paddingVertical: 6,
            borderTopWidth: 1,
            borderColor: theme.edge,
          }}
        >
          <Text role="cell" style={{ flex: 1.2 }}>
            {name}
          </Text>
          {[number(uses), number(credits), cost(spent)].map((text, index) => (
            <Text
              key={index}
              role="cell"
              style={[index === 2 ? last : cell, aligned]}
            >
              {text}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}
