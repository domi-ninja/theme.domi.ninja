import { getBuildVersion } from "@/server/build-version";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    { version: await getBuildVersion() },
    {
      headers: { "Cache-Control": "no-store" },
    },
  );
}
