import { type Href, router, usePathname } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, View } from "react-native";
import { APP_NAME } from "@/lib/about";
import { useApps } from "@/lib/data";
import { useLogOut, useSession } from "@/lib/me";
import { RADIUS, font, useIsWide, useTheme } from "@/lib/theme";
import { AboutLink } from "./About";
import { Preferences, PreferencesBar } from "./Preferences";
import { Avatar, Icon, type IconName, Notice, Sheet, Text } from "./ui";

/** On the side of a computer, and on top of a phone. */
export const Navigation = () => (useIsWide() ? <SideMenu /> : <TopBar />);

/** While the server doesn't take care of the logins, they are in the site of ARTA */
function useLoginsApart(): boolean {
  const services = useApps().data?.services;
  return !!services && !services.includes("logins");
}

const openLogins = (address: string) => Linking.openURL(`${address}/admin`);

function Name() {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.navigate("/")}
      style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 6 }}
    >
      <Text
        style={{ color: theme.onSide, fontFamily: font.bold, fontSize: 18 }}
      >
        {APP_NAME}
      </Text>
    </Pressable>
  );
}

function Item({
  icon,
  label,
  current,
  leaves,
  onPress,
}: {
  icon: IconName;
  label: string;
  current?: boolean;
  /** Opens another site */
  leaves?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = current ? theme.onSide : theme.onSideQuiet;
  return (
    <Pressable
      accessibilityRole="link"
      aria-current={current ? "page" : undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 40,
        paddingHorizontal: 12,
        borderRadius: RADIUS.control,
        backgroundColor: current || pressed ? theme.sideCell : "transparent",
      })}
    >
      <Icon name={icon} size={18} color={color} />
      <Text kind="strong" style={{ flex: 1, color }}>
        {label}
      </Text>
      {leaves && <Icon name="external-link" size={14} color={color} />}
    </Pressable>
  );
}

/** The same, in the menu of a phone */
function SheetLink({
  icon,
  label,
  leaves,
  onPress,
}: {
  icon: IconName;
  label: string;
  leaves?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 44,
      }}
    >
      <Icon name={icon} size={18} />
      <Text kind="strong" style={{ flex: 1 }}>
        {label}
      </Text>
      {leaves && <Icon name="external-link" size={14} color={theme.muted} />}
    </Pressable>
  );
}

function SideMenu() {
  const { t } = useTranslation();
  const theme = useTheme();
  const path = usePathname();
  const isApart = useLoginsApart();
  const me = useSession().data?.me;
  return (
    <View
      style={{ width: 236, padding: 14, gap: 14, backgroundColor: theme.side }}
    >
      <Name />
      <View style={{ flex: 1, gap: 2 }}>
        <Item
          icon="grid"
          label={t("nav.apps")}
          current={path === "/" || path.startsWith("/apps")}
          onPress={() => router.navigate("/")}
        />
        <Item
          icon="users"
          label={t("people.title")}
          current={path.startsWith("/people")}
          onPress={() => router.navigate("/people" as Href)}
        />
        <Item
          icon="bell"
          label={t("alerts.title")}
          current={path === "/alerts"}
          onPress={() => router.navigate("/alerts")}
        />
        {me && isApart && (
          <Item
            icon="log-in"
            label={t("nav.logins")}
            leaves
            onPress={() => openLogins(me.sso_url)}
          />
        )}
      </View>
      {me && <Account night />}
      <View style={{ gap: 2 }}>
        <PreferencesBar night />
        <AboutLink color={theme.onSideQuiet} />
      </View>
    </View>
  );
}

function Account({ night }: { night?: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const me = useSession().data?.me;
  const logOut = useLogOut();
  const [error, setError] = useState<Error | null>(null);
  if (!me) return null;
  return (
    <View style={{ gap: 8 }}>
      {error && <Notice>{error.message}</Notice>}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Avatar name={me.name || "?"} />
        <Text
          kind="strong"
          numberOfLines={1}
          style={{ flex: 1, color: night ? theme.onSide : theme.ink }}
        >
          {me.name}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("nav.logOut")}
          hitSlop={4}
          onPress={() => logOut().catch(setError)}
          style={({ pressed }) => ({
            width: 38,
            height: 38,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: RADIUS.control,
            borderWidth: 1,
            borderColor: night ? theme.sideCell : theme.line,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Icon
            name="log-out"
            size={16}
            color={night ? theme.onSideQuiet : theme.ink}
          />
        </Pressable>
      </View>
    </View>
  );
}

function TopBar() {
  const { t } = useTranslation();
  const theme = useTheme();
  const me = useSession().data?.me;
  const [open, setOpen] = useState(false);
  const isApart = useLoginsApart();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 8,
        paddingVertical: 4,
        backgroundColor: theme.side,
      }}
    >
      <Name />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("nav.menu")}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          width: 46,
          height: 46,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Icon name="menu" size={22} color={theme.onSide} />
      </Pressable>
      <Sheet open={open} title={t("nav.menu")} onClose={() => setOpen(false)}>
        <Account />
        <SheetLink
          icon="grid"
          label={t("nav.apps")}
          onPress={() => {
            setOpen(false);
            router.navigate("/");
          }}
        />
        <SheetLink
          icon="users"
          label={t("people.title")}
          onPress={() => {
            setOpen(false);
            router.navigate("/people" as Href);
          }}
        />
        <SheetLink
          icon="bell"
          label={t("alerts.title")}
          onPress={() => {
            setOpen(false);
            router.navigate("/alerts");
          }}
        />
        {me && isApart && (
          <SheetLink
            icon="log-in"
            label={t("nav.logins")}
            leaves
            onPress={() => openLogins(me.sso_url)}
          />
        )}
        <Preferences />
        <AboutLink />
      </Sheet>
    </View>
  );
}
