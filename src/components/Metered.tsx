import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
  METER,
  type MeterDraft,
  meteredPrice,
  money,
  readMeter,
} from "@/lib/metered";
import { cost } from "@/lib/numbers";
import { Amounts } from "./Amounts";
import { Field, Label, Text } from "./ui";

/** How the price follows what each use cost, with an example. */
export function MeteredForm({
  draft,
  currency,
  onChange,
}: {
  draft: MeterDraft;
  currency: string;
  onChange: (draft: MeterDraft) => void;
}) {
  const { t } = useTranslation();
  const now = readMeter(draft, currency);
  return (
    <View style={{ gap: 12 }}>
      <Label kind="strong" tip={t("metered.tip")}>
        {t("metered.title")}
      </Label>
      <Amounts>
        {METER.map((name) => (
          <View
            key={name}
            style={{ flexGrow: 1, flexBasis: 200, maxWidth: 320 }}
          >
            <Field
              label={t(`metered.${name}`)}
              keyboardType="decimal-pad"
              value={draft[name]}
              onChangeText={(text) => onChange({ ...draft, [name]: text })}
            />
          </View>
        ))}
      </Amounts>
      <Text kind="small" tone={now ? "muted" : "danger"}>
        {now
          ? t("metered.example", {
              cost: cost(0.01),
              price: money(meteredPrice(now, 0.01), currency),
            })
          : t("metered.wrong")}
      </Text>
    </View>
  );
}
