import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View, useWindowDimensions } from "react-native";
import { AboutLink } from "@/components/About";
import { Board } from "@/components/Board";
import { Copy } from "@/components/Copy";
import { PreferencesBar } from "@/components/Preferences";
import { Swap } from "@/components/motion";
import { Button, Notice, Text } from "@/components/ui";
import { APP_NAME } from "@/lib/about";
import { type Problem, logIn, readProblem, useSession } from "@/lib/me";
import { font, useIsWide, useTheme } from "@/lib/theme";

let taken: Problem | null = null;

/**
 * Read once, and taken out of the address so that it doesn't come back. The page can be
 * made more than once while it opens, and has to say the same every time.
 */
function takeProblem(): Problem | null {
  const problem = readProblem(window.location.hash);
  if (problem) {
    taken = problem;
    history.replaceState(history.state, "", window.location.pathname);
  }
  return taken;
}

export default function Login() {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const { height } = useWindowDimensions();
  const session = useSession();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [problem] = useState(takeProblem);
  const [isLeaving, setIsLeaving] = useState(false);
  if (session.data?.me) return <Redirect href="/" />;
  const ended = session.data && !session.data.me ? session.data.ended : null;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.surface }}
      contentContainerStyle={{
        flexGrow: 1,
        flexDirection: wide ? "row" : "column",
      }}
    >
      <View
        style={{
          flexBasis: wide ? 0 : Math.min(260, height * 0.32),
          flexGrow: wide ? 1.2 : 0,
          overflow: "hidden",
          justifyContent: "center",
          padding: wide ? 48 : 24,
          backgroundColor: theme.side,
        }}
      >
        <Board rows={wide ? 5 : 3} />
      </View>
      <View
        style={{
          flexGrow: 1,
          flexBasis: wide ? 0 : undefined,
          alignItems: "center",
          justifyContent: wide ? "center" : "flex-start",
          padding: wide ? 40 : 24,
          paddingTop: wide ? 40 : 32,
        }}
      >
        <View style={{ width: "100%", maxWidth: 400, gap: 18 }}>
          <View style={{ gap: 6 }}>
            <Text
              accessibilityRole="header"
              style={{ fontFamily: font.bold, fontSize: 28, lineHeight: 34 }}
            >
              {APP_NAME}
            </Text>
            <Swap text={t("login.text")}>
              {(shown) => <Text tone="muted">{shown}</Text>}
            </Swap>
          </View>
          {!problem && ended && (
            <Notice tone="muted">{t(`login.${ended}`)}</Notice>
          )}
          {problem?.code === "LOGIN_FAILED" && (
            <Notice>{t("login.failed")}</Notice>
          )}
          {problem?.code === "NOT_ADMIN" && (
            <>
              <Notice tone="late">{t("login.notAdmin")}</Notice>
              <Copy label={t("login.yourId")} text={problem.id} />
            </>
          )}
          <Button
            kind="main"
            roomy
            icon="log-in"
            label={t("login.continue")}
            busy={isLeaving}
            onPress={() => {
              setIsLeaving(true);
              logIn(from ?? "/");
            }}
          />
          <View style={{ alignItems: "center", gap: 4, marginTop: 8 }}>
            <PreferencesBar />
            <AboutLink />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
