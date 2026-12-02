import { createFileRoute } from "@tanstack/react-router";
import {
  margonemProfileUrl,
  parseProfileCharacters,
} from "@/lib/margonem-profile";

const CACHE_SECONDS = 15 * 60;

const ACCOUNT_ID = /^[1-9]\d{0,9}$/;

export const Route = createFileRoute("/api/margonem-characters/$accountId")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!ACCOUNT_ID.test(params.accountId)) {
          return new Response(null, { status: 404 });
        }

        const key = new Request(
          `https://margonem-characters.internal/${params.accountId}`,
        );

        const cache = await caches.open("margonem-characters");
        const cached = await cache.match(key);

        if (cached) return cached;

        const profile = await fetch(
          margonemProfileUrl(Number(params.accountId)),
        );

        if (!profile.ok) {
          return new Response(null, {
            status: profile.status === 404 ? 404 : 502,
            headers: { "Cache-Control": "no-store" },
          });
        }

        const answer = Response.json(
          parseProfileCharacters(await profile.text()),
          { headers: { "Cache-Control": `public, max-age=${CACHE_SECONDS}` } },
        );

        await cache.put(key, answer.clone());

        return answer;
      },
    },
  },
});
