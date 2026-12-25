/** `tests/colors.test.ts` checks the contrast. */
const ACCENT = { light: "#0B6E6E", dark: "#5CCBC6", side: "#0B2B2E" };

const NEUTRAL = {
  light: {
    ground: "#EFF2F5",
    surface: "#FFFFFF",
    sunken: "#F4F6F8",
    ink: "#1A2430",
    muted: "#566373",
    line: "#CBD3DB",
    /** Around panels and between rows, quieter than `line` */
    edge: "#DFE5EA",
    waiting: "#8793A0",
    income: "#1E7340",
    late: "#B4480C",
    danger: "#B3261E",
    onAccent: "#FFFFFF",
  },
  dark: {
    ground: "#10151B",
    surface: "#1A222B",
    sunken: "#141B22",
    ink: "#E9EEF3",
    muted: "#A3AFBC",
    line: "#36424F",
    edge: "#28323D",
    waiting: "#7E8B98",
    income: "#6CCF94",
    late: "#F0915A",
    danger: "#FF8A80",
    onAccent: "#10151B",
  },
};

/** One color over another, with some transparency, as a color without it. */
function mix(over: string, under: string, share: number): string {
  const part = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5]
    .map((at) =>
      Math.round(part(over, at) * share + part(under, at) * (1 - share))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

function build(mode: "light" | "dark") {
  const neutral = NEUTRAL[mode];
  const accent = ACCENT[mode];
  return {
    ...neutral,
    accent,
    accentSoft: mix(accent, neutral.surface, mode === "light" ? 0.12 : 0.18),
    /** The menu on the side, in both modes */
    side: ACCENT.side,
    onSide: "#F1F5F9",
    onSideQuiet: mix("#FFFFFF", ACCENT.side, 0.68),
    sideCell: mix("#FFFFFF", ACCENT.side, 0.13),
    /** Tips and dark buttons */
    action: neutral.ink,
    onAction: neutral.surface,
  };
}

export type Theme = ReturnType<typeof build>;

export const THEMES = { light: build("light"), dark: build("dark") };
