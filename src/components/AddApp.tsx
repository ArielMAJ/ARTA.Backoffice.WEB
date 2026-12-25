import { type Href, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { sayError } from "@/lib/api";
import { useAddApp } from "@/lib/data";
import { type NewKeys, SERVICES } from "@/lib/types";
import { NewKeysText } from "./Keys";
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
  const [chosen, setChosen] = useState(SERVICES);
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
              disabled={!clean || !chosen.length}
              busy={add.isPending}
              onPress={() => add.mutate({ id: clean, services: chosen })}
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
          {SERVICES.map((service) => (
            <Toggle
              key={service}
              label={t(`services.${service}`)}
              hint={t(`services.${service}Text`)}
              value={chosen.includes(service)}
              onChange={(on) =>
                setChosen(
                  SERVICES.filter((one) =>
                    one === service ? on : chosen.includes(one)
                  )
                )
              }
            />
          ))}
          <Text kind="small" tone="muted">
            {t("apps.loginText")}
          </Text>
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
