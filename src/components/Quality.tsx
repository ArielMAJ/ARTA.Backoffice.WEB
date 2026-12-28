import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAiQuality, useChangeLimits, useLimits } from "@/lib/data";
import { cost, number } from "@/lib/numbers";
import type { AiQuality, Limits, ModelUse } from "@/lib/types";
import { LIMITS, limitsOf, problemsOf, writtenOf } from "@/lib/uploads";
import { Actions } from "./Actions";
import { Amounts } from "./Amounts";
import { Figure, Figures, Line } from "./Lists";
import { SkeletonList } from "./Marks";
import { Fetched, Field, Label, Notice, Panel, Sheet, Text } from "./ui";

const percent = (share: number, digits = 1) =>
  `${number(Number((share * 100).toFixed(digits)))}%`;
const seconds = (ms: number) => `${number(Number((ms / 1000).toFixed(1)))} s`;

/** What the models cost, how fast they are and how right they were. */
export function QualityPanel({ app }: { app: string }) {
  const { t } = useTranslation();
  const quality = useAiQuality(app);
  return (
    <Panel>
      <Label kind="heading" tip={t("quality.tip")}>
        {t("quality.title")}
      </Label>
      <Fetched query={quality} placeholder={<SkeletonList rows={1} />}>
        {(data) =>
          data.models.length ? (
            <Quality data={data} />
          ) : (
            <Text tone="muted">{t("quality.none")}</Text>
          )
        }
      </Fetched>
    </Panel>
  );
}

function Quality({ data }: { data: AiQuality }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<"fields" | "models" | null>(null);
  const calls = data.models.reduce((sum, one) => sum + one.calls, 0);
  const mean = (of: (one: ModelUse) => number) =>
    data.models.reduce((sum, one) => sum + of(one) * one.calls, 0) / calls;
  const corrected = data.fields.filter((field) => field.corrected);
  const close = () => setOpen(null);
  return (
    <>
      <Figures>
        {data.reviewed > 0 && (
          <Figure
            name={t("quality.untouched")}
            value={percent(data.untouched / data.reviewed, 0)}
          />
        )}
        <Figure
          name={t("quality.time")}
          value={seconds(mean((m) => m.p50_ms))}
        />
        <Figure
          name={t("quality.failed")}
          value={percent(mean((m) => m.failed))}
        />
        <Figure
          name={t("quality.costEach")}
          value={cost(mean((m) => m.cost_per_call))}
        />
      </Figures>
      <View>
        {corrected.length > 0 && (
          <Line
            first
            title={t("quality.corrected")}
            text={corrected
              .slice(0, 3)
              .map(({ name }) => name)
              .join(", ")}
            onPress={() => setOpen("fields")}
          />
        )}
        <Line
          first={!corrected.length}
          title={t("quality.byModel")}
          text={t("quality.models", { count: data.models.length })}
          onPress={() => setOpen("models")}
        />
      </View>
      <Sheet
        open={open === "fields"}
        title={t("quality.corrected")}
        onClose={close}
      >
        {corrected.map(({ name, read, corrected: times }, index) => (
          <Line
            key={name}
            first={!index}
            title={name}
            right={t("quality.timesOf", {
              times: number(times),
              read: number(read),
            })}
          />
        ))}
      </Sheet>
      <Sheet
        open={open === "models"}
        title={t("quality.byModel")}
        onClose={close}
      >
        {data.models.map((one) => (
          <Model key={one.task + one.model} use={one} />
        ))}
      </Sheet>
    </>
  );
}

function Model({ use }: { use: ModelUse }) {
  const { t } = useTranslation();
  const task = use.task === "assistant" ? "assistant" : "capture";
  const all = [
    ["calls", number(use.calls)],
    ["cost", cost(use.cost_usd)],
    ["costEach", cost(use.cost_per_call)],
    ["half", seconds(use.p50_ms)],
    ["slow", seconds(use.p95_ms)],
    ["speed", number(Math.round(use.tokens_per_second ?? 0))],
    ["failed", percent(use.failed)],
    ["fallback", percent(use.fallback)],
  ] as const;
  return (
    <View style={{ gap: 6 }}>
      <Text kind="strong">{`${t(`quality.tasks.${task}`)}: ${use.model}`}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 8 }}>
        {all.map(([name, value]) => (
          <View key={name} style={{ width: "50%" }}>
            <Text kind="small" tone="muted">
              {t(`quality.metrics.${name}`)}
            </Text>
            <Text kind="figure">{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Of what is sent to the AI, for every company. */
export function UploadsPanel({ app }: { app: string }) {
  const { t } = useTranslation();
  const limits = useLimits(app);
  return (
    <Panel>
      <Label kind="heading" tip={t("uploads.tip")}>
        {t("uploads.title")}
      </Label>
      <Fetched query={limits} placeholder={<SkeletonList rows={1} />}>
        {(data) => (
          <UploadsForm key={JSON.stringify(data)} app={app} limits={data} />
        )}
      </Fetched>
    </Panel>
  );
}

function UploadsForm({ app, limits }: { app: string; limits: Limits }) {
  const { t } = useTranslation();
  const saved = writtenOf(limits);
  const [written, setWritten] = useState(saved);
  const save = useChangeLimits(app);
  const problems = problemsOf(written);
  const isSame = JSON.stringify(written) === JSON.stringify(saved);
  return (
    <View style={{ gap: 14 }}>
      <Amounts>
        {LIMITS.map(([name]) => {
          const problem = problems[name];
          return (
            <View
              key={name}
              style={{ flexGrow: 1, flexBasis: 200, maxWidth: 320 }}
            >
              <Field
                label={t(`uploads.${name}`)}
                error={
                  problem === "shortIsLonger"
                    ? t("uploads.shortIsLonger")
                    : problem && t("uploads.between", problem)
                }
                keyboardType="decimal-pad"
                value={written[name]}
                onChangeText={(text) =>
                  setWritten({ ...written, [name]: text })
                }
              />
            </View>
          );
        })}
      </Amounts>
      {save.error && <Notice>{save.error.message}</Notice>}
      <Actions
        start
        main={{
          label: t("uploads.save"),
          disabled: isSame || Object.keys(problems).length > 0,
          busy: save.isPending,
          onPress: () => save.mutate(limitsOf(written)),
        }}
      />
    </View>
  );
}
