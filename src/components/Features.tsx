import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Pressable, View } from "react-native";
import {
  useChangeFeature,
  useDeleteFeature,
  useFeatureChanges,
  useFeatures,
} from "@/lib/data";
import { dateAndTime } from "@/lib/dates";
import { rulesOf, whoHas } from "@/lib/features";
import { useTheme } from "@/lib/theme";
import type { Feature, FeatureRules } from "@/lib/types";
import { SkeletonList } from "./Marks";
import { Reveal } from "./motion";
import {
  Button,
  Choice,
  ConfirmSheet,
  Fetched,
  Field,
  Icon,
  Label,
  Notice,
  NumberField,
  Panel,
  Row,
  Sheet,
  Text,
  Toggle,
} from "./ui";

const OFF: FeatureRules = {
  enabled: false,
  rollout: "everyone",
  percentage: 0,
  users: [],
  excluded_users: [],
};

/** Turns the features of an app on and off, and chooses who has them. */
export function FeaturesPart({ app }: { app: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const features = useFeatures(app);
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const isName = /^[a-z][a-z0-9-]{0,59}$/.test(name);
  return (
    <Fetched query={features} placeholder={<SkeletonList rows={3} />}>
      {(all) => (
        <Panel>
          <Label kind="heading" tip={t("features.tip")}>
            {t("features.title")}
          </Label>
          <View>
            {all.map((feature) => (
              <Pressable
                key={feature.key}
                accessibilityRole="button"
                accessibilityLabel={t("features.change", { name: feature.key })}
                onPress={() => setOpen(feature.key)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 12,
                  borderTopWidth: 1,
                  borderColor: theme.edge,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Icon
                  name={feature.enabled ? "check-circle" : "circle"}
                  size={18}
                  color={feature.enabled ? theme.income : theme.muted}
                />
                <View style={{ flex: 1 }}>
                  <Text kind="figure">{feature.key}</Text>
                  <Text kind="small" tone="muted">
                    {whoHas(feature)}
                  </Text>
                </View>
                <Icon name="chevron-right" color={theme.muted} />
              </Pressable>
            ))}
          </View>
          <View style={{ maxWidth: 380 }}>
            <Field
              label={t("features.other")}
              tip={t("features.otherTip")}
              placeholder={t("features.otherExample")}
              autoCapitalize="none"
              autoCorrect={false}
              value={name}
              onChangeText={(text) =>
                setName(text.toLowerCase().replace(/[^a-z0-9-]/g, "-"))
              }
            />
          </View>
          <Reveal open={isName} gap={12}>
            <Row>
              <Button
                icon="settings"
                label={t("features.configure")}
                onPress={() => setOpen(name)}
              />
            </Row>
          </Reveal>
          {open && (
            <FeatureSheet
              key={open}
              app={app}
              name={open}
              feature={all.find(({ key }) => key === open)}
              onClose={() => setOpen(null)}
              onDone={() => {
                setOpen(null);
                setName("");
              }}
            />
          )}
        </Panel>
      )}
    </Fetched>
  );
}

const ROLLOUTS = [
  ["everyone", "features.everyone"],
  ["percentage", "features.percentage"],
  ["users", "features.chosen"],
] as const;

function FeatureSheet({
  app,
  name,
  feature,
  onClose,
  onDone,
}: {
  app: string;
  name: string;
  /** Missing when nobody ever changed it */
  feature: Feature | undefined;
  onClose: () => void;
  /** Saved or deleted */
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const saved = feature ? rulesOf(feature) : OFF;
  const [rules, setRules] = useState(saved);
  const change = useChangeFeature(app);
  const remove = useDeleteFeature(app);
  const [isDeleting, setIsDeleting] = useState(false);
  const error = change.error ?? remove.error;
  const set = (next: Partial<FeatureRules>) => setRules({ ...rules, ...next });
  return (
    <Sheet
      open
      title={name}
      onClose={onClose}
      footer={
        <>
          {error && <Notice>{error.message}</Notice>}
          <Row style={{ justifyContent: "flex-end" }}>
            {feature && (
              <Button
                kind="danger"
                icon="trash-2"
                label={t("features.delete")}
                disabled={change.isPending}
                onPress={() => {
                  change.reset();
                  setIsDeleting(true);
                }}
              />
            )}
            <Text tone="muted" kind="small" style={{ flex: 1 }}>
              {whoHas(rules)}
            </Text>
            <Button
              kind="main"
              label={t("common.save")}
              disabled={
                !!feature && JSON.stringify(rules) === JSON.stringify(saved)
              }
              busy={change.isPending}
              onPress={() =>
                change.mutate({ key: name, rules }, { onSuccess: onDone })
              }
            />
          </Row>
        </>
      }
    >
      <Toggle
        label={t("features.turnedOn")}
        tip={t("features.turnedOnTip")}
        value={rules.enabled}
        onChange={(enabled) => set({ enabled })}
      />
      <Choice<FeatureRules["rollout"]>
        label={t("features.whoHasIt")}
        tip={t("features.whoHasItTip")}
        options={ROLLOUTS.map(([value, label]) => ({
          value,
          label: t(label),
        }))}
        value={rules.rollout}
        onChange={(rollout) => set({ rollout })}
      />
      <Reveal open={rules.rollout === "percentage"} gap={12}>
        <NumberField
          label={t("features.share")}
          tip={t("features.shareTip")}
          value={rules.percentage}
          onChange={(percentage) => set({ percentage })}
          max={100}
          step={5}
        />
      </Reveal>
      <Reveal open={rules.rollout !== "everyone"} gap={12}>
        <PeopleList
          label={t("features.always")}
          tip={t("features.alwaysTip")}
          people={rules.users}
          others={rules.excluded_users}
          onChange={(users) => set({ users })}
        />
      </Reveal>
      <PeopleList
        label={t("features.never")}
        tip={t("features.neverTip")}
        people={rules.excluded_users}
        // The ones of the other list may be hidden, and are kept for later
        others={rules.users}
        onChange={(excluded_users) => set({ excluded_users })}
      />
      {feature && <History app={app} name={name} />}
      <ConfirmSheet
        open={isDeleting}
        title={t("features.deleteTitle", { name })}
        message={t("features.deleteText")}
        action={t("features.deleteIt")}
        busy={remove.isPending}
        onClose={() => setIsDeleting(false)}
        onConfirm={() =>
          remove.mutate(name, {
            onSuccess: onDone,
            onError: () => setIsDeleting(false),
          })
        }
      />
    </Sheet>
  );
}

/** As the app writes them: people, in most of them. */
function PeopleList({
  label,
  tip,
  people,
  others,
  onChange,
}: {
  label: string;
  tip: string;
  people: string[];
  others: string[];
  onChange: (people: string[]) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [text, setText] = useState("");
  const typed = text.trim();
  const taken = [...people, ...others];
  const add = (person: string) => {
    onChange([...people, person].sort());
    setText("");
  };
  const isSomeone = typed.length > 0 && typed.length <= 255;
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <Field
            label={label}
            tip={tip}
            placeholder={t("features.person")}
            autoCapitalize="none"
            autoCorrect={false}
            value={text}
            onChangeText={setText}
          />
        </View>
        {isSomeone && !taken.includes(typed) && (
          <Button
            icon="plus"
            label={t("common.add")}
            onPress={() => add(typed)}
          />
        )}
      </Row>
      {isSomeone && others.includes(typed) && (
        <Text kind="small" tone="muted">
          {t("features.inOther")}
        </Text>
      )}
      {people.map((person) => (
        <Row
          key={person}
          style={{ borderTopWidth: 1, borderColor: theme.edge, paddingTop: 4 }}
        >
          <Text style={{ flex: 1 }} numberOfLines={1}>
            {person}
          </Text>
          <Button
            iconOnly
            icon="x"
            label={t("features.removeOne", { person })}
            onPress={() => onChange(people.filter((other) => other !== person))}
          />
        </Row>
      ))}
    </View>
  );
}

function History({ app, name }: { app: string; name: string }) {
  const { t } = useTranslation();
  const changes = useFeatureChanges(app, name);
  return (
    <>
      <Text kind="heading">{t("features.lastChanges")}</Text>
      <Fetched query={changes}>
        {(all) =>
          all.length ? (
            <View style={{ gap: 4 }}>
              {all.slice(0, 5).map((change) => (
                <Text key={change.changed_at} kind="small">
                  {t("features.changeText", {
                    what: whoHas(change),
                    who: change.changed_by,
                    date: dateAndTime(change.changed_at),
                  })}
                </Text>
              ))}
            </View>
          ) : (
            <Text tone="muted">{t("features.neverChanged")}</Text>
          )
        }
      </Fetched>
    </>
  );
}
