import { type Href, router } from "expo-router";
import { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { Actions } from "@/components/Actions";
import { Line, Tag } from "@/components/Lists";
import { SkeletonList } from "@/components/Marks";
import { Chip, Empty, Fetched, Field, Panel, Screen } from "@/components/ui";
import { useApps, usePeople } from "@/lib/data";

/** The accounts of every app, to find someone without knowing which one it is. */
export default function PeoplePage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [app, setApp] = useState("");
  const apps = useApps().data?.apps.filter((one) => one.logins) ?? [];
  const people = usePeople(app, useDeferredValue(search.trim()));
  return (
    <Screen title={t("people.title")} subtitle={t("people.text")}>
      <View style={{ maxWidth: 760, width: "100%", gap: 14 }}>
        <Field
          name={t("people.search")}
          placeholder={t("people.searchHint")}
          autoCapitalize="none"
          autoCorrect={false}
          value={search}
          onChangeText={setSearch}
        />
        {apps.length > 1 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ gap: 8 }}
          >
            {[{ id: "", name: t("people.all") }]
              .concat(
                apps.map(({ id, logins }) => ({ id, name: logins!.name }))
              )
              .map(({ id, name }) => (
                <Chip
                  key={id}
                  label={name}
                  on={app === id}
                  onPress={() => setApp(id)}
                />
              ))}
          </ScrollView>
        )}
        <Fetched query={people} placeholder={<SkeletonList rows={5} />}>
          {({ pages }) =>
            pages[0].length ? (
              <Panel style={{ gap: 0, paddingVertical: 6 }}>
                {pages.flat().map((one, index) => (
                  <Line
                    key={one.id}
                    first={!index}
                    avatar
                    title={one.name}
                    text={`${one.email} · ${one.app_name}`}
                    mark={one.is_blocked && <Tag text={t("people.blocked")} />}
                    onPress={() =>
                      router.navigate(`/people/${one.app}/${one.id}` as Href)
                    }
                  />
                ))}
                {people.hasNextPage && (
                  <Actions
                    start
                    others={[
                      {
                        label: t("common.showMore"),
                        busy: people.isFetchingNextPage,
                        onPress: () => people.fetchNextPage(),
                      },
                    ]}
                  />
                )}
              </Panel>
            ) : (
              <Empty title={t("people.none")} message={t("people.noneText")} />
            )
          }
        </Fetched>
      </View>
    </Screen>
  );
}
