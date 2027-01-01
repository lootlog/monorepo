import { parseVanityUrl as parseGuildVanityUrl } from "@lootlog/domain/guild-vanity-url";
import { ErrorKey } from "./error-key.js";

export const parseVanityUrl = (
  input: string,
):
  | { readonly slug: string; readonly error?: undefined }
  | { readonly slug?: undefined; readonly error: ErrorKey } => {
  const result = parseGuildVanityUrl(input);

  if (result.success === false) {
    return {
      error:
        result.reason === "invalid"
          ? ErrorKey.GUILDS_VANITY_URL_INVALID
          : ErrorKey.GUILDS_VANITY_URL_RESTRICTED,
    };
  }

  return { slug: result.slug };
};
