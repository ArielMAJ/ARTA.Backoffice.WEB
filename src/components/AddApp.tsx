import { type Href, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { sayError } from "@/lib/api";
import { useAddApp, useApps } from "@/lib/data";
import { type NewKeys, SERVICES, type ServiceName } from "@/lib/types";
import { NewKeysText } from "./Keys";
import { NameAndAddress } from "./Logins";
import { Reveal } from "./motion";
import { Button, Field, Notice, Row, Sheet, Text, Toggle } from "./ui";

/** Letters, numbers and hyphens, as it goes in settings and addresses */
export const cleanId = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 40);

export function AddApp({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  // Each opening begins again, so a key doesn't stay on the page
  const [times, setTimes] = useState(0);
  return (
    <Form
      key={times}
      open={open}
      onClose={() => {
        setTimes(times + 1);
        onClose();
      }}
    />
  );
}

function Form({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const { services = [] } = useApps().data ?? {};
  const all = SERVICES.filter((one) => services.includes(one));
  const [left, setLeft] = useState<ServiceName[]>([]);
  const chosen = all.filter((one) => !left.includes(one));
  const hasLogins = chosen.includes("logins");
  const add = useAddApp();
  const clean = id.replace(/-+$/, "");
  const made = add.data;
  return (
    <Sheet
      open={open}
      title={made ? clean : t("apps.add")}
      onClose={onClose}
      footer={
        <Row style={{ justifyContent: "flex-end" }}>
          {made ? (
            <Button
              kind="main"
              label={t("keys.saved")}
              onPress={() => {
                onClose();
                router.navigate(`/apps/${clean}/keys` as Href);
              }}
            />
          ) : (
            <Button
              kind="main"
              label={t("apps.create")}
              disabled={
                !clean ||
                !chosen.length ||
                (hasLogins && (!name.trim() || !url.trim()))
              }
              busy={add.isPending}
              onPress={() =>
                add.mutate({
                  id: clean,
                  services: chosen,
                  ...(hasLogins && { name, url }),
                })
              }
            />
          )}
        </Row>
      }
    >
      {made ? (
        <Made keys={made} />
      ) : (
        <>
          <Field
            label={t("apps.id")}
            hint={t("apps.idHint")}
            autoCapitalize="none"
            autoCorrect={false}
            value={id}
            onChangeText={(text) => setId(cleanId(text))}
          />
          {all.map((service) => (
            <Toggle
              key={service}
              label={t(`services.${service}`)}
              hint={t(`services.${service}Text`)}
              value={chosen.includes(service)}
              onChange={(on) =>
                setLeft(
                  on
                    ? left.filter((one) => one !== service)
                    : [...left, service]
                )
              }
            />
          ))}
          <Reveal open={hasLogins} gap={12}>
            <View style={{ gap: 12 }}>
              <NameAndAddress {...{ name, url, setName, setUrl }} />
            </View>
          </Reveal>
          {!all.includes("logins") && (
            <Text kind="small" tone="muted">
              {t("apps.loginText")}
            </Text>
          )}
          {add.error && <Notice>{add.error.message}</Notice>}
        </>
      )}
    </Sheet>
  );
}

function Made({ keys }: { keys: NewKeys }) {
  const { t } = useTranslation();
  return (
    <>
      <NewKeysText keys={keys} />
      {keys.missing && (
        <Notice>
          {t("apps.missing", {
            service: t(`services.${keys.missing}`),
            problem: sayError(keys.problem ?? ""),
          })}
        </Notice>
      )}
    </>
  );
}
