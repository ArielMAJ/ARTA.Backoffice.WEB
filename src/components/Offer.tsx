import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { useChangeOffer, useOffer } from "@/lib/data";
import { useDraft } from "@/lib/draft";
import {
  GENERAL,
  type OfferDraft,
  cellsOf,
  fromDraft,
  isCellWrong,
  isGeneralWrong,
  isPackWrong,
  isPrice,
  limitOf,
  problemOf,
  toDraft,
  withLimit,
  withPack,
  withPlan,
} from "@/lib/offer";
import { useIsWide, useTheme } from "@/lib/theme";
import type { Offer } from "@/lib/types";
import { Amounts } from "./Amounts";
import { SkeletonList } from "./Marks";
import {
  Button,
  Choice,
  Fetched,
  Field,
  Icon,
  Label,
  Notice,
  Panel,
  Row,
  Select,
  Text,
} from "./ui";

export function OfferPanels({ app }: { app: string }) {
  const offer = useOffer(app);
  return (
    <Fetched
      query={offer}
      placeholder={
        <Panel>
          <SkeletonList rows={6} />
        </Panel>
      }
    >
      {(saved) => <Form app={app} offer={saved} />}
    </Fetched>
  );
}

const MODES = ["on", "subscribers", "off"] as const;
const KNOWN_CELLS = [
  "name",
  "month",
  "month_usd",
  "six",
  "six_usd",
  "week",
  "session",
  "referral",
] as const;
const KNOWN_LIMITS = [
  "people",
  "forms",
  "payers",
  "records",
  "history_days",
  "connections",
  "support_days",
] as const;

function useCellName() {
  const { t } = useTranslation();
  return (cell: string): string => {
    const limit = limitOf(cell);
    if (limit === null) {
      return t(`plans.cells.${cell as (typeof KNOWN_CELLS)[number]}`);
    }
    const known = KNOWN_LIMITS.find((one) => one === limit);
    return known ? t(`plans.limits.${known}`) : limit;
  };
}

/** All of it is saved at once, and is kept in this tab while the password is asked. */
function Form({ app, offer }: { app: string; offer: Offer }) {
  const { t } = useTranslation();
  const saved = toDraft(offer);
  const [draft, setDraft] = useDraft(`offer.${app}`, saved);
  const change = useChangeOffer(app);
  const set = (next: Partial<OfferDraft>) => setDraft({ ...draft, ...next });
  const isChanged = JSON.stringify(draft) !== JSON.stringify(saved);
  const problem = problemOf(draft);
  const isReady = !!offer.is_ready[offer.gateway];
  return (
    <>
      <Panel>
        <Label kind="heading" tip={t("plans.sellingTip")}>
          {t("plans.selling")}
        </Label>
        <View style={{ maxWidth: 480 }}>
          <Choice
            name={t("plans.selling")}
            options={MODES.map((value) => ({
              value,
              label: t(`plans.modes.${value}`),
            }))}
            value={draft.mode}
            onChange={(mode) => set({ mode })}
          />
        </View>
        <Text tone="muted">{t(`plans.modeTexts.${draft.mode}`)}</Text>
        <Row>
          <Icon name={isReady ? "check-circle" : "alert-circle"} />
          <Text style={{ flex: 1 }}>
            {`${t("plans.gateway", { name: "Stripe" })}. ${t(isReady ? "plans.ready" : "plans.notReady")}`}
          </Text>
        </Row>
      </Panel>
      <Panel>
        <Label kind="heading" tip={t("plans.offerTip")}>
          {t("plans.offer")}
        </Label>
        {draft.plans.length ? (
          <Table draft={draft} onChange={setDraft} />
        ) : (
          <Text tone="muted">{t("plans.noPlans")}</Text>
        )}
        <Amounts>
          <Adder
            label={t("plans.planName")}
            action={t("plans.addPlan")}
            onAdd={(name) => withPlan(draft, name)}
            onDone={setDraft}
          />
          <Adder
            label={t("plans.limitName")}
            tip={t("plans.limitTip")}
            action={t("plans.addLimit")}
            onAdd={(name) => withLimit(draft, name)}
            onDone={setDraft}
          />
        </Amounts>
        {draft.plans.length > 0 && (
          <View style={{ maxWidth: 320 }}>
            <Select
              label={t("plans.highlight")}
              options={[
                { value: "", label: t("plans.noHighlight") },
                ...draft.plans.map(({ id, cells }) => ({
                  value: id,
                  label: cells.name || id,
                })),
              ]}
              value={draft.highlighted}
              onChange={(highlighted) => set({ highlighted })}
            />
          </View>
        )}
      </Panel>
      <Panel>
        <Text kind="heading">{t("plans.rules")}</Text>
        <Amounts>
          {GENERAL.map((name) => (
            <Cell key={name}>
              <Field
                label={t(`plans.general.${name}`)}
                keyboardType="number-pad"
                value={draft.general[name]}
                error={
                  isGeneralWrong(name, draft.general[name])
                    ? t("plans.wrong")
                    : undefined
                }
                onChangeText={(text) =>
                  set({ general: { ...draft.general, [name]: text } })
                }
              />
            </Cell>
          ))}
        </Amounts>
        <Packs draft={draft} onChange={setDraft} />
      </Panel>
      <Panel>
        {change.error && <Notice>{change.error.message}</Notice>}
        {isChanged && problem && (
          <Notice tone="late">{t(`plans.problems.${problem}`)}</Notice>
        )}
        <Row wrap>
          <Button
            kind="main"
            label={t("common.save")}
            disabled={!isChanged || !!problem}
            busy={change.isPending}
            onPress={() =>
              change.mutate(fromDraft(draft, offer), {
                onSuccess: (next) => setDraft(toDraft(next)),
              })
            }
          />
          {isChanged && (
            <>
              <Button
                label={t("plans.discard")}
                onPress={() => {
                  change.reset();
                  setDraft(saved);
                }}
              />
              <Text tone="muted">{t("plans.unsaved")}</Text>
            </>
          )}
        </Row>
      </Panel>
    </>
  );
}

const Cell = ({ children }: { children: ReactNode }) => (
  <View style={{ flexGrow: 1, flexBasis: 200, maxWidth: 320 }}>{children}</View>
);

const COLUMN = 128;

/** On a phone, one plan at a time. On a computer, all of them side by side. */
function Table({
  draft,
  onChange,
}: {
  draft: OfferDraft;
  onChange: (next: OfferDraft) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const nameOf = useCellName();
  const [asked, setAsked] = useState("");
  const cells = cellsOf(draft);
  const one = draft.plans.find(({ id }) => id === asked) ?? draft.plans[0];
  const shown = wide ? draft.plans : [one];
  const write = (id: string, cell: string, text: string) =>
    onChange({
      ...draft,
      plans: draft.plans.map((plan) =>
        plan.id === id
          ? { ...plan, cells: { ...plan.cells, [cell]: text } }
          : plan
      ),
    });
  const table = (
    <View style={{ flexGrow: 1 }}>
      {cells.map((cell) => {
        const limit = limitOf(cell);
        return (
          <View
            key={cell}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingVertical: 6,
              borderTopWidth: 1,
              borderColor: theme.edge,
            }}
          >
            <Row gap={2} style={{ flex: 1, minWidth: wide ? 130 : 110 }}>
              <Text style={{ flex: 1 }}>{nameOf(cell)}</Text>
              {limit !== null && (
                <Button
                  iconOnly
                  icon="x"
                  label={t("plans.removeLimit", { limit: nameOf(cell) })}
                  onPress={() =>
                    onChange({
                      ...draft,
                      limits: draft.limits.filter((key) => key !== limit),
                    })
                  }
                />
              )}
            </Row>
            {shown.map((plan) => (
              <View key={plan.id} style={{ width: COLUMN }}>
                <Field
                  name={`${nameOf(cell)}: ${plan.cells.name || plan.id}`}
                  keyboardType={cell === "name" ? "default" : "decimal-pad"}
                  value={plan.cells[cell] ?? ""}
                  placeholder={isPrice(cell) ? "0" : undefined}
                  error={
                    isCellWrong(cell, plan.cells[cell] ?? "")
                      ? t("plans.wrong")
                      : undefined
                  }
                  onChangeText={(text) => write(plan.id, cell, text)}
                />
              </View>
            ))}
          </View>
        );
      })}
      <View style={{ flexDirection: "row", gap: 10, paddingTop: 6 }}>
        <View style={{ flex: 1, minWidth: wide ? 130 : 110 }} />
        {shown.map((plan) => (
          <View key={plan.id} style={{ width: COLUMN }}>
            <Button
              kind="danger"
              icon="trash-2"
              iconOnly
              label={t("plans.removePlan", { plan: plan.cells.name })}
              onPress={() =>
                onChange({
                  ...draft,
                  highlighted:
                    draft.highlighted === plan.id ? "" : draft.highlighted,
                  plans: draft.plans.filter(({ id }) => id !== plan.id),
                })
              }
            />
          </View>
        ))}
      </View>
    </View>
  );
  if (wide) {
    return (
      <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
        {table}
      </ScrollView>
    );
  }
  return (
    <>
      <Select
        label={t("plans.plan")}
        options={draft.plans.map(({ id, cells }) => ({
          value: id,
          label: cells.name || id,
        }))}
        value={one.id}
        onChange={setAsked}
      />
      {table}
    </>
  );
}

function Adder({
  label,
  tip,
  action,
  onAdd,
  onDone,
}: {
  label: string;
  tip?: string;
  action: string;
  onAdd: (name: string) => OfferDraft | null;
  onDone: (next: OfferDraft) => void;
}) {
  const [name, setName] = useState("");
  const next = name.trim() ? onAdd(name) : null;
  return (
    <Row
      style={{
        alignItems: "flex-end",
        flexGrow: 1,
        flexBasis: 280,
        maxWidth: "100%",
      }}
    >
      <View style={{ flex: 1, minWidth: 0, maxWidth: 260 }}>
        <Field
          label={label}
          tip={tip}
          maxLength={40}
          autoCorrect={false}
          value={name}
          onChangeText={setName}
        />
      </View>
      <Button
        icon="plus"
        label={action}
        disabled={!next}
        onPress={() => {
          if (!next) return;
          onDone(next);
          setName("");
        }}
      />
    </Row>
  );
}

function Packs({
  draft,
  onChange,
}: {
  draft: OfferDraft;
  onChange: (next: OfferDraft) => void;
}) {
  const { t } = useTranslation();
  const { packs } = draft;
  const write = (id: string, next: Partial<(typeof packs)[number]>) =>
    onChange({
      ...draft,
      packs: packs.map((pack) =>
        pack.id === id ? { ...pack, ...next } : pack
      ),
    });
  return (
    <View style={{ gap: 10 }}>
      <Text kind="heading">{t("plans.packs")}</Text>
      {packs.map((pack, index) => {
        const wrong = isPackWrong(pack);
        return (
          <Row key={pack.id} style={{ alignItems: "flex-end" }}>
            <View style={{ flex: 1, maxWidth: 200 }}>
              <Field
                label={t("plans.packPrice")}
                keyboardType="decimal-pad"
                value={pack.price}
                error={wrong.price ? t("plans.wrong") : undefined}
                onChangeText={(price) => write(pack.id, { price })}
              />
            </View>
            <View style={{ flex: 1, maxWidth: 200 }}>
              <Field
                label={t("plans.packDollars")}
                keyboardType="decimal-pad"
                value={pack.dollars}
                error={wrong.dollars ? t("plans.wrong") : undefined}
                onChangeText={(dollars) => write(pack.id, { dollars })}
              />
            </View>
            <View style={{ flex: 1, maxWidth: 200 }}>
              <Field
                label={t("plans.packCredits")}
                keyboardType="number-pad"
                value={pack.credits}
                error={wrong.credits ? t("plans.wrong") : undefined}
                onChangeText={(credits) => write(pack.id, { credits })}
              />
            </View>
            <Button
              kind="danger"
              iconOnly
              icon="trash-2"
              label={t("plans.removePack", { number: index + 1 })}
              onPress={() =>
                onChange({
                  ...draft,
                  packs: packs.filter(({ id }) => id !== pack.id),
                })
              }
            />
          </Row>
        );
      })}
      <Row>
        <Button
          icon="plus"
          label={t("plans.addPack")}
          disabled={packs.length >= 10}
          onPress={() => onChange(withPack(draft))}
        />
      </Row>
    </View>
  );
}
