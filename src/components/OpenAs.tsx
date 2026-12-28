import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useVisit } from "@/lib/data";
import { MINUTES, SHORTEST_REASON, doorOf, firstName } from "@/lib/people";
import type { Person } from "@/lib/types";
import { Actions } from "./Actions";
import { Choice, Field, Notice, Sheet, Text } from "./ui";

export interface VisitDraft {
  mode: "see" | "change";
  reason: string;
}

/** Opens the app in another tab, as this person sees it. */
export function OpenAs({
  person,
  draft,
  onChange: setDraft,
}: {
  person: Person;
  /** Null while it is closed */
  draft: VisitDraft | null;
  onChange: (draft: VisitDraft | null) => void;
}) {
  const { t } = useTranslation();
  const [isBlocked, setIsBlocked] = useState(false);
  const visit = useVisit(person);
  const name = firstName(person.name);
  const { mode, reason } = draft ?? { mode: "see", reason: "" };
  const close = () => {
    setDraft(null);
    setIsBlocked(false);
    visit.reset();
  };
  const open = () => {
    // Now, as browsers refuse a tab that only opens after an answer
    const tab = window.open("", "_blank");
    setIsBlocked(!tab);
    if (!tab) return;
    tab.opener = null;
    visit.mutate(
      { reason: reason.trim(), can_change: mode === "change" },
      {
        onSuccess: ({ url, code }) => {
          tab.location.replace(doorOf(url, code));
          close();
        },
        onError: () => tab.close(),
      }
    );
  };
  return (
    <Sheet
      open={!!draft}
      title={t("visits.title", { name: person.name })}
      onClose={close}
      footer={
        <Actions
          main={{
            label: t("visits.open", { app: person.app_name }),
            disabled: reason.trim().length < SHORTEST_REASON,
            busy: visit.isPending,
            onPress: open,
          }}
          others={[
            { label: t("common.keepIt"), tone: "muted", onPress: close },
          ]}
        />
      }
    >
      <Text>{t("visits.text")}</Text>
      <Choice<VisitDraft["mode"]>
        name={t("visits.permission")}
        options={[
          { value: "see", label: t("visits.see") },
          { value: "change", label: t("visits.change") },
        ]}
        value={mode}
        onChange={(next) => setDraft({ mode: next, reason })}
      />
      <Text kind="small" tone="muted">
        {t(mode === "see" ? "visits.seeText" : "visits.changeText", { name })}
      </Text>
      <Field
        label={t("visits.reason")}
        placeholder={t("visits.reasonHint")}
        maxLength={200}
        value={reason}
        onChangeText={(text) => setDraft({ mode, reason: text })}
      />
      <Text kind="small" tone="muted">
        {t("visits.ends", { count: MINUTES })}
      </Text>
      {isBlocked && <Notice tone="late">{t("visits.noTab")}</Notice>}
      {visit.error && <Notice>{visit.error.message}</Notice>}
    </Sheet>
  );
}
