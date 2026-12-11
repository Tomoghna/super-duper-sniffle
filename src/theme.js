import { createContext, useContext } from "react";

export const palettes = {
  light: {
    background: "#f7f4f1",
    surface: "#ffffff",
    surfaceAlt: "#fcfaf8",
    ink: "#201714",
    muted: "#7d716b",
    subtle: "#968982",
    line: "#e9e1dc",
    accent: "#f47b20",
    accentStrong: "#df4e38",
    accentSoft: "#fff0e5",
    darkSurface: "#1a1512",
    darkText: "#ffffff",
    success: "#568047",
    successSoft: "#edf4e9",
    warning: "#ad701e",
    warningSoft: "#fff2dd",
    danger: "#b9463d",
    dangerSoft: "#f9e9e7",
    info: "#4f7681",
    infoSoft: "#eaf2f4",
    notice: "#f5f2e9",
    noticeBorder: "#e9e1cf",
    noticeText: "#746b54",
    noticeTitle: "#554b34",
    placeholder: "#a49a94",
    overlay: "rgba(16, 11, 9, 0.55)",
  },
  dark: {
    background: "#11100f",
    surface: "#1c1a19",
    surfaceAlt: "#242120",
    ink: "#f5f0ec",
    muted: "#afa39c",
    subtle: "#9b8f88",
    line: "#39322e",
    accent: "#ff8b32",
    accentStrong: "#ff6552",
    accentSoft: "#44271d",
    darkSurface: "#090909",
    darkText: "#ffffff",
    success: "#9bc982",
    successSoft: "#243521",
    warning: "#f1bd6b",
    warningSoft: "#3d301d",
    danger: "#ff9389",
    dangerSoft: "#432421",
    info: "#8cc4d0",
    infoSoft: "#203238",
    notice: "#29251e",
    noticeBorder: "#49402e",
    noticeText: "#d0c3a6",
    noticeTitle: "#f0d8a5",
    placeholder: "#817670",
    overlay: "rgba(0, 0, 0, 0.72)",
  },
};

export const ThemeContext = createContext({
  colors: palettes.light,
  isDark: false,
});

export function useAppTheme() {
  return useContext(ThemeContext);
}
