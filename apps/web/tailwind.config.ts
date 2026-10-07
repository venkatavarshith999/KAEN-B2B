import type { Config } from "tailwindcss";
export default { content: ["./app/**/*.tsx", "./components/**/*.tsx"], theme: { extend: { colors: { ink: "#0a0b0c", panel: "#121416", line: "#23272b", kaen: "#76b900", mute: "#8a9199" }, fontFamily: { mono: ["ui-monospace", "SFMono-Regular", "monospace"] } } } } satisfies Config;
