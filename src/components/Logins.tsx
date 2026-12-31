import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
  useAddApp,
  useAllowVisits,
  useChangeLogins,
  useLoginChanges,
  useTurnLogins,
} from "@/lib/data";
import { dateAndTime } from "@/lib/dates";
import {
  SOON,
  type Draft,
  draftOf,
  usualReturn,
  withMethod,
  comesBack,
} from "@/lib/logins";
import { problemOf } from "@/lib/access";
import { changeOf, problemsOf } from "@/lib/duration";
import { useDraft } from "@/lib/draft";
import { useTheme } from "@/lib/theme";
import type { LoginChange, LoginMethod, Logins, NewKeys } from "@/lib/types";
import { ShowOnce } from "./Keys";
import { LoginDuration, useSaysDuration } from "./LoginDuration";
import { WhoGetsIn } from "./WhoGetsIn";
import { Reveal } from "./motion";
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

/** Changes with the email of the account in their details */
const ABOUT_SOMEONE = new Set<LoginChange["what"]>([
  "account_changed",
  "account_blocked",
  "account_unblocked",
  "account_left",
  "password_sent",
]);

const ADDRESS = {
  autoCapitalize: "none",
  autoCorrect: false,
  inputMode: "url",
  spellCheck: false,
} as const;

/** How people log in to an app, and where they come back to. */
export function LoginsPart({
  app,
  logins,
  canVisit,
}: {
  app: string;
  logins: Logins;
  /** The app knows how to be opened as one of its users */
  canVisit?: boolean;
}) {
  const { t } = useTranslation();
  const change = useChangeLogins(app);
  const saved = draftOf(logins);
  const [draft, setDraft] = useDraft(`logins.${app}`, saved);
  const set = (next: Partial<Draft>) => setDraft({ ...draft, ...next });
  const isChanged = JSON.stringify(draft) !== JSON.stringify(saved);
  const { duration } = draft;
  const wrong = duration && problemsOf(duration);
  const problem = draft.methods.length
    ? ((draft.access && problemOf(draft.access)) ??
      wrong?.idle ??
      wrong?.longest)
    : ("logins.chooseOne" as const);
  const hasArta = draft.methods.includes("arta");
  const names = SOON.filter((one) => !logins.ready.includes(one)).map((one) =>
    t(`logins.methods.${one}`)
  );
  return (
    <>
      {!logins.is_active && <Notice tone="late">{t("logins.isOff")}</Notice>}
      <Panel style={{ gap: 18 }}>
        <View style={{ gap: 6 }}>
          <Label kind="heading" tip={t("logins.methodsTip")}>
            {t("logins.how")}
          </Label>
          {logins.ready.map((method) => (
            <Toggle
              key={method}
              label={t(`logins.methods.${method}`)}
              value={draft.methods.includes(method)}
              onChange={(on) => setDraft(withMethod(draft, method, on))}
            />
          ))}
          {names.length > 0 && (
            <Text kind="small" tone="muted">
              {t("logins.soon", { names: names.join(", ") })}
            </Text>
          )}
        </View>
        <Reveal open={comesBack(draft.methods)} gap={18}>
          <View style={{ gap: 12 }}>
            <Text kind="heading">{t("logins.arta")}</Text>
            <Returns
              app={draft.url}
              all={draft.redirects}
              onChange={(redirects) => set({ redirects })}
            />
            <Reveal open={hasArta} gap={12}>
              <Field
                label={t("logins.start")}
                tip={t("logins.startTip")}
                placeholder={usualReturn(draft.url)}
                {...ADDRESS}
                value={draft.login_url}
                onChangeText={(login_url) => set({ login_url })}
              />
            </Reveal>
          </View>
        </Reveal>
        {draft.access && (
          <WhoGetsIn
            access={draft.access}
            accounts={logins.accounts ?? 0}
            online={
              // One that only asks who the person is keeps its own logins
              draft.methods.includes("password") ? (logins.online ?? 0) : null
            }
            onChange={(access) => set({ access })}
          />
        )}
        {/* One that only asks who the person is keeps its own logins */}
        {duration && draft.methods.includes("password") && (
          <LoginDuration
            duration={duration}
            isChanged={
              JSON.stringify(duration) !== JSON.stringify(saved.duration)
            }
            changesPlaces={duration.one_login !== saved.duration?.one_login}
            onChange={(next) => set({ duration: next })}
          />
        )}
        <View style={{ gap: 12 }}>
          <Text kind="heading">{t("logins.app")}</Text>
          <Field
            label={t("logins.name")}
            tip={t("logins.nameTip")}
            value={draft.name}
            onChangeText={(name) => set({ name })}
          />
          <Field
            label={t("logins.url")}
            tip={t("logins.urlTip")}
            placeholder="https://app.artadevs.tech"
            {...ADDRESS}
            value={draft.url}
            onChangeText={(url) => set({ url })}
          />
        </View>
        {change.error && <Notice>{change.error.message}</Notice>}
        <Row style={{ justifyContent: "flex-end" }} wrap>
          <Text kind="small" tone="muted" style={{ flex: 1, minWidth: 160 }}>
            {problem
              ? t(problem)
              : isChanged
                ? t("logins.notSaved")
                : t("logins.allSaved")}
          </Text>
          {isChanged && (
            <Button
              label={t("logins.undo")}
              onPress={() => {
                setDraft(saved);
                change.reset();
              }}
            />
          )}
          <Button
            kind="main"
            label={t("common.save")}
            disabled={!isChanged || !!problem}
            busy={change.isPending}
            onPress={() =>
              change.mutate(draft, { onSuccess: () => setDraft(saved) })
            }
          />
        </Row>
      </Panel>
      {logins.allows_visits !== undefined &&
        (canVisit || logins.allows_visits) && (
          <AllowVisits app={app} isOn={logins.allows_visits} />
        )}
      <History app={app} />
      <OnAndOff app={app} logins={logins} />
    </>
  );
}

/** One field for each address, as they have to be exactly right. */
function Returns({
  app,
  all,
  onChange,
}: {
  app: string;
  all: string[];
  onChange: (all: string[]) => void;
}) {
  const { t } = useTranslation();
  const shown = all.length ? all : [""];
  const put = (at: number, text: string) =>
    onChange(shown.map((one, index) => (index === at ? text : one)));
  return (
    <View style={{ gap: 8 }}>
      {shown.map((address, at) => (
        <Row key={at} style={{ alignItems: at ? "center" : "flex-end" }}>
          <View style={{ flex: 1 }}>
            <Field
              label={at ? undefined : t("logins.return")}
              name={t("logins.returnOf", { number: at + 1 })}
              tip={at ? undefined : t("logins.returnTip")}
              placeholder={usualReturn(app)}
              {...ADDRESS}
              value={address}
              onChangeText={(text) => put(at, text)}
            />
          </View>
          {shown.length > 1 && (
            <Button
              iconOnly
              icon="x"
              label={t("logins.removeReturn", { number: at + 1 })}
              onPress={() => onChange(shown.filter((_, index) => index !== at))}
            />
          )}
        </Row>
      ))}
      <Row>
        <Button
          icon="plus"
          label={t("logins.addReturn")}
          disabled={shown.includes("") || shown.length >= 10}
          onPress={() => onChange([...shown, ""])}
        />
      </Row>
    </View>
  );
}

function History({ app }: { app: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const changes = useLoginChanges(app);
  return (
    <Panel>
      <Text kind="heading">{t("logins.history")}</Text>
      <Fetched query={changes}>
        {(all) =>
          all.length ? (
            <View>
              {all.map(({ what, detail, by, at }, index) => (
                <View
                  key={index}
                  style={{
                    paddingVertical: 8,
                    borderTopWidth: index ? 1 : 0,
                    borderColor: theme.edge,
                  }}
                >
                  <Text>
                    {t(`logins.changes.${what}`)}
                    {what === "methods" &&
                      `: ${detail
                        .split(", ")
                        .map((one) => t(`logins.methods.${one as LoginMethod}`))
                        .join(", ")}`}
                    {ABOUT_SOMEONE.has(what) && `: ${detail}`}
                  </Text>
                  {what === "duration" && <DurationChange detail={detail} />}
                  <Text kind="small" tone="muted">
                    {t("logins.byAndWhen", {
                      who: by || t("logins.someone"),
                      date: dateAndTime(at),
                    })}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text tone="muted">{t("logins.noHistory")}</Text>
          )
        }
      </Fetched>
    </Panel>
  );
}

function DurationChange({ detail }: { detail: string }) {
  const { t } = useTranslation();
  const says = useSaysDuration();
  const change = changeOf(detail);
  if (!change) return null;
  const [before, after] = change.map(says);
  return (
    <Text kind="small" tone="muted">
      {t("duration.change", { before, after })}
    </Text>
  );
}

/** Turned off, nobody opens the app as someone else, and who is there leaves. */
function AllowVisits({ app, isOn }: { app: string; isOn: boolean }) {
  const { t } = useTranslation();
  const allow = useAllowVisits(app);
  return (
    <Panel>
      <Toggle
        label={t("visits.allow")}
        tip={t("visits.allowTip")}
        value={allow.isPending ? allow.variables : isOn}
        onChange={(on) => allow.mutate(on)}
      />
      {allow.error && <Notice>{allow.error.message}</Notice>}
    </Panel>
  );
}

function OnAndOff({ app, logins }: { app: string; logins: Logins }) {
  const { t } = useTranslation();
  const turn = useTurnLogins(app);
  const [asking, setAsking] = useState(false);
  const { is_active: isOn, name } = logins;
  return (
    <Panel>
      <Text kind="heading">{t(isOn ? "logins.stop" : "logins.goBack")}</Text>
      <Text tone="muted">{t(isOn ? "logins.stopText" : "logins.isOff")}</Text>
      {turn.error && <Notice>{turn.error.message}</Notice>}
      <Row>
        <Button
          kind={isOn ? "danger" : "main"}
          label={t(isOn ? "logins.turnOff" : "logins.turnOn")}
          busy={turn.isPending}
          onPress={() => (isOn ? setAsking(true) : turn.mutate(true))}
        />
      </Row>
      <ConfirmSheet
        open={asking}
        title={t("logins.turnOffNamed", { name })}
        message={t("logins.turnOffText", { name })}
        action={t("logins.turnOff")}
        busy={turn.isPending}
        onClose={() => setAsking(false)}
        onConfirm={() =>
          turn.mutate(false, { onSettled: () => setAsking(false) })
        }
      />
    </Panel>
  );
}

/** For an app that is in the other services and not here yet. */
export function StartLogins({ app }: { app: string }) {
  const { t } = useTranslation();
  const add = useAddApp();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [made, setMade] = useState<NewKeys | null>(null);
  return (
    <Panel>
      <Text kind="heading">{t("logins.begin")}</Text>
      <Text tone="muted">{t("logins.beginText")}</Text>
      <NameAndAddress {...{ name, url, setName, setUrl }} />
      {add.error && <Notice>{add.error.message}</Notice>}
      <Row>
        <Button
          kind="main"
          label={t("keys.start")}
          disabled={!name.trim() || !url.trim()}
          busy={add.isPending}
          onPress={() =>
            add.mutate(
              { id: app, services: ["logins"], name, url },
              { onSuccess: setMade }
            )
          }
        />
      </Row>
      <ShowOnce title={app} keys={made} onClose={() => setMade(null)} />
    </Panel>
  );
}

export function NameAndAddress({
  name,
  url,
  setName,
  setUrl,
}: {
  name: string;
  url: string;
  setName: (name: string) => void;
  setUrl: (url: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Field
        label={t("logins.name")}
        tip={t("logins.nameTip")}
        value={name}
        onChangeText={setName}
      />
      <Field
        label={t("logins.url")}
        tip={t("logins.urlTip")}
        placeholder="https://app.artadevs.tech"
        {...ADDRESS}
        value={url}
        onChangeText={setUrl}
      />
    </>
  );
}
