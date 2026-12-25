import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import { useTheme } from "@/lib/theme";
import { useSmooth } from "./motion";

/** Which switches are on, and how much of its credits each app used */
const ROWS = [
  { on: [1, 1, 0], used: 0.62 },
  { on: [1, 0, 1], used: 0.35 },
  { on: [1, 1, 1], used: 0.84 },
  { on: [0, 1, 0], used: 0.18 },
  { on: [1, 0, 0], used: 0.5 },
];

/** What this is for, without words: a board where each app has its switches. */
export function Board({ rows }: { rows: number }) {
  const [isLit, setIsLit] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsLit(true), 350);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View
      aria-hidden
      style={{ width: "100%", maxWidth: 520, alignSelf: "center" }}
    >
      {ROWS.slice(0, rows).map(({ on, used }, index) => (
        <BoardRow key={index} on={on} used={isLit ? used : 0} lit={isLit} />
      ))}
    </View>
  );
}

function BoardRow({
  on,
  used,
  lit,
}: {
  on: number[];
  used: number;
  lit: boolean;
}) {
  const theme = useTheme();
  const width = useSmooth(used, 900);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 22,
        paddingVertical: 17,
        borderBottomWidth: 1,
        borderColor: theme.sideCell,
      }}
    >
      <View
        style={{
          flex: 1,
          height: 8,
          borderRadius: 4,
          backgroundColor: theme.sideCell,
        }}
      >
        <Animated.View
          style={{
            height: 8,
            borderRadius: 4,
            backgroundColor: LIGHT,
            width: width.interpolate({
              inputRange: [0, 1],
              outputRange: ["0%", "100%"],
            }),
          }}
        />
      </View>
      {on.map((one, index) => (
        <Lever key={index} on={lit && !!one} />
      ))}
    </View>
  );
}

const LIGHT = "#5CCBC6";

function Lever({ on }: { on: boolean }) {
  const theme = useTheme();
  const side = useSmooth(on ? 1 : 0, 500);
  return (
    <View
      style={{
        width: 40,
        height: 22,
        borderRadius: 11,
        padding: 3,
        backgroundColor: theme.sideCell,
      }}
    >
      <Animated.View
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 11,
          backgroundColor: LIGHT,
          opacity: side,
        }}
      />
      <Animated.View
        style={{
          width: 16,
          height: 16,
          borderRadius: 8,
          backgroundColor: theme.onSide,
          transform: [
            {
              translateX: side.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 18],
              }),
            },
          ],
        }}
      />
    </View>
  );
}
