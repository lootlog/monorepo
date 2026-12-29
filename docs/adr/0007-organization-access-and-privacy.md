# 0007. Organization access and privacy rules

Status: accepted

## Context

The Organization is Lootlog's security boundary (see ADR 0001). The API serves
Organization endpoints and cross-Organization reads (`/me`, the Game client,
write fan-out, API keys, background jobs), while the activity, catalog,
gateway, Web app, and Game client each decide what to show from the same
policy without copying its state. Every source query, derived view,
notification, cache, and realtime delivery must apply the same owner and
active-Member rules, fail closed, and not reveal that a hidden record exists.

Access changes at any moment through Discord roles and ownership, so cached
access must be refreshed without waiting on Discord for every request, and a
revocation must remove data from every client immediately. A few surfaces
cross Organizations on purpose (the public catalog, public
player lists, link previews) and must carry no identifiers.

## Decisions

### Shared policy rules

- **Event windows** belong to the Organization's event. Reading a local window or its settlement review requires event access and visibility of its target. A shared timer shown as a fallback also requires timer access for its actual NPC tier and level. The event never grants access to the shared timer or its metadata. Editing the shared timer is a separate operation.
- **Guard eligibility** is distinct from role visibility. Event heroes impose no game level limit. Ordinary heroes use the visibility and world drop limits. The organizer can narrow active guard eligibility for either type. Presence reports and session joins both supply client-reported levels. The gateway checks character identity and valid level range, but neither message independently verifies the level. Map visits provide map status only and never establish scoring evidence.

- **`memberCapabilities`** (`packages/domain/src/access-policy.ts`): The Discord guild owner gets OWNER and every other member the union of their role permissions; callers still decide whether the member row is active.
- **`AccessRequirement`** (`packages/domain/src/access-policy.ts`): Every requirement that accepts more than one capability is named once, so the API, Web app and Game client check it the same way: ADMINISTER is ADMIN; MODERATE and MANAGE_EVENTS also accept LOOTLOG_MANAGE, as do timer reset and delete in `TIMER_ACTION_CAPABILITIES` (`packages/domain/src/npc-permissions.ts`), which makes it the single moderator capability; READ_EVENTS accepts any event capability. DRAW_LOOTS accepts LOOTLOG_LOOTS_ARCHIVE alongside LOOTLOG_LOOTS_DRAW until existing archive roles are granted the draw capability. OWNER satisfies all of them through `resolveCapabilities`.
- **`capabilitiesGrantingAny`** (`packages/domain/src/access-policy.ts`): A requirement expands to every raw role permission that grants it, so storage queries over raw role permission arrays agree with `resolveCapabilities`.
- **`canReadNpcFeatureSource`** (`packages/domain/src/npc-permissions.ts`): This is the single NPC feature visibility rule for every surface: the role needs the feature's base permission plus the NPC routing tier permission within its level range. Owner, ADMIN, and party-gathering organizer bypasses are resolved by each caller, and a source without `npcLevel` skips the range check.
- **`canReadHeroSighting`** (`packages/domain/src/npc-permissions.ts`): A sighting applies the hero's own NPC visibility because it reveals where that hero is.
- **`getNpcRoutingTier`** (`packages/domain/src/npc-routing.ts`): Any NPC named like a Hero Tracker routes to the `HERO_TRACKER` tier before weight checks, because trackers report no weight or profession and would otherwise reach everyone with the base permission.
- **`isRoutableNpcSource`** (`packages/domain/src/npc-routing.ts`): Visibility callers deny when this is false, because `getNpcRoutingTier` defaults unclassifiable NPCs to the base tier and would grant NPC-scoped sources to anyone with the feature's base permission.
- **`canReadChatNpcSource`** (`apps/api/src/chat/chat-npc-visibility.ts`): An NPC that cannot be classified into a routing tier is denied, matching the realtime socket's `canReadFeatureEvent`. The same rule hides a gathering NPC with an unclassifiable free-form `type` in `apps/api/src/messaging/ready-room/ready-room-visibility.ts`.
- **`isDiscordAdministrator`** (`apps/api/src/discord/is-discord-administrator.ts`): A malformed Discord permissions bitfield fails closed and grants no administrator access.

### API access resolution and source visibility

- [Member access resolution in the API](0007-organization-access-and-privacy/api-access.md#member-access-resolution-in-the-api)
- [Organization context and identity caches](0007-organization-access-and-privacy/api-access.md#organization-context-and-identity-caches)
- [Source visibility in API reads and writes](0007-organization-access-and-privacy/api-access.md#source-visibility-in-api-reads-and-writes)

### Access projection and delivery

- **`queueRoleHolders`** (`apps/api/src/guilds/guild-lifecycle.operations.ts`): Role permission changes queue the role holders in the `MemberSyncDelivery` outbox inside the transaction, so a cache invalidation or publication that fails after commit is repaired by the outbox instead of depending on a redelivered Discord event that would see no change.
- **`upsertRole`** (`apps/api/src/guilds/guild-lifecycle.operations.ts`): A role update from Discord carries `previousAdmin`, and losing Administrator on Discord clears the role's Lootlog permissions only when the role had it before the edit. ADMIN granted in Lootlog to a role without Discord Administrator therefore survives renames, recolouring and reordering. An event without the field comes from an older bot and still clears them.
- **`queueOwnerRebalance`** (`apps/api/src/guilds/guild-lifecycle.operations.ts`): Owner access comes from the Organization row, so an ownership change queues the owners' Member deliveries and gateway rebalance itself, in the same transaction. Because Discord replays guild creation for known guilds, this happens only on activation or an ownership transfer.
- **`deleteRole`** (`apps/api/src/guilds/guild-lifecycle.operations.ts`): Role deletion queues the role's holders before deleting it, because assignments cascade with the role; roles without permissions are skipped since projections omit them. Guild deletion likewise queues the active Members inside the transaction, because a redelivered deletion no longer sees them as active.
- **`updateRole`** (`apps/api/src/guilds/roles-data.ts`): Saving a role republishes its holders even when permissions are unchanged, because a previous attempt may have committed the policy before invalidation or delivery failed.

### Notifications and gatherings across Organizations

- **`notificationLootSourceCondition`** (`apps/api/src/notifications/notification-loot-source-visibility.ts`): A loot-sourced notification job is shown only while every Organization in its retained payload still exposes the source loot to the viewer.
- **`notificationJobVisibilityFilter`** (`apps/api/src/notifications/notification-api-key-scope.ts`): Each job's original source scopes, including current loot visibility, are checked before the history limit, so hidden jobs neither appear nor consume the limit.
- **`notificationRulesInApiKeyScope`** (`apps/api/src/notifications/notification-api-key-scope.ts`): Reservation jobs are scoped by their retained source, so renaming the shared rule cannot widen access, and API-key sessions can never manage the shared reservation reminder rule because it spans Organizations.
- **`handleLootDrawResolved`** (`apps/api/src/notifications/delivery/notifications-events.handler.ts`): A draw result notifies once per outcome and posts even when the loot is hidden from some Members, because the Organization chooses which channel its rule posts to.
- **`NotificationGoingUpdateSchema`** (`packages/schema/src/notification-going.ts`): A Member's "I'm going" answer is scoped to one Organization and delivered only where the caller could read the notification (`apps/api/src/messaging/messaging.data-layer.ts`).
- **`SINGLE_GUILD_REQUIRED`** (`apps/api/src/messaging/messaging.data-layer.ts`): A party gathering must reach exactly one Lootlog; the data layer rejects anything else even though the request schema already limits it.
- **`closeKilledNpcRooms`** (`apps/api/src/messaging/ready-room/ready-room-lifecycle.ts`): A gathering closes only when every participating Lootlog recorded the kill, because closing tells every participant why and another Organization's kill must not reveal itself. The auto timer path in `apps/api/src/timers/timer-auto.data-layer.ts` closes them idempotently, without delaying the kill report.
- **`GuildHeroSightingUpdated`** (`packages/protocol/src/rabbit/events.ts`): The event exposes only the Organization, world, and hero level, because the gateway routes and authorizes sighting updates by those fields.

### Client caches follow access in real time

- **`applyChatAccessPolicy`** (`apps/game-client/src/features/chat/chat-access-policy.ts`): On revocation, affected queries are cancelled first and pruned afterwards, because cancellation reverts state synchronously and a late response must not restore revoked rows. On reconnect, in-flight history requests finish and the Organization is reconciled once more afterwards.
- **`permissionGenerationRef`** (`apps/game-client/src/features/chat/hooks/use-chat-messages.ts`): A counter bumped on every permission change drops asynchronously resolved mentions that started before it. `useChatMessages` also discards messages queued in `chatCacheBatcher`, while `SocketProvider` prunes cached histories; both are needed.
- **`GATHERING_ACCESS_AREAS`** (`apps/game-client/src/features/chat/hooks/use-active-party-gatherings.ts`): Active gatherings are re-read only for `chat`, `notifications`, and `organization` access changes; presence is granted after every gateway join and would cause needless rereads. A restricting change resets the query so revoked rooms vanish, a pure grant only invalidates, and the query uses `refetchOnMount: false` because socket pushes keep the cache live.
- **Active gatherings cache** (`apps/game-client/src/features/chat/active-party-gatherings-cache.ts`): A gathering's `guildIds` are unioned across pushes because each push carries only the receiving Organization. Absence from discovery means possibly lost access, not termination; only a REMOVE event ends a room.
- **`usePartyReadyRoomSync`** (`apps/game-client/src/features/party-finder/hooks/use-party-ready-room-sync.ts`): The Ready Room collection is dropped instead of merged when the character, world, or gathering permissions change, because such a change can hide rooms.
- **Notification access policy** (`apps/game-client/src/features/notifications/notification-access-policy.ts`): A chat mention with absent `sourceNpc` is denied, while `null` marks a verified plain message. A revoked Organization is removed from a grouped entry's `servers`, `guildId`, and report counts.
- **`reportCountByGuildId`** (`apps/game-client/src/store/notifications.store.ts`): Rows remember recent report ids so a report delivered through several Organizations joins once, and count reports by the Organization they first arrived through so revocation drops them.
- **Game access cache** (`apps/game-client/src/lib/game-access-cache.ts`): On a policy change, in-flight scoped queries are cancelled and refetched, except the global timer reader's first request, which filters against the latest policy before caching. `/hero-sightings` uses the timer visibility rule because a sighting names only the hero level.
- **`useAccessibleGuilds`** (`apps/game-client/src/hooks/api/use-accessible-guilds.ts`): The query refetches when the policy version changed mid-request and an Organization's metadata is missing; bootstrap-seeded guilds in `apps/game-client/src/lib/game-client-bootstrap.ts` pass the same filter.
- **`cacheUsable`** (`apps/game-client/src/hooks/game-events/use-online-character-owners.ts`): Cached online-character owners are dropped as soon as the Organization, world, or socket connection changes.
- **`clearRestricted`** (`apps/web/src/hooks/utils/use-guild-record-socket.ts`): A restriction resets cached hero sightings and hero runs immediately, and clears every Organization's cache when the revoked Organization's vanity alias may be unknown. `clearRestrictedTimers` in `apps/web/src/features/guild/timers/use-timers-socket.ts` does the same for timers.
- **`useLiveLootList`** (`apps/web/src/features/guild/loots-list/components/loots-list/use-live-loot-list.ts`): The current Organization is treated as revoked only once the User's guilds have loaded, because until then `currentGuildId` may be the route's vanity alias.
- **`handlePermissions`** (`apps/web/src/features/user/dashboard/feed/use-live-feed.ts`): On `permissions.updated` the feed cancels pending fetches and drops revoked Organizations' rows at once, keeping other rows mounted; revalidation runs even while live updates are paused.

### Presence

- **`usePresencePublicationScope`** (`apps/game-client/src/hooks/use-presence-publication-scope.ts`): A character publishes presence only to the Lootlogs it catches for, and the gateway shows it only those Lootlogs' presence, so nobody watches presence incognito.
- **`setPresenceOrganizations`** (`apps/game-client/src/lib/socket.ts`): Presence is published only once the character's catching Lootlogs are known; while unknown nothing is published, so another character's scope never leaks.
- **`canReadPresence`** (`apps/game-client/src/lib/online-players-presence.ts`): The client relies on the listed `LOOTLOG_ONLINE_PLAYERS_READ` permission alone, because the gateway already lists owner and administrator permissions and withholds presence where the character does not publish.
- **`PublicOnlinePlayer`** (`packages/game-client-api/src/index.ts`): The add-on online-players list carries no User, session, or account identifiers, but names the Organization member playing each character, so add-ons can show who plays an unfamiliar character. That name links one member's characters to each other inside the Organization; it is the name the online list already shows the same User, Margonem's rules do not punish on outside evidence, and an add-on cannot act on the link beyond showing it.

### Web app presentation gates

- **`canViewHeroSightings`** (`apps/web/src/lib/hero-sightings-permissions.ts`): Client gates decide only what to request and show; the API remains the boundary. `GuildSearch` in `apps/web/src/features/guild/loots-list/components/loots-filters/guild-search.tsx` offers loot search while the policy loads for the same reason.
- **`CAPABILITY_FEATURES`** (`packages/protocol/src/realtime/protocol.ts`): The gateway withholds a capability from a session that did not declare its join feature, because older clients reject an access-policy snapshot with an unknown capability. Current clients decode the snapshot through `KnownCapabilities` in `packages/protocol/src/realtime/access-policy.ts`, which drops unknown capabilities, so a future capability needs a feature only while clients older than that decoder remain.
- **`useGuildsAllowing`** (`apps/game-client/src/hooks/api/use-guilds-allowing.ts`): Game client gates for chat, NPC notifications, hero sightings, and timer changes read REST guild permissions; an Organization whose permissions are still loading stays offered, so a slow permission request never hides the player's chat or detector.
- **`GuildNavItem`** (`apps/web/src/components/layout/guild-nav-item.tsx`): No lock mark is shown when access data is stale, because it would present a guess as current truth.
- **`getGuildDiscordPermissionStatus`** (`apps/web/src/lib/get-guild-discord-permission-status.ts`): A `STALE` sync with a last success and no error counts as confirmed, because the API still enforces the last successful sync; a failed read or a never-synced snapshot carries no evidence.

### Cross-Organization and public surfaces

- **`CatalogAccess`** (`apps/catalog/src/http-api/catalog-access.ts`): Every catalog read needs a caller: a User or API key identified by edge forward-auth headers, or a service holding the catalog token. The edge strips identity headers it did not set, so a request with neither is refused.
- **`CatalogGroup`** (`apps/catalog/src/http-api/contracts/catalog/api.ts`): The public catalog exposes only Organization-free game facts: no player, world, or Organization, and first sightings as days, not times.
- **`CatalogReportsGroup`** (`apps/catalog/src/http-api/contracts/reports/api.ts`): Reports name no Organization, the reporter stays inside the catalog service, and only configured moderators review them. `asCaller` in `apps/catalog/src/http-api/handlers/reports.handlers.ts` requires a signed-in User, so a service token can read but cannot report.
- **`createLinkPreview`** (`apps/traffic-splitter/src/link-preview.ts`): Known link-preview bots on public battle URLs (`createBattleLinkPreview`) and shared year-in-review URLs (`createWrappedLinkPreview`) get a small document with Open Graph tags, because they never run JavaScript; people still get the Web app. The response is `private, no-store` with `vary: User-Agent` so no shared cache serves it to a person. The year-in-review image is the API's `/public/wrapped/:token/card.png`, readable by the share token alone like the story itself.
- **`makeShareToken`** (`apps/api/src/shared/share-token.ts`): Theme and year-in-review share tokens are 128 random bits in URL-safe base64, because the link itself is the permission. A User may select only their own custom theme; another User's id is treated as missing (`apps/api/src/http-api/handlers/users/users.handlers.ts`).

- **`makeSharedWrappedReader`** (`apps/api/src/wrapped/user-wrapped-operations.ts`): a shared year in review is read by a 128-bit share token its owner can revoke. `toPublicWrapped` is the only projection the public endpoint returns: it names no Organization and carries no User, account or character identifier. It shows the names of the owner's own characters and the nicknames of the owner's most frequent teammates, which the owner chooses to publish. Players the owner only fought or lost a legend to did not join that choice, so PvP opponents (`nemesis`, `favouriteVictim`, `giantSlain`) and the top legend taker keep their counts and lose their names. The owner's signed-in view keeps them. The stored result reflects loots the owner could read when it was computed; losing access to an Organization later does not rewrite it, because it describes the owner's own fights.
- **`makeWrappedLegendTotals`** (`apps/api/src/wrapped/wrapped-legend-totals.ts`): a year in review shows how often a legend item dropped in all of Lootlog (`lootlogDrops`) and the reader's standing among all players by legends seen (`legendRank`). Both read loots of every Organization without a visibility filter, which the product owner approved for these figures only: what crosses the boundary is one count per item and a histogram of legends per player, never a loot, date, player, Organization or its id, and nothing per player is cached. The count says that an item dropped somewhere, not where or to whom. The product owner approved one more count of the same kind in the same cache, how many loots with a legend each NPC name gave in the year (`buildLegendNpcDropsQuery`), so that a year in review never calls a player unlucky on an NPC that gives no legend; it crosses the boundary as `unluckiestNpc.lootlogLegends`, one number for an NPC the reader killed. The product owner also approved how many loots with a legend each map gave in the year (`buildLegendMapDropsQuery`). The per-NPC and per-map counts choose the reader's lucky monster and lucky map and are never returned, so the choice shows only that a monster or map of the reader's own legends stands out from the rest of Lootlog. `loots.lootlogLegends` is the sum of the per-item counts and adds no new read. The User's own view names the Organization of `organizationLegendRank`; `toPublicWrapped` drops that name and keeps the place and the number of players, so a shared link still names no Organization.
- **`makeWrappedTitles`** (`apps/api/src/wrapped/wrapped-titles.ts`): the title of the year is derived from loots, PvP and online time across the owner's Organizations, so it leaves them only when the owner turns `UserWrapped.titleShownInGame` on; it is off until then. The list every Game client reads is keyed by Margonem account and names no User, Organization or character, and an account carries the title of the User who last proved to play it, the same ownership rule as character auras, because a self-declared character would let anyone pin a title on someone else. The endpoint is session-only, so API keys cannot collect the list, and it is empty while the `wrappedTitles` feature is off. The latest-proof lookup is limited to accounts of Users who show a title.

### Character auras

- **`makeCharacterAurasData`** (`apps/api/src/character-auras/character-auras.data-layer.ts`): Auras belong to holders of the `admin` platform role and to Users whose plan entitlement allows them (Premium, or an operator's override); auras show only while the chooser is the User who last proved to play the account and still has access. Losing the entitlement, an expired plan, or a revoked personal grant hides the User's choices without deleting them, so a renewal shows them again; a hidden choice may only be removed.
- **`canWear`** (`apps/api/src/character-auras/character-auras.data-layer.ts`): General aura access or any active personal grant unlocks Kyubi, Blade Court and Leviathan. Other personal auras require their own grant. Administrators may choose every aura. The Game client receives the available personal choices in its catalog, while the operator panel lists only explicit personal grants. Removing the last source of access hides the shared choices without changing stored selections.
- **`CharacterAurasCache`** (`apps/api/src/character-auras/character-auras.data-layer.ts`): All auras and grants are cached as one shared copy, because they belong to a handful of Users and every Game client reads them at startup.
- **`shownAuras`** (`apps/api/src/character-auras/character-auras.data-layer.ts`): The `DISTINCT ON ("accountId")` latest-proof lookup is limited to accounts that have an aura, avoiding a full scan of `UserMargonemAccount`.
- **`isCharacterAuraId`** (`apps/api/src/character-auras/character-auras.data-layer.ts`): A stored aura the Game client no longer draws reads as no aura, so removing one from the catalogue never breaks reads.
- **`characterAuraTable`** (`apps/api/src/database/drizzle/user.schema.ts`): `userId` has no foreign key because Users live in the auth service's database.

### Plans and limits

- **`userEntitlements`** and **`organizationLimits`** (`apps/api/src/plans/entitlements.ts`): A limit is the operator's override when set, otherwise the value of the plan that is active now. A plan past its `planValidUntil` counts as Free without any write, overrides outlive the plan, and a limit gates only creating new items, so lowering one never deletes or disables existing documents, rules, watched items, themes, or API keys.
- **`countPersonalRules`** (`apps/api/src/notifications/rules/notification-rule-limits.ts`): The personal rule limit counts only rules a User made by hand; rules behind watched items and reservation reminders are bounded by their own features, so watching items never uses up the personal rule quota.
- **`announceExpiredPlans`** (`apps/api/src/plans/user-plans.ts`): Expiry changes which auras show without any write, so a sweep every minute claims each expired User plan once through `planExpiryAnnouncedAt` and announces the User's characters to Game clients.
- **`enforce_api_key_limit`** (`apps/auth/drizzle/20261123175130_api-key-plan-limit/migration.sql`): The auth database keeps its trigger against concurrent key creation, but reads the per-User `apiKeyLimit`, which the auth service refreshes from the API's plan entitlement before each creation, because the auth service does not own plans.

### Untrusted input

- **`splitWritablePath`** (`packages/domain/src/settings-paths.ts`): Client patch paths with `__proto__`, `constructor`, or `prototype` segments are rejected before any write, because they could reach `Object.prototype` through `setPath`.
- **`rejectProtoKey`** (`packages/protocol/src/realtime/codec.ts`): `parseRealtimeJson` rejects any `__proto__` key, because receivers that copy keys by assignment would turn it into a prototype.
- **`SearchText`** (`packages/schema/src/http-scalars.ts`): Search text is matched only through a LIKE pattern built by the API's `containsPattern`, which escapes `%`, `_`, and `\`.
- **`battleMessageText`** (`packages/battle-ui/src/lib/battle-message.ts`): A battle message is built as lines of text spans and rendered as React text nodes, so translations and interpolated player names are never interpreted as HTML, and the battle log's visible text is those spans joined as plain text.
- **`GuildDocLinkOpenPlugin`** (`apps/web/src/features/guild/docs/editor/guild-doc-link-open-plugin.tsx`): Read-only document links open in a new tab without `window.opener`, because link targets and `rel` come from stored documents any docs writer controls.
- **`LootDrawHistory`** (`apps/web/src/features/guild/loots-list/components/loot-draw/loot-draw-history.tsx`): The Member-written void reason is passed as a `Trans` child instead of interpolated into translated markup, so it is never parsed as markup.

## Consequences

- Every new read, aggregate, notification, or realtime path must pick the matching shared rule from `packages/domain` and fail closed on unclassifiable sources.
- Cross-Organization reads are eventually consistent with Discord; only Organization endpoints pay for a fresh Member check.
- Every access-changing write must queue its outbox deliveries in the same transaction, or a failed invalidation leaves stale access in caches and rooms.
- Each client cache keyed by Organization needs an explicit revocation path that removes data before any refetch, and must handle vanity aliases it can no longer resolve.
- Hidden records are reported as missing, so debugging access problems relies on server-side logs rather than error codes.
