import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { readAmount } from "@/lib/numbers";
import { Field } from "./ui";

export function Amounts({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        columnGap: 14,
        rowGap: 12,
      }}
    >
      {children}
    </View>
  );
}

export function Amount({
  label,
  tip,
  hint,
  empty,
  value,
  onChange,
}: {
  label: string;
  tip?: string;
  hint?: string;
  /** What it means without a number */
  empty?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const isWrong = readAmount(value) === undefined;
  return (
    <View style={{ flexGrow: 1, flexBasis: 200, maxWidth: 320 }}>
      <Field
        label={label}
        tip={tip}
        hint={hint}
        placeholder={empty}
        error={isWrong ? t("credits.wrongAmount") : undefined}
        keyboardType="number-pad"
        value={value}
        onChangeText={onChange}
      />
    </View>
  );
}

export const written = (amount: number | null): string =>
  amount === null ? "" : String(amount);

/** Of a number that has to be there: empty is zero */
export const amountOf = (text: string): number => readAmount(text) ?? 0;
