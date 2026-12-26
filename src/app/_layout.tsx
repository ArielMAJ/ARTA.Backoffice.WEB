import { Barlow_400Regular } from "@expo-google-fonts/barlow/400Regular";
import { Barlow_500Medium } from "@expo-google-fonts/barlow/500Medium";
import { Barlow_600SemiBold } from "@expo-google-fonts/barlow/600SemiBold";
import { BarlowSemiCondensed_600SemiBold } from "@expo-google-fonts/barlow-semi-condensed/600SemiBold";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { languagePreference } from "@/i18n/language";
import { ApiError } from "@/lib/api";
import { noticeEnd } from "@/lib/me";
import { passwordAgain } from "@/lib/password-again";
import { paintBrowser, themePreference, useMode, useTheme } from "@/lib/theme";

/** Trying again only helps when the problem can go away by itself. */
const shouldRetry = (attempts: number, error: Error) =>
  attempts < 2 &&
  !(error instanceof ApiError && error.status >= 400 && error.status < 500);

function createClient(): QueryClient {
  const onError = (error: Error) => {
    noticeEnd(client, error);
    passwordAgain.notice(error);
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: { queries: { retry: shouldRetry } },
  });
  return client;
}

export default function RootLayout() {
  const [fontsLoaded, fontsError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    BarlowSemiCondensed_600SemiBold,
  });
  const [queryClient] = useState(createClient);
  // Without them, everything would appear in English and then change
  const language = languagePreference.use();
  const theme = themePreference.use();
  const mode = useMode();
  const { ground } = useTheme();
  useEffect(() => paintBrowser(mode), [mode]);
  if ((!fontsLoaded && !fontsError) || !language || !theme) return null;
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider
          // What is seen of a page while it loads
          value={{
            ...DefaultTheme,
            dark: mode === "dark",
            colors: { ...DefaultTheme.colors, background: ground },
          }}
        >
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: ground },
            }}
          />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
