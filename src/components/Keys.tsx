import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAddApp, useAddKey, useApps, useRevokeKey } from "@/lib/data";
import { dateAndTime } from "@/lib/dates";
import { useTheme } from "@/lib/theme";
import {
  type App,
  type Key,
  type NewKeys,
  SERVICES,
  type ServiceName,
} from "@/lib/types";
import { Copy } from "./Copy";
import {
  Button,
  ConfirmSheet,
  Label,
  Notice,
  Panel,
  Row,
  Sheet,
  Text,
} from "./ui";

/** What the settings of the app are usually called */
const SETTING = {
  logins: "ARTA_SSO_API_KEY",
  credits: "ARTA_CREDITS_API_KEY",
  billing: "ARTA_BILLING_API_KEY",
  flags: "ARTA_FLAGS_API_KEY",
};

/** Seen only now, as the services don't keep them. */
export function NewKeysText({ keys }: { keys: NewKeys }) {
  const { t } = useTranslation();
  return (
    <>
      <Notice tone="late">{t("keys.once")}</Notice>
      {SERVICES.map((service) => {
        const key = keys[service];
        return (
          key && (
            <View key={service} style={{ gap: 4 }}>
              <Copy label={t(`services.${service}`)} text={key} />
              <Text kind="small" tone="muted">
                {t("keys.setting", { name: SETTING[service] })}
              </Text>
            </View>
          )
        );
      })}
    </>
  );
}

/** The logins are never there */
const isInSettings = (app: App, service: ServiceName): boolean =>
  service !== "logins" && !!app[service]?.in_settings;

export function KeysPart({ app }: { app: App }) {
  const { services = [], unavailable = [] } = useApps().data ?? {};
  // Here, as the panel that asked for it can be replaced by another one
  const [made, setMade] = useState<NewKeys | null>(null);
  return (
    <>
      {SERVICES.filter(
        (one) => services.includes(one) && !unavailable.includes(one)
      ).map((service) =>
        app[service] ? (
          <ServiceKeys
            key={service}
            app={app.id}
            service={service}
            keys={app[service].keys}
            isInSettings={isInSettings(app, service)}
            onMade={setMade}
          />
        ) : (
          <NotThere
            key={service}
            app={app.id}
            service={service}
            onMade={setMade}
          />
        )
      )}
      <ShowOnce title={app.id} keys={made} onClose={() => setMade(null)} />
    </>
  );
}

function ServiceKeys({
  app,
  service,
  keys,
  isInSettings,
  onMade,
}: {
  app: string;
  service: ServiceName;
  keys: Key[];
  isInSettings: boolean;
  onMade: (keys: NewKeys) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const add = useAddKey(app, service);
  const revoke = useRevokeKey(app, service);
  const [leaving, setLeaving] = useState<Key | null>(null);
  const isLast = keys.length === 1 && !isInSettings;
  return (
    <Panel>
      <Label kind="heading" tip={t(`services.${service}Text`)}>
        {t(`services.${service}`)}
      </Label>
      {isInSettings && <Text tone="muted">{t("keys.inSettings")}</Text>}
      {!keys.length && !isInSettings && (
        <Text tone="muted">{t("keys.none")}</Text>
      )}
      <View>
        {keys.map((key) => (
          <Row
            key={key.id}
            style={{
              borderTopWidth: 1,
              borderColor: theme.edge,
              paddingVertical: 8,
            }}
          >
            <Text style={{ flex: 1 }}>
              {t("keys.made", { date: dateAndTime(key.created_at) })}
            </Text>
            <Button
              kind="danger"
              label={t("keys.revoke")}
              onPress={() => setLeaving(key)}
            />
          </Row>
        ))}
      </View>
      {add.error && <Notice>{add.error.message}</Notice>}
      {revoke.error && <Notice>{revoke.error.message}</Notice>}
      <Row>
        <Button
          icon="plus"
          label={t("keys.add")}
          busy={add.isPending}
          onPress={() =>
            add.mutate(undefined, {
              onSuccess: ({ key }) => onMade({ [service]: key }),
            })
          }
        />
      </Row>
      <ConfirmSheet
        open={leaving !== null}
        title={t("keys.revokeTitle")}
        message={t(isLast ? "keys.revokeLast" : "keys.revokeText")}
        action={t("keys.revoke")}
        busy={revoke.isPending}
        onClose={() => setLeaving(null)}
        onConfirm={() =>
          leaving &&
          revoke.mutate(leaving.id, { onSettled: () => setLeaving(null) })
        }
      />
    </Panel>
  );
}

function NotThere({
  app,
  service,
  onMade,
}: {
  app: string;
  service: ServiceName;
  onMade: (keys: NewKeys) => void;
}) {
  const { t } = useTranslation();
  const add = useAddApp();
  return (
    <Panel>
      <Label kind="heading" tip={t(`services.${service}Text`)}>
        {t(`services.${service}`)}
      </Label>
      <Text tone="muted">{t("keys.notThere")}</Text>
      {add.error && <Notice>{add.error.message}</Notice>}
      <Row>
        <Button
          icon="plus"
          label={t("keys.start")}
          busy={add.isPending}
          onPress={() =>
            // It needs more than a key
            service === "logins"
              ? router.setParams({ part: "logins" })
              : add.mutateAsync({ id: app, services: [service] }).then(
                  onMade,
                  // It is shown above
                  () => undefined
                )
          }
        />
      </Row>
    </Panel>
  );
}

export function ShowOnce({
  title,
  keys,
  onClose,
}: {
  title: string;
  keys: NewKeys | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet
      open={keys !== null}
      title={title}
      onClose={onClose}
      footer={
        <Row style={{ justifyContent: "flex-end" }}>
          <Button kind="main" label={t("keys.saved")} onPress={onClose} />
        </Row>
      }
    >
      {keys && <NewKeysText keys={keys} />}
    </Sheet>
  );
}
