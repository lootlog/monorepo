import { Schema } from "effect";

export const HeroMemberView = Schema.Struct({
  memberId: Schema.Finite,
  userId: Schema.NullOr(Schema.String),
  displayName: Schema.String,
  avatarUrl: Schema.NullOr(Schema.String),
});
