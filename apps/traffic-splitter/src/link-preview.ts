import { escape } from "es-toolkit";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const linkPreviewBotPattern =
  /discordbot|slackbot|twitterbot|facebookexternalhit|facebot|telegrambot|whatsapp|linkedinbot|skypeuripreview|redditbot|embedly|iframely|mastodon|bluesky|cardyb/iu;

const sourceFetchTimeoutMs = 2000;

export interface LinkPreview {
  readonly title: string;
  readonly description: string;
  readonly image: URL;
}

export function isLinkPreviewRequest(request: Request): boolean {
  return (
    (request.method === "GET" || request.method === "HEAD") &&
    linkPreviewBotPattern.test(request.headers.get("user-agent") ?? "")
  );
}

function renderPreviewDocument(preview: LinkPreview, pageUrl: URL): string {
  const title = escape(preview.title);
  const description = escape(preview.description);
  const url = escape(pageUrl.href);
  const image = escape(preview.image.href);

  return `<!doctype html>
<html lang="pl">
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    <meta name="description" content="${description}" />
    <meta property="og:site_name" content="Lootlog" />
    <meta property="og:type" content="website" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
  </head>
  <body>
    <a href="${url}">${title}</a>
  </body>
</html>
`;
}

export async function createLinkPreview<Source, Encoded>(options: {
  readonly sourceUrl: URL;
  readonly source: Schema.Codec<Source, Encoded>;
  readonly describe: (source: Source, pageUrl: URL) => LinkPreview;
  readonly requestUrl: URL;
  readonly upstreamFetch: (request: Request) => Promise<Response>;
}): Promise<Response | null> {
  try {
    const response = await options.upstreamFetch(
      new Request(options.sourceUrl, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(sourceFetchTimeoutMs),
      }),
    );

    if (!response.ok) {
      return null;
    }

    const source = Schema.decodeUnknownOption(options.source)(
      await response.json(),
    );

    if (Option.isNone(source)) {
      return null;
    }

    const pageUrl = new URL(
      options.requestUrl.pathname,
      options.requestUrl.origin,
    );

    return new Response(
      renderPreviewDocument(options.describe(source.value, pageUrl), pageUrl),
      {
        headers: {
          "cache-control": "private, no-store",
          "content-type": "text/html; charset=utf-8",
          vary: "User-Agent",
        },
      },
    );
  } catch {
    return null;
  }
}
