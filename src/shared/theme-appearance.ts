import { z } from "zod";

export const defaultAppearance = {
  primaryOutline: false,
  secondaryOutline: false,
  radius: "0.5rem",
  borderWidth: "1px",
  shadow: "soft",
} as const;
export const appearanceSchema = z.object({
  primaryOutline: z.boolean(),
  secondaryOutline: z.boolean(),
  radius: z.enum(["0px", "0.25rem", "0.5rem", "0.75rem", "1rem", "2rem"]),
  borderWidth: z.enum(["0px", "1px", "2px", "3px"]),
  shadow: z.enum(["none", "soft", "raised"]),
});
export type ThemeAppearance = z.infer<typeof appearanceSchema>;
