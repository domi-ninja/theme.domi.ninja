import { themeRouter } from "@/server/api/routers/theme.router";
import { createCallerFactory, router } from "@/server/api/trpc";

export const appRouter = router({
  theme: themeRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
