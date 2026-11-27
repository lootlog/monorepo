import { wrappedHeadlineFigures } from "@lootlog/schema/wrapped-headline";
import * as Schema from "effect/Schema";
import { createLinkPreview } from "./link-preview";

const sharedWrappedPathPattern = /^\/wrapped\/([A-Za-z0-9_-]{16,64})\/?$/u;

const PreviewWrapped = Schema.Struct({
  year: Schema.Finite,
  character: Schema.NullOr(Schema.Struct({ name: Schema.String })),
  loots: Schema.Struct({ total: Schema.Finite, legends: Schema.Finite }),
  kills: Schema.Struct({ total: Schema.Finite }),
  pvp: Schema.NullOr(
    Schema.Struct({ wins: Schema.Finite, losses: Schema.Finite }),
  ),
  online: Schema.NullOr(Schema.Struct({ minutes: Schema.Finite })),
});

export function getPreviewWrappedToken(requestUrl: URL): string | null {
  return sharedWrappedPathPattern.exec(requestUrl.pathname)?.[1] ?? null;
}

export function createWrappedLinkPreview(
  token: string,
  requestUrl: URL,
  apiOrigin: string,
  upstreamFetch: (request: Request) => Promise<Response>,
): Promise<Response | null> {
  const sourceUrl = new URL(`/public/wrapped/${token}`, apiOrigin);

  return createLinkPreview({
    sourceUrl,
    source: PreviewWrapped,
    describe: (wrapped) => ({
      title: wrapped.character
        ? `Lootlog Wrapped ${wrapped.year} – ${wrapped.character.name}`
        : `Lootlog Wrapped ${wrapped.year}`,
      description: wrappedHeadlineFigures(wrapped)
        .map((figure) => `${figure.label}: ${figure.value}`)
        .join(" · "),
      image: new URL(`${sourceUrl.pathname}/card.png`, apiOrigin),
    }),
    requestUrl,
    upstreamFetch,
  });
}
