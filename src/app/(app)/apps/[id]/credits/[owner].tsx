import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Amount, Amounts, written } from "@/components/Amounts";
import { SkeletonList, aligned } from "@/components/Marks";
import {
  Button,
  Fetched,
  Field,
  Label,
  Notice,
  Panel,
  Row,
  Screen,
  Text,
  Toggle,
} from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useChangeOwner, useGive, useOwner } from "@/lib/data";
import { dateAndTime } from "@/lib/dates";
import { number, readAmount } from "@/lib/numbers";
import type { CreditLine, Owner, OwnerRules } from "@/lib/types";

export default function OwnerPage() {
  const { t } = useTranslation();
  const { id, owner } = useLocalSearchParams<{ id: string; owner: string }>();
  const found = useOwner(id, owner);
  const account = found.data?.account;
  return (
    <Screen
      title={account?.email ?? owner}
      subtitle={[account && `ID ${owner}`, t("owner.of", { app: id })]
        .filter(Boolean)
        .join(" · ")}
    >
      <Fetched query={found} placeholder={<SkeletonList rows={3} />}>
        {(data) => (
          <>
            <Give app={id} owner={data} />
            <OwnRules
              key={JSON.stringify(data.own_rules)}
              app={id}
              owner={owner}
              rules={data.own_rules}
            />
            <Panel>
              <Text kind="heading">{t("owner.history")}</Text>
              <Lines lines={data.history} />
            </Panel>
          </>
        )}
      </Fetched>
    </Screen>
  );
}

const GIFTS = [10, 50, 200];

function Give({ app, owner }: { app: string; owner: Owner }) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState("50");
  const give = useGive(app, owner.id);
  const chosen = readAmount(amount);
  const isTooMuch = give.error instanceof ApiError && give.error.status === 409;
  return (
    <Panel>
      <Text kind="heading">
        {t("owner.has", {
          count: owner.credits,
          credits: number(owner.credits),
        })}
      </Text>
      <Text tone="muted">
        {t("owner.free", {
          left: number(owner.allowance_left),
          allowance: number(owner.allowance),
          today: number(owner.used_today),
        })}
      </Text>
      <Row wrap style={{ alignItems: "flex-end" }}>
        <View style={{ width: 120 }}>
          <Field
            label={t("owner.amount")}
            keyboardType="number-pad"
            value={amount}
            onChangeText={setAmount}
          />
        </View>
        <Button
          kind="main"
          icon="plus"
          label={t("owner.give")}
          disabled={!chosen}
          busy={give.isPending}
          onPress={() => chosen && give.mutate(chosen)}
        />
        <Button
          icon="minus"
          label={t("owner.take")}
          disabled={!chosen || give.isPending}
          onPress={() => chosen && give.mutate(-chosen)}
        />
      </Row>
      <Row wrap>
        {GIFTS.map((gift) => (
          <Button
            key={gift}
            label={number(gift)}
            onPress={() => setAmount(String(gift))}
          />
        ))}
      </Row>
      {give.error && (
        <Notice>{isTooMuch ? t("owner.tooMuch") : give.error.message}</Notice>
      )}
    </Panel>
  );
}

function OwnRules({
  app,
  owner,
  rules,
}: {
  app: string;
  owner: string;
  rules: OwnerRules;
}) {
  const { t } = useTranslation();
  const [allowance, setAllowance] = useState(written(rules.allowance));
  const [limit, setLimit] = useState(written(rules.daily_limit));
  const [unlimited, setUnlimited] = useState(rules.unlimited);
  const save = useChangeOwner(app, owner);
  const [free, most] = [readAmount(allowance), readAmount(limit)];
  const isSame =
    free === rules.allowance &&
    most === rules.daily_limit &&
    unlimited === rules.unlimited;
  return (
    <Panel>
      <Label kind="heading" tip={t("owner.rulesTip")}>
        {t("owner.rules")}
      </Label>
      <Amounts>
        <Amount
          label={t("owner.allowance")}
          empty={t("common.byDefault")}
          value={allowance}
          onChange={setAllowance}
        />
        <Amount
          label={t("owner.limit")}
          empty={t("common.byDefault")}
          value={limit}
          onChange={setLimit}
        />
      </Amounts>
      <Toggle
        label={t("owner.unlimited")}
        tip={t("owner.unlimitedTip")}
        value={unlimited}
        onChange={setUnlimited}
      />
      {save.error && <Notice>{save.error.message}</Notice>}
      <Row>
        <Button
          kind="main"
          label={t("common.save")}
          disabled={free === undefined || most === undefined || isSame}
          busy={save.isPending}
          onPress={() =>
            save.mutate({
              allowance: free ?? null,
              daily_limit: most ?? null,
              unlimited,
            })
          }
        />
      </Row>
    </Panel>
  );
}

function Lines({ lines }: { lines: CreditLine[] }) {
  const { t } = useTranslation();
  if (!lines.length) return <Text tone="muted">{t("owner.noHistory")}</Text>;
  return (
    <View style={{ gap: 8 }}>
      {lines.map(({ id, reason, action, amount, allowance, created_at }) => {
        // What was used of the free ones is counted apart, and as a positive number
        const change = amount - allowance;
        return (
          <Row key={id}>
            <View style={{ flex: 1 }}>
              <Text>
                {t(`owner.reasons.${reason}`)}
                {action ? `: ${action}` : ""}
              </Text>
              <Text kind="small" tone="muted">
                {dateAndTime(created_at)}
              </Text>
            </View>
            <Text kind="figure" style={aligned}>
              {change > 0 ? `+${number(change)}` : number(change)}
            </Text>
          </Row>
        );
      })}
    </View>
  );
}
