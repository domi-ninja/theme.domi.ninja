import { hslToVariableValue } from "@/client/lib/hsl-to-variable-value";
import { backfillCharts, destructiveText } from "@/shared/create-theme-config";
import {
  chartKeys,
  feedbackVariables,
  type Theme,
} from "@/shared/theme-config";

import { fromPairs, keys } from "remeda";

const variables: Record<
  Exclude<keyof Theme, keyof typeof feedbackVariables>,
  string
> = {
  background: "background",
  foreground: "foreground",
  muted: "muted",
  mutedForeground: "muted-foreground",
  popover: "popover",
  popoverForeground: "popover-foreground",
  card: "card",
  cardForeground: "card-foreground",
  border: "border",
  input: "input",
  primary: "primary",
  primaryForeground: "primary-foreground",
  secondary: "secondary",
  secondaryForeground: "secondary-foreground",
  accent: "accent",
  accentForeground: "accent-foreground",
  destructive: "destructive",
  destructiveForeground: "destructive-foreground",
  ring: "ring",
  "chart-1": "chart-1",
  "chart-2": "chart-2",
  "chart-3": "chart-3",
  "chart-4": "chart-4",
  "chart-5": "chart-5",
};

export const themeToStyles = (theme: Theme) => {
  const order = keys.strict(variables);

  const themeWithCharts = backfillCharts(theme, [...chartKeys]);

  const ordered = order.map((key) => {
    return [
      `--${variables[key]}`,
      hslToVariableValue(themeWithCharts[key]),
    ] as const;
  });

  ordered.push([
    "--destructive-text",
    hslToVariableValue(destructiveText(theme)),
  ]);
  return fromPairs.strict(ordered);
};

export function feedbackAttributes(theme: Theme) {
  return Object.fromEntries(
    keys
      .strict(feedbackVariables)
      .map((key) => [
        "data-" + feedbackVariables[key],
        hslToVariableValue(theme[key]),
      ]),
  );
}
