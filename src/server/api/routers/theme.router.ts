import { publicProcedure, router } from "@/server/api/trpc";
import { themes } from "@/server/db/schema";
import { getVscodeThemesFromDb } from "@/server/get-vscode-themes";

import { TRPCError } from "@trpc/server";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";

const themeSelect = {
  id: themes.id,
  userId: themes.userId,
  name: themes.name,
  config: themes.config,
  createdAt: themes.createdAt,
  isPublic: themes.isPublic,
  starsCount: themes.starsCount,
};

export const themeRouter = router({
  byId: publicProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const [theme] = await ctx.db
        .select(themeSelect)
        .from(themes)
        .where(and(eq(themes.id, input.id), eq(themes.isPublic, true)))
        .limit(1);
      return theme ? { ...theme, starred: false } : null;
    }),

  allPublic: publicProcedure
    .input(
      z.object({
        sortBy: z.enum(["stars", "createdAt"]).optional(),
        cursor: z.number().nullish(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const limit = 50;
      const offset = input.cursor ?? 0;

      const publicThemesQuery = ctx.db
        .select(themeSelect)
        .from(themes)
        .where(
          and(eq(themes.isPublic, true), ne(themes.userId, "system-vscode")),
        )
        .limit(limit)
        .offset(offset)
        .orderBy(
          input.sortBy === "stars"
            ? desc(sql`stars_count`)
            : desc(themes.createdAt),
        )
        .groupBy(themes.id);

      const publicThemes = await publicThemesQuery;
      return {
        themes: publicThemes.map((theme) => ({ ...theme, starred: false })),
        nextCursor: publicThemes.length === limit ? offset + limit : null,
      };
    }),

  publicCount: publicProcedure.query(async ({ ctx }) => {
    const result = await ctx.db
      .select({
        count: sql`COUNT(${themes.id})`.mapWith(Number),
      })
      .from(themes)
      .where(eq(themes.isPublic, true));

    const res = result.at(0);

    if (!res) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

    return res.count;
  }),

  allPublicVscodeThemes: publicProcedure
    .input(
      z.object({
        query: z.string().optional(),
        cursor: z.number().nullish(),
      }),
    )
    .query(async ({ input, ctx }) => {
      const limit = 50;
      const offset = input.cursor ?? 0;
      const allPublicVscodeThemes = await getVscodeThemesFromDb({
        limit,
        offset,
        query: input.query,
      });

      return {
        themes: allPublicVscodeThemes.map((theme) => ({
          ...theme,
          starred: false,
        })),
        nextCursor:
          allPublicVscodeThemes.length === limit ? offset + limit : null,
      };
    }),
});
