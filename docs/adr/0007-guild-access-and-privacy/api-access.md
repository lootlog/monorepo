# API access resolution and source visibility

Part of [0007-guild-access-and-privacy](../0007-guild-access-and-privacy.md).

## Member access resolution in the API

- **`isActiveMember`** (`apps/api/src/members/member-access-query.ts`): Role access goes only to an active Member linked to a User; the Guild context and cross-Guild queries share this rule.
- **`selectAccessibleGuilds`** (`apps/api/src/members/member-access-query.ts`): Cross-Guild reads for `/me`, the Game client, and write fan-out trust `Guild.ownerId` and stored Members and roles and never wait for Discord, so they are eventually consistent. Guild endpoints instead refresh the caller's Member past the soft TTL and require that row even for the owner.
- **`selectGuildIdsGrantingPermissions`** (`apps/api/src/members/member-access-query.ts`): The owner and active-member rules apply only over Guilds already resolved for the requester, so an API key's scope stays applied.
- **`UserGuildPermissions`** (`apps/api/src/members/user-guild-permissions.ts`): The owner keeps access without a Member row, matching the access query, and gets a synthetic `owner` role holding every capability over the default level range because clients derive access from roles.
- **`callerFailure`** (`apps/api/src/members/member-commands.data-layer.ts`): Only the caller's own Discord authorization failure becomes `ReauthenticationRequired`, so another User's Discord token problem never asks the caller to sign in again.
- **`guildAccess`** (`apps/api/src/runtime/auth/guild-authorization-layers.ts`): Guild access resolves identically for every handler port, but not-found and forbidden map into each port's own tagged errors because `Effect.catchTags` and HTTP status mapping dispatch on them; `ReauthenticationRequired` passes through since the bearer middleware declares it everywhere.
- **`getMemberIdentity`** (`apps/api/src/rpc/internal-guilds-rpc.ts`): The Discord bot acts for a User only when that User is an active Member with a known Lootlog User in an operational Guild; every other case fails with the same `RpcNotFoundError`, so the bot cannot tell a missing guild from a missing Member.
- **`LootlogAdminDirectory`** (`apps/api/src/runtime/features/platform-role-directories.ts`): The API refreshes the list of `admin` role holders from auth every minute. Without a service credential it grants no administrator auras.
- **`getUserPermissions`** (`apps/activity/src/activities/activity-permissions.ts`): The activity service fetches a User's grants from the API on every request and keeps no copy, because the API owns the grants cache and invalidates it when a Member leaves or roles change.

## Guild context and identity caches

- **`REFRESH_AHEAD_FRACTION`** (`apps/api/src/runtime/auth/guild-context.ts`): The context cache serves a Member until the soft TTL, queues a background refresh past two thirds of it, keeps serving the stored Member during the stale-access grace, and makes a request wait for Discord only for an unconfirmed Member or one past the grace.
- **`STALE_REFRESH_RETRY_SECONDS`** (`apps/api/src/runtime/auth/guild-context.ts`): Past the soft TTL a failed background refresh is queued again after 60 seconds.
- **`refreshAheadKey`** (`apps/api/src/runtime/auth/guild-context.ts`): The refresh-ahead marker lives until the context stops being fresh plus one retry interval, so each User and Guild has at most one queued refresh; a failed enqueue deletes its marker so the retry is not blocked until the soft TTL.
- **`CachedMemberEntry`** (`apps/api/src/runtime/auth/guild-context.ts`): Only the Member and roles are cached, because they cost a Discord sync; the guild row and derived capabilities are read on every lookup so configuration changes apply without eviction. A Member whose last Discord status is UNAUTHORIZED is never served from storage, because only a Discord sync can tell the caller to sign in again.
- **`Guild_vanityUrl_not_id_like_check`** (`apps/api/src/database/drizzle/guild.schema.ts`): A vanity URL may not be empty or all digits, so it can never be mistaken for a Discord snowflake Guild id in routes.
- **`GUILD_CACHE_KEY_PREFIX`** (`apps/api/src/guilds/guild-configuration-cache.ts`): The lookup cache uses the `guild-lookup:v2` prefix because v1 shared one namespace for ids and vanity URLs, so a vanity URL equal to another Guild's id overwrote its entry; the new prefix leaves every v1 entry unread.
- **`getGuildCacheKey`** (`apps/api/src/guilds/guild-configuration-cache.ts`): Ids and vanity URLs live in separate namespaces and an id-like value maps only to the id namespace.
- **`writeGuildConfigurationCache`** (`apps/api/src/guilds/guild-configuration-cache.ts`): A Guild is cached only under the key it was looked up by, so one Guild can never write another's entry; a configuration change in `apps/api/src/guilds/guild-configuration-data.ts` therefore evicts the id entry and both the old and new vanity URL entries.
- **`readCachedGuild`** (`apps/api/src/guilds/guild-configuration-cache.ts`): An entry that fails to decode, or sits under an id key while describing another Guild, is evicted and reloaded instead of served.

## Source visibility in API reads and writes

- **`apiKeyGuildFilter`** (`apps/api/src/runtime/auth/guild-scope.ts`): Source queries are constrained to the API key's Guilds before pagination, aggregation, or write fan-out, so a key never sees or affects other Guilds' rows, even in counts.
- **`apiKeyAccessibleGuilds`** (`apps/api/src/runtime/auth/guild-scope.ts`): The result is the Guilds granted to both the API key and its User, and `undefined` for a session, which keeps the calling endpoint's scope.
- **`requestApiKeyAccess`** (`apps/api/src/runtime/auth/forward-auth-identity.ts`): Outside a request there is no API-key scope, because background jobs have no request identity and keep their own domain scope.
- **`activeRecordsOfGuild`** (`apps/api/src/loots/query/loot-query.repository.ts`): The loot page selection is scoped only by the Guild's own active `OrganizationLootRecord` rows, with no join to `Loot`, so another Guild's record cannot enter the result.
- **`readVisibleSummaries`** (`apps/api/src/loots/query/loot-query.repository.ts`): Shared loot data is read by id without an access check; callers resolve source visibility before passing ids.
- **`deniedOrHidden`** (`apps/api/src/loots/allocation/loot-allocation.operations.ts`): A loot the actor cannot read is reported as missing, not forbidden, on every loot path, so its existence is not revealed. Draw entrants in `apps/api/src/loots/loots.operations.ts` are built from the loot as the caller may see it.
- **`readCharacterNames`** (`apps/api/src/loots/query/user-loot-stats.ts`): A character's name comes only from the latest snapshot among loots the User may see, so a name observed only in hidden loots is never revealed.
- **`acceptWithLock`** (`apps/api/src/loots/submission/loot-submission-acceptance.service.ts`): A character that catches for no writable Guild is rejected even if the client should have skipped it, because a stale client cannot be trusted to filter. `selectCharacterCatchingGuildIds` in `apps/api/src/members/character-catching-guilds.ts` likewise returns the character's configured Guilds, which callers must intersect with the writable ones.
- **`writableByOwner`** (`apps/api/src/lootlog-config/user-lootlog-config-data.ts`): A stored Lootlog configuration outlives Discord membership, so it is shown only for Guilds where the owner can still submit loot.
- **`visibilityFilter`** (`apps/api/src/kills/kill-query-support.ts`): Kill statistics reveal the same NPCs as loots, so only the OWNER recovery capability bypasses role NPC coverage, as in `canViewLoot`; a caller with no roles sees no NPC types.
- **`makeManualHeroSightings`** (`apps/api/src/hero-sightings/hero-sightings.data-layer.ts`): A manual sighting of a known hero keeps the recorded name and level, so a typed level cannot move the hero into another role's range. The create response follows read visibility, not write permission.
- **Timer search** (`apps/api/src/timers/timer-search.data-layer.ts`): Visibility applies per batch and reading continues until the limit is filled, so hidden timers never take a visible result's place.
- **`writableReservationGuildIds`** (`apps/api/src/reservations/reservation-ownership-query.ts`): Changing one's own reservations needs the same read and write capabilities as the Guild reservation endpoints, and the reservation lookup type requires at least one SQL condition so it can never match every row.
- **Reservation presentation** (`apps/api/src/reservations/reservation-presentation.ts`): The author's `userId` is exposed only when the source Guild is the viewer's own, since only viewers inside it may open the author's profile.
- **`readPublishedFeedEntry`** (`apps/api/src/users/user-feed.ts`): A feed group is read once for publication and the gateway applies each recipient's source visibility before delivery.
