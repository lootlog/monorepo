const SHARE_TOKEN_BYTES = 16;

export const makeShareToken = () =>
  Buffer.from(
    crypto.getRandomValues(new Uint8Array(SHARE_TOKEN_BYTES)),
  ).toString("base64url");
