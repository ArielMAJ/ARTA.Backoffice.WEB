import { type Href, Redirect, useLocalSearchParams } from "expo-router";

export default function FirstPart() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={`/apps/${id}/features` as Href} />;
}
