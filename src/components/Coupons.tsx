import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { type CouponDraft, NO_COUPON, readCoupon } from "@/lib/coupons";
import { useAddCoupon, useCoupons, useEndCoupon } from "@/lib/data";
import { shortDate } from "@/lib/dates";
import { useDraft } from "@/lib/draft";
import { useTheme } from "@/lib/theme";
import type { Coupon } from "@/lib/types";
import { Amounts } from "./Amounts";
import { SkeletonList } from "./Marks";
import {
  Button,
  ConfirmSheet,
  Fetched,
  Field,
  Label,
  Notice,
  Panel,
  Row,
  Text,
  Toggle,
} from "./ui";

export function Coupons({ app }: { app: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const coupons = useCoupons(app);
  const end = useEndCoupon(app);
  const [ending, setEnding] = useState<Coupon | null>(null);
  const isOver = (one: Coupon) =>
    !!one.disabled_at ||
    (!!one.ends_at && new Date(one.ends_at) <= new Date()) ||
    (one.most_uses !== null && one.used >= one.most_uses);
  const about = (one: Coupon) =>
    [
      t("plans.couponLine", {
        percent: one.percent,
        payments:
          one.payments === null
            ? t("plans.allPayments")
            : t("plans.somePayments", { count: one.payments }),
      }),
      one.most_uses === null
        ? t("plans.usesOnly", { count: one.used })
        : t("plans.uses", { used: one.used, most: one.most_uses }),
      one.ends_at && t("plans.until", { date: shortDate(one.ends_at) }),
      t(isOver(one) ? "plans.isOff" : "plans.isOn"),
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <Panel>
      <Label kind="heading" tip={t("plans.couponsTip")}>
        {t("plans.coupons")}
      </Label>
      <Fetched query={coupons} placeholder={<SkeletonList rows={2} />}>
        {(all) =>
          all.length ? (
            <View>
              {all.map((one) => (
                <Row
                  key={one.id}
                  style={{
                    paddingVertical: 8,
                    borderTopWidth: 1,
                    borderColor: theme.edge,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text kind="strong">{one.code}</Text>
                    <Text kind="small" tone="muted">
                      {about(one)}
                    </Text>
                  </View>
                  {!isOver(one) && (
                    <Button
                      kind="danger"
                      label={t("plans.end")}
                      onPress={() => setEnding(one)}
                    />
                  )}
                </Row>
              ))}
            </View>
          ) : (
            <Text tone="muted">{t("plans.noCoupons")}</Text>
          )
        }
      </Fetched>
      {end.error && <Notice>{end.error.message}</Notice>}
      <NewCoupon app={app} />
      <ConfirmSheet
        open={ending !== null}
        title={t("plans.endTitle")}
        message={t("plans.endText", { code: ending?.code ?? "" })}
        action={t("plans.end")}
        busy={end.isPending}
        onClose={() => setEnding(null)}
        onConfirm={() =>
          ending && end.mutate(ending.id, { onSettled: () => setEnding(null) })
        }
      />
    </Panel>
  );
}

function NewCoupon({ app }: { app: string }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useDraft(`coupon.${app}`, NO_COUPON);
  const add = useAddCoupon(app);
  const set = (next: Partial<CouponDraft>) => setDraft({ ...draft, ...next });
  const { coupon, wrong } = readCoupon(draft);
  const wrongIf = (name: keyof CouponDraft) =>
    // Nothing is wrong in what nobody wrote yet
    wrong.includes(name) && draft[name] !== ""
      ? { error: t("plans.wrong") }
      : {};
  return (
    <View style={{ gap: 12 }}>
      <Amounts>
        {(
          [
            ["code", undefined],
            ["percent", undefined],
            ["payments", t("plans.every")],
            ["mostUses", t("common.noLimit")],
            ["endsAt", t("plans.noEnd")],
          ] as const
        ).map(([name, empty]) => (
          <View
            key={name}
            style={{ flexGrow: 1, flexBasis: 150, maxWidth: 240 }}
          >
            <Field
              label={t(`plans.${name}`)}
              hint={name === "endsAt" ? t("plans.endsAtHint") : undefined}
              placeholder={empty}
              autoCapitalize={name === "code" ? "characters" : "none"}
              autoCorrect={false}
              keyboardType={
                name === "code" || name === "endsAt" ? "default" : "number-pad"
              }
              value={draft[name]}
              onChangeText={(text) => set({ [name]: text })}
              {...wrongIf(name)}
            />
          </View>
        ))}
      </Amounts>
      <Toggle
        label={t("plans.firstOnly")}
        value={draft.isFirstOnly}
        onChange={(isFirstOnly) => set({ isFirstOnly })}
      />
      {add.error && <Notice>{add.error.message}</Notice>}
      <Row>
        <Button
          kind="main"
          icon="plus"
          label={t("plans.addCoupon")}
          disabled={!coupon}
          busy={add.isPending}
          onPress={() =>
            coupon &&
            add.mutate(coupon, { onSuccess: () => setDraft(NO_COUPON) })
          }
        />
      </Row>
    </View>
  );
}
