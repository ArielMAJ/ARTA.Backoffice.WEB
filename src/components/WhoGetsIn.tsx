import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { type AccessDraft, emailsIn, usesList } from "@/lib/access";
import { number } from "@/lib/numbers";
import { useTheme } from "@/lib/theme";
import { Amount, Amounts } from "./Amounts";
import { Reveal } from "./motion";
import { Button, Choice, Field, Row, Text } from "./ui";

/** Who can have an account in an app, who can log in to it, and how many. */
export function WhoGetsIn({
  access,
  accounts,
  online,
  onChange,
}: {
  access: AccessDraft;
  accounts: number;
  /** Null when the app keeps its own logins, and nobody here can count them */
  online: number | null;
  onChange: (access: AccessDraft) => void;
}) {
  const { t } = useTranslation();
  const set = (next: Partial<AccessDraft>) => onChange({ ...access, ...next });
  return (
    <View style={{ gap: 14 }}>
      <Text kind="heading">{t("access.title")}</Text>
      <View style={{ maxWidth: 520, gap: 14 }}>
        <Choice<AccessDraft["who_registers"]>
          label={t("access.register")}
          options={(["everyone", "list", "nobody"] as const).map((value) => ({
            value,
            label: t(`access.registers.${value}`),
          }))}
          value={access.who_registers}
          onChange={(who_registers) => set({ who_registers })}
        />
        <Choice<AccessDraft["who_enters"]>
          label={t("access.enter")}
          options={(["everyone", "list"] as const).map((value) => ({
            value,
            label: t(`access.enters.${value}`),
          }))}
          value={access.who_enters}
          onChange={(who_enters) => set({ who_enters })}
        />
      </View>
      <Text tone="muted">
        {t(`access.meaning.${access.who_registers}_${access.who_enters}`)}
      </Text>
      <Reveal open={usesList(access)} gap={14}>
        <Emails emails={access.emails} onChange={(emails) => set({ emails })} />
      </Reveal>
      <Amounts>
        <Amount
          label={t("access.accounts")}
          tip={t("access.accountsTip")}
          hint={t("access.accountsHint", { now: number(accounts) })}
          empty={t("common.noLimit")}
          value={access.max_accounts}
          onChange={(max_accounts) => set({ max_accounts })}
        />
        {online !== null && (
          <Amount
            label={t("access.online")}
            tip={t("access.onlineTip")}
            hint={t("access.onlineHint", { now: number(online) })}
            empty={t("common.noLimit")}
            value={access.max_online}
            onChange={(max_online) => set({ max_online })}
          />
        )}
      </Amounts>
      {online === null && (
        <Text kind="small" tone="muted">
          {t("access.ownLogins")}
        </Text>
      )}
    </View>
  );
}

const PAGE = 10;

/** One by one, or many pasted at the same time. */
function Emails({
  emails,
  onChange,
}: {
  emails: string[];
  onChange: (emails: string[]) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [text, setText] = useState("");
  const [shown, setShown] = useState(PAGE);
  const { right, wrong } = emailsIn(text);
  const add = () => {
    onChange([...new Set([...emails, ...right])].sort());
    // What isn't an email stays, to be corrected
    setText(wrong.join(" "));
  };
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <Field
            label={t("access.emails", { count: emails.length })}
            tip={{ title: t("access.invited"), text: t("access.emailsTip") }}
            placeholder={t("access.emailsExample")}
            autoCapitalize="none"
            autoCorrect={false}
            inputMode="email"
            value={text}
            onChangeText={setText}
            onSubmitEditing={add}
          />
        </View>
        <Button
          icon="plus"
          label={
            right.length > 1
              ? t("access.addMany", { count: right.length })
              : t("common.add")
          }
          disabled={!right.length}
          onPress={add}
        />
      </Row>
      <Reveal open={wrong.length > 0 && right.length > 0} gap={6}>
        <Text kind="small" tone="late">
          {t("access.notEmails", { which: wrong.slice(0, 3).join(", ") })}
        </Text>
      </Reveal>
      {emails.slice(0, shown).map((email) => (
        <Row
          key={email}
          style={{ borderTopWidth: 1, borderColor: theme.edge, paddingTop: 4 }}
        >
          <Text style={{ flex: 1 }} numberOfLines={1}>
            {email}
          </Text>
          <Button
            iconOnly
            icon="x"
            label={t("features.removeOne", { person: email })}
            onPress={() => onChange(emails.filter((one) => one !== email))}
          />
        </Row>
      ))}
      {emails.length > shown && (
        <Row>
          <Button
            label={t("common.showMore")}
            onPress={() => setShown(shown + 50)}
          />
        </Row>
      )}
    </View>
  );
}
