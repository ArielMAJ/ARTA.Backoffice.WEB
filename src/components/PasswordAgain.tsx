import { usePathname } from "expo-router";
import { useTranslation } from "react-i18next";
import { logIn } from "@/lib/me";
import { passwordAgain } from "@/lib/password-again";
import { Button, Row, Sheet, Text } from "./ui";

/** Goes to the ARTA account for the password, and comes back to this same page. */
export function PasswordAgain() {
  const { t } = useTranslation();
  const path = usePathname();
  const close = () => passwordAgain.set(false);
  return (
    <Sheet
      open={passwordAgain.use()}
      title={t("again.title")}
      onClose={close}
      footer={
        <Row style={{ justifyContent: "flex-end" }}>
          <Button label={t("common.keepIt")} onPress={close} />
          <Button
            kind="main"
            icon="log-in"
            label={t("again.go")}
            onPress={() => logIn(path, true)}
          />
        </Row>
      }
    >
      <Text>{t("again.text")}</Text>
      <Text tone="muted">{t("again.kept")}</Text>
    </Sheet>
  );
}
