import { randomBytes } from "node:crypto";

export const makeShareToken = () => randomBytes(16).toString("base64url");
