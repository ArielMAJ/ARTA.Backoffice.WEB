import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
  type DurationDraft,
  type Span,
  UNITS,
  type Unit,
  problemsOf,
  spanOf,
} from "@/lib/duration";
import type { Duration } from "@/lib/types";
import { Reveal } from "./motion";
import { Choice, Field, Notice, Text } from "./ui";

/** For how long a login works in an app, and in how many places at the same time. */
export function LoginDuration({
  duration,
  isChanged,
  changesPlaces,
  onChange,
}: {
  duration: DurationDraft;
  /** To say what happens to who is already in */
  isChanged: boolean;
  /** Between one place and many, which ends every login once */
  changesPlaces: boolean;
  onChange: (duration: DurationDraft) => void;
}) {
  const { t } = useTranslation();
  const problems = problemsOf(duration);
  const set = (next: Partial<DurationDraft>) =>
    onChange({ ...duration, ...next });
  return (
    <View style={{ gap: 14 }}>
      <Text kind="heading">{t("duration.title")}</Text>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          columnGap: 24,
          rowGap: 14,
        }}
      >
        <SpanField
          label={t("duration.idle")}
          hint={t("duration.idleHint")}
          error={problems.idle && t(problems.idle)}
          span={duration.idle}
          onChange={(idle) => set({ idle })}
        />
        <SpanField
          label={t("duration.longest")}
          hint={t("duration.longestHint")}
          error={problems.longest && t(problems.longest)}
          span={duration.longest}
          onChange={(longest) => set({ longest })}
        />
      </View>
      <View style={{ maxWidth: 320, gap: 6 }}>
        <Choice<string>
          label={t("duration.places")}
          options={(["many", "one"] as const).map((value) => ({
            value,
            label: t(`duration.${value}`),
          }))}
          value={duration.one_login ? "one" : "many"}
          onChange={(value) => set({ one_login: value === "one" })}
        />
      </View>
      <Text kind="small" tone="muted">
        {t("duration.placesHint")}
      </Text>
      <Reveal open={isChanged} gap={14}>
        <Notice tone="late">
          {t(changesPlaces ? "duration.endsAll" : "duration.whoIsIn")}
        </Notice>
      </Reveal>
    </View>
  );
}

function SpanField({
  label,
  hint,
  error,
  span,
  onChange,
}: {
  label: string;
  hint: string;
  error?: string;
  span: Span;
  onChange: (span: Span) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={{ flexGrow: 1, flexBasis: 280, maxWidth: 420, gap: 6 }}>
      <Field
        label={label}
        hint={hint}
        error={error}
        keyboardType="number-pad"
        value={span.amount}
        onChangeText={(amount) => onChange({ ...span, amount })}
      />
      <Choice<Unit>
        name={t("duration.unitOf", { label })}
        options={(Object.keys(UNITS) as Unit[]).map((value) => ({
          value,
          label: t(`duration.units.${value}`),
        }))}
        value={span.unit}
        onChange={(unit) => onChange({ ...span, unit })}
      />
    </View>
  );
}

/** "30 dias sem usar, no máximo 90 dias, vários aparelhos" */
export function useSaysDuration() {
  const { t } = useTranslation();
  const says = (minutes: number) => {
    const { amount, unit } = spanOf(minutes);
    return t(`duration.long.${unit}`, { count: amount });
  };
  return ({ idle_minutes, max_minutes, one_login }: Duration) =>
    t(one_login ? "duration.saidOne" : "duration.saidMany", {
      idle: says(idle_minutes),
      longest: says(max_minutes),
    });
}
