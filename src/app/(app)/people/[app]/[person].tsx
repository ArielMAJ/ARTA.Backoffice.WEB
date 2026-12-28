import { type Href, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Actions } from "@/components/Actions";
import { Fact, Line, Tag } from "@/components/Lists";
import { SkeletonList } from "@/components/Marks";
import { OpenAs, type VisitDraft } from "@/components/OpenAs";
import {
  ConfirmSheet,
  Fetched,
  Field,
  Label,
  Notice,
  Panel,
  Screen,
  Sheet,
  Text,
  Toggle,
} from "@/components/ui";
import { LANGUAGES, type Language } from "@/i18n";
import {
  useBlockPerson,
  useChangePerson,
  useEndLogins,
  usePerson,
  useSendPasswordLink,
} from "@/lib/data";
import { dateAndTime, shortDate } from "@/lib/dates";
import { useDraft } from "@/lib/draft";
import { firstName, minutesOf } from "@/lib/people";
import { usePlanNames } from "@/lib/plan-names";
import { useIsWide } from "@/lib/theme";
import type { LoginMethod, Person } from "@/lib/types";

export default function PersonPage() {
  const { t } = useTranslation();
  const { app, person: id } = useLocalSearchParams<{
    app: string;
    person: string;
  }>();
  const person = usePerson(app, id);
  const { name, email, app_name } = person.data ?? {};
  return (
    <Screen
      title={name ?? t("people.one")}
      subtitle={email && `${email} · ${app_name}`}
    >
      <Fetched query={person} placeholder={<SkeletonList rows={3} />}>
        {(data) => (
          <View style={{ maxWidth: 980, width: "100%", gap: 14 }}>
            <WhatToDo person={data} />
            <About person={data} />
            {(data.allows_visits || data.visits.length > 0) && (
              <Visits person={data} />
            )}
          </View>
        )}
      </Fetched>
    </Screen>
  );
}

function WhatToDo({ person }: { person: Person }) {
  const { t } = useTranslation();
  // It is still here after going to ARTA for the password and back
  const [visit, setVisit] = useDraft<VisitDraft | null>(
    `visit.${person.id}`,
    null
  );
  const [isEditing, setIsEditing] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const block = useBlockPerson(person);
  const name = firstName(person.name);
  const { is_blocked } = person;
  return (
    <>
      {is_blocked && (
        <View style={{ flexDirection: "row" }}>
          <Tag text={t("people.blocked")} />
        </View>
      )}
      <Actions
        start
        main={
          person.allows_visits &&
          !is_blocked && {
            label: t("visits.as", { name }),
            onPress: () => setVisit({ mode: "see", reason: "" }),
          }
        }
        others={[
          { label: t("people.edit"), onPress: () => setIsEditing(true) },
          is_blocked
            ? {
                label: t("people.unblock"),
                busy: block.isPending,
                onPress: () => block.mutate(false),
              }
            : {
                label: t("people.block"),
                tone: "muted",
                onPress: () => setIsAsking(true),
              },
        ]}
      />
      {block.error && <Notice>{block.error.message}</Notice>}
      <OpenAs person={person} draft={visit} onChange={setVisit} />
      <Edit
        open={isEditing}
        person={person}
        onClose={() => setIsEditing(false)}
      />
      <ConfirmSheet
        open={isAsking}
        title={t("people.blockNamed", { name: person.name })}
        message={t("people.blockText", { app: person.app_name })}
        action={t("people.block")}
        busy={block.isPending}
        onClose={() => setIsAsking(false)}
        onConfirm={() =>
          block.mutate(true, { onSettled: () => setIsAsking(false) })
        }
      />
    </>
  );
}

function Edit({
  person,
  open,
  onClose,
}: {
  person: Person;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { name, email, is_email_confirmed } = person;
  const saved = { name, email, is_email_confirmed };
  const [draft, setDraft] = useDraft(`person.${person.id}`, saved);
  const change = useChangePerson(person);
  const isChanged = JSON.stringify(draft) !== JSON.stringify(saved);
  const close = () => {
    setDraft(saved);
    change.reset();
    onClose();
  };
  return (
    <Sheet
      // With something that wasn't saved, it was left to write the password
      open={open || isChanged}
      title={t("people.edit")}
      onClose={close}
      footer={
        <Actions
          main={{
            label: t("common.save"),
            disabled: !isChanged || !draft.name.trim() || !draft.email.trim(),
            busy: change.isPending,
            onPress: () => change.mutate(draft, { onSuccess: close }),
          }}
          others={[
            { label: t("common.keepIt"), tone: "muted", onPress: close },
          ]}
        />
      }
    >
      <Field
        label={t("people.name")}
        value={draft.name}
        onChangeText={(text) => setDraft({ ...draft, name: text })}
      />
      <Field
        label={t("people.email")}
        hint={draft.email !== email ? t("people.emailHint") : undefined}
        autoCapitalize="none"
        autoCorrect={false}
        inputMode="email"
        value={draft.email}
        onChangeText={(text) => setDraft({ ...draft, email: text })}
      />
      <Toggle
        label={t("people.isConfirmed")}
        value={draft.is_email_confirmed}
        onChange={(on) => setDraft({ ...draft, is_email_confirmed: on })}
      />
      {change.error && <Notice>{change.error.message}</Notice>}
    </Sheet>
  );
}

function About({ person }: { person: Person }) {
  const wide = useIsWide();
  const half = { flex: wide ? 1 : undefined };
  return (
    <View
      style={{
        flexDirection: wide ? "row" : "column",
        gap: 14,
        alignItems: wide ? "flex-start" : "stretch",
      }}
    >
      <Panel style={{ ...half, gap: 9 }}>
        <Account person={person} />
      </Panel>
      {(person.companies || person.is_missing_companies) && (
        <Panel style={{ ...half, gap: 0 }}>
          <Companies person={person} />
        </Panel>
      )}
    </View>
  );
}

function Account({ person }: { person: Person }) {
  const { t } = useTranslation();
  const end = useEndLogins(person);
  const send = useSendPasswordLink(person);
  const enters = [
    person.has_password && t("people.password"),
    ...person.providers.map((one) => t(`logins.methods.${one as LoginMethod}`)),
  ].filter(Boolean);
  const yes = (is: boolean) => t(is ? "common.yes" : "common.no");
  const error = end.error ?? send.error;
  return (
    <>
      <Text kind="heading">{t("people.account")}</Text>
      <Fact
        name={t("people.isConfirmed")}
        value={yes(person.is_email_confirmed)}
      />
      <Fact name={t("people.enters")} value={enters.join(", ") || "—"} />
      <Fact name={t("people.online")} value={yes(person.is_online)} />
      <Fact name={t("people.since")} value={shortDate(person.created_at)} />
      {person.language && (
        <Fact
          name={t("people.language")}
          value={LANGUAGES[person.language as Language] ?? person.language}
        />
      )}
      <Fact name="ID" value={String(person.id)} />
      <Actions
        start
        others={[
          !person.is_blocked && {
            label: t("people.sendPassword"),
            busy: send.isPending,
            onPress: () => send.mutate(),
          },
          person.is_online && {
            label: t("people.end"),
            busy: end.isPending,
            onPress: () => end.mutate(),
          },
        ]}
      />
      {send.isSuccess && (
        <Notice tone="income">
          {t("people.sent", { email: person.email })}
        </Notice>
      )}
      {error && <Notice>{error.message}</Notice>}
    </>
  );
}

function Companies({ person }: { person: Person }) {
  const { t } = useTranslation();
  const planOf = usePlanNames(person.app);
  return (
    <>
      <Text kind="heading">{t("companies.title")}</Text>
      {person.companies?.map((one, index) => (
        <Line
          key={one.id}
          first={!index}
          title={one.name}
          text={`${t(`companies.roles.${one.role}`)} · ${planOf(one.plan)}`}
          mark={one.suspended && <Tag text={t("companies.suspended")} />}
          onPress={() =>
            router.navigate(`/apps/${person.app}/companies/${one.id}` as Href)
          }
        />
      ))}
      {!person.companies?.length && (
        <Text tone="muted" style={{ paddingTop: 8 }}>
          {t(person.companies ? "people.noCompanies" : "people.missing")}
        </Text>
      )}
    </>
  );
}

function Visits({ person }: { person: Person }) {
  const { t } = useTranslation();
  return (
    <Panel style={{ gap: 0 }}>
      <Label kind="heading" tip={t("visits.listTip")}>
        {t("visits.list")}
      </Label>
      {person.visits.map((one, index) => (
        <Line
          key={one.opened_at}
          first={!index}
          title={one.by || t("logins.someone")}
          text={`${t(one.can_change ? "visits.change" : "visits.see")} · “${one.reason}”`}
          right={[
            dateAndTime(one.opened_at),
            one.ended_at
              ? t("visits.minutes", {
                  count: minutesOf(one.opened_at, one.ended_at),
                })
              : t("visits.now"),
          ].join(" · ")}
        />
      ))}
      {!person.visits.length && (
        <Text tone="muted" style={{ paddingTop: 8 }}>
          {t("visits.none")}
        </Text>
      )}
    </Panel>
  );
}
