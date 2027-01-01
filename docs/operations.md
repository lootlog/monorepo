# Operations

How Lootlog is released, rolled back, and recovered. Local development is
covered in the [README](../README.md) and [CONTRIBUTING.md](../CONTRIBUTING.md).

## Releases and production

The public SDK has a separate manual [Publish SDK](../.github/workflows/publish-sdk.yml)
workflow. See [SDK publication](../packages/sdk/PUBLISHING.md) for npm setup,
versioning and release steps.

Merging a pull request deploys affected targets to development. Production is
manual: choose a full commit SHA from `main` and check the deployment targets
(or `all`) in the Release workflow.

`dev.lootlog.pl` and `lootlog.pl` use the same repository-owned
`@lootlog/traffic-splitter` implementation but remain separate Cloudflare
Workers. Merges to `main` can update only the development Worker. The GitHub
`dev` environment uses the dedicated `CLOUDFLARE_WORKERS_API_TOKEN` secret for
Worker scripts and custom-domain updates; Pages deployments continue to use
`CLOUDFLARE_API_TOKEN`.

Production requires environment approval. Container images use immutable
`sha-<commit>` tags and deploy through GitOps and ArgoCD. Cloudflare targets
build and deploy in the same approved run. The production state stored in the
infrastructure repository records image references and Cloudflare deployment
IDs. The Roll back production workflow restores its previous revision without
rebuilding code.

See the [development deployment](../.github/workflows/dev-deploy.yml),
[production release](../.github/workflows/release.yml), and
[production rollback](../.github/workflows/rollback.yml) workflows for the current
inputs and deployment steps.

## Guild contract cutover

SDK 0.6.0 changes HTTP response shapes, key grants, RPC methods, event fields
and realtime topics. The framing is still v1. A successful handshake does not
prove compatibility. Use one maintenance window per environment. Rehearse on
a populated copy and arrange the development window **before merging** because
the merge triggers deployment.

Check the first-party clients against the new private contracts. Auth grants
carry `guildIds`, the game bootstrap returns `guildAnnouncements`, and Wrapped
uses `guildLegendRank`. The session-only presence route is
`GET /guilds/{guildId}/presence` on the gateway. API key clients must use the
`presence.fetch` command instead. Update alert filters for renamed Guild spans.

1. Record the current image references and Cloudflare deployment IDs. Prepare
   matching Web, Admin, developer portal, userscript, extension and integration
   updates. Notify SDK consumers of the cutover. Confirm that the previous
   revision and database restore points can be recovered together.
2. Block public traffic, new socket connections, Discord writes and scheduled
   producers. Close active sockets gracefully. Keep the old dispatchers and
   consumers running until affected transactional outboxes, retries and RabbitMQ
   queues have no outstanding deliveries, including unacknowledged messages.
   Check dead letters and resolve affected messages on the old contract before
   proceeding. Do not purge queues. Let the old gateway finish expiry and
   offline work, including `presence:expiry:due`, `presence:offline:due` and
   `presence:offline:outbox`.
3. Stop all old replicas. Recheck the drain and take consistent API and Auth
   database backups. Apply both migrations before starting any new replicas.
   Compare Guild memberships, grant scopes, loot counts and links to their
   submissions against the pre-migration state. Let obsolete ephemeral presence
   entries expire. Never flush Dragonfly or discard pending jobs.
4. Promote all affected services and clients from the same commit. Keep
   external traffic blocked while checking an existing key and a new key,
   a permitted and a denied Guild read, a timer subscription, a presence
   snapshot, the Discord commands and Admin access. Publish the matching SDK
   separately through **Publish SDK** after verifying the service contract
   and record the actual release date in the developer contract changelog.
   Reopen traffic, resume producers, and have users update their installations
   and reload open game tabs. Check error rates, reconnects and queue depths.

Before accepting new writes, a failed cutover can return to the drained state.
Stop the new services, restore both database backups and the recorded previous
deployments, and verify the old clients before reopening. After writes resume,
keep accepted records and pending messages. Pause traffic again and roll
forward with a corrected release or migrate the new data and messages back
before restoring old artifacts. The rollback workflow alone cannot reverse a
schema migration. If the SDK was already published, tell integrators which
compatible client version to pin before they reconnect.

## Backend artifacts and recovery

Backend images contain the pruned workspace source, production dependencies,
and build output. `dist/` alone is not a deployable artifact: Activity, Search,
and Discord bundles retain `#src` imports that Bun resolves to source TypeScript,
and shared packages export source. Keep these files together as specified in
[`docker/backend.Dockerfile`](../docker/backend.Dockerfile).

RabbitMQ connection, channel, or broker subscription loss fails the supervised
API, Gateway, Activity, Search, or Discord process and closes its Effect scopes.
The deployment supervisor must restart failed processes; the adapter does not
silently reconnect a partially initialized application. Consumer scopes cancel
subscriptions and requeue interrupted deliveries.

Dead-letter queues retain exhausted messages. Their depth is exposed as the
Effect gauge `rabbitmq.dead_letter.messages`, with the `queue` attribute; the
application does not consume or log their bodies. After fixing the cause, use
an operator-controlled replay: preserve the message ID and payload, publish to
the original destination with publisher confirmation, then acknowledge the
dead letter. Reset the retry-count header for a fresh retry budget. An
interrupted replay can duplicate delivery, so consumers must remain idempotent.

Apply the new API and Battlelog database migrations before deploying their
workers. See [loot publication recovery](../apps/api/drizzle/README.md) and
[battle object cleanup](../apps/battlelog/drizzle/README.md) for pending-work
inspection and rollback constraints.

## Internal RPC

Services call each other synchronously over Effect RPC (`@lootlog/rpc`) on a
second port: `RPC_PORT`, which defaults to `PORT + 100` (4100 in the cluster).
No Traefik `IngressRoute` targets it, and a `NetworkPolicy` per service admits
only the pods that call it.

Every procedure lists the services allowed to call it, and the server rejects
any other caller with `RpcCallerRejectedError`. A caller authenticates with a
bearer token that belongs to one edge, named `RPC_TOKEN_<CALLER>_TO_<CALLEE>`
and set to the same value on both ends. Outside `ENV=local` a service refuses
to start without the tokens of its edges; locally they default to a fixed
development value.

| Caller      | Callee      | Procedures                                                           |
| ----------- | ----------- | -------------------------------------------------------------------- |
| gateway     | api         | `getUserGuildPermissions`                                            |
| activity    | api         | `getUserGuildPermissions`, `getGuildByIdOrVanityUrl`                 |
| auth        | api         | `getUserAccessibleGuilds`                                            |
| discord-bot | api         | `getMemberIdentity`, the member reads, and `getGuildStatsCard`       |
| api         | auth        | `getIdpToken`, `listPlatformRoleHolders`                             |
| gateway     | auth        | `getApiKeyStatuses`                                                  |
| discord-bot | gateway     | `getGuildPresence`                                                   |
| discord-bot | catalog     | `searchItems`                                                        |
| api         | activity    | `userWrappedOnline`                                                  |
| api         | battlelog   | `userWrappedPvp`                                                     |
| api         | discord-bot | `refreshGuildChannels`                                               |
| admin       | auth        | the operator procedures (`AuthOperatorRpcGroup`)                     |
| admin       | api         | the aura grant, Guild and feature procedures (`ApiOperatorRpcGroup`) |

A new edge needs the caller listed on the procedure in `packages/rpc`, the
token in both deployments, and the caller added to the callee's
`NetworkPolicy`.

The wiki is the one synchronous caller outside this table. It runs as a
Cloudflare Worker, outside the cluster network, and reads the catalog's public
HTTP API with the `x-lootlog-service-token` header (`CATALOG_SERVICE_TOKEN`).
Moving it to RPC would mean exposing the catalog's RPC port to the internet.

Account deletion asks Battlelog to remove a User's battles through RabbitMQ
(`battlelog.user-data.delete`). The API and Battlelog both declare the queue,
so a request published while Battlelog is down waits for it.

## Admin panel

`apps/admin` manages platform roles, bans, sessions, and API keys of Users. It
holds no data: every read and write goes through the auth service's operator
procedures over internal RPC (`AUTH_RPC_URL`), which record each change in
`admin_audit_log`. Neither the auth service nor the API serves an admin
endpoint over HTTP.

The panel is also the only place to grant and revoke character auras, from a
User's page. A grant belongs to that User, who wears the aura on characters
of the Margonem accounts they proved to play. Those calls go to the API's
aura grant procedures over internal RPC (`API_RPC_URL`). The API trusts the
`admin` caller and cannot see the operator's session, so the panel asks the
auth service to authorize the operator before every aura call and passes the
operator's User id, which the API stores as the granter. The operator does not
need the `admin` platform role. The user list's aura filter asks the API for
every holder of an aura grant and passes their ids to the auth service's
`searchUsers` as `userIds` or `excludedUserIds`. These changes are not written
to `admin_audit_log`. The panel refuses to start without `AUTH_RPC_URL` and
`API_RPC_URL`, and the NetworkPolicy of both services must admit its pods on
the RPC port.

The **Lootlogi** page (`/guilds`) lists Guilds with search,
status, Discord sync, and permission filters, and opens each one at
`/guilds/<guildId>`: owner, usage against limits, Discord sync state,
notification backlog, roles, and members. It reads only metadata and counts,
never loot, documents, or comments. An operator can change the document and
notification rule limits, remove a vanity URL, refresh the Discord sync, and
suspend or resume the Guild. These calls go to the API's Guild
procedures over internal RPC, again after the auth service authorizes the
operator. The API writes each change and its `GuildOperatorAudit` entry
in one transaction; the audit page shows those entries under its Lootlogi tab.

The **Funkcje** page (`/features`) switches platform features on and off.
A feature is listed in `PLATFORM_FEATURES` (`@lootlog/schema/platform-features`)
and its state is a row in the API's `PlatformFeature` table; a feature without a
row is off. While a feature is off the API answers 404 on its endpoints and
`GET /users/@me/features` leaves it out, so the Web app shows no entry to it.
Users with the `admin` platform role are the exception: they keep the feature
while it is off, which lets an operator try it on production before the launch.
Public, unauthenticated endpoints of a feature stay closed to everyone until it
is on. A switch takes effect on the next request; the Web app picks it up within
five minutes or on reload. The row keeps who made the last change and when, and
the switch is not written to `admin_audit_log`. Lootlog Wrapped is the first
such feature: deploy it switched off and switch it on at launch. `wrappedTitles`
shows the titles of the year next to characters in the game; while it is off the
titles list reads as empty and the Web app hides the switch a player uses to
show their title, and Game clients pick a change up within five minutes.

A suspended Guild stays in the database but is treated like one the
bot has left: member access, the Discord bot's slash commands, Guild
notifications, and the public stats card all refuse it. Suspension and
resumption queue a member sync delivery for every active Member, so the
gateway rebalances open sessions and the API drops cached permissions within
seconds. Guild notifications that come due while suspended are blocked
rather than sent late; resuming rebuilds every Guild notification rule,
so its future scheduled messages and timer reminders return. The Discord Guild
owner without a Member row keeps cached gateway
access until that cache expires, as after the bot leaves. Suspension does not
touch Discord: when the bot rejoins the server, the Guild stays
suspended until an operator resumes it.

The panel is reachable only through the Cloudflare tunnel that also serves
Grafana, on its own public hostname guarded by its own Cloudflare Access
application, and it opens only to
the Lootlog session of a User listed in the auth service's
`ADMIN_ACCOUNT_IDS`. Every control below must hold; none replaces another:

- No ingress route points at the `admin` Service, and a NetworkPolicy admits
  only the tunnel's pods.
- The panel verifies the Access token (`Cf-Access-Jwt-Assertion`) of every
  request against the team's keys and the application audience, then requires
  the email to be listed in `ADMIN_OPERATOR_EMAILS`. A production build refuses
  to start without `CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`, and an operator.
- State-changing requests must carry the panel's own origin (`ADMIN_ORIGIN`).
- The auth service serves the operator procedures only to a call that carries
  both the `RPC_TOKEN_ADMIN_TO_AUTH` bearer token, which only the panel holds,
  and the session cookie of a User in `ADMIN_ACCOUNT_IDS`, which the panel
  forwards in the payload without the Access cookie. It reads that session
  from the store on every call, so a sign-out, ban, or revoked session closes
  the panel at once. With an empty admin list the procedures refuse everyone.

The panel answers with `Cache-Control: no-transform`, because the zone's Rocket
Loader would otherwise rewrite its script tags and break the page.

The panel's hostname must be a subdomain of the session cookie domain, so the
browser sends it the Lootlog session; the operator signs in through the Web
app. Granting the `admin` platform role does not open the panel: only a change
to `ADMIN_ACCOUNT_IDS` adds an operator. The audit log names the operator by
Lootlog User.

The audit entry of a role change, ban, or session revocation is written before
the change with `completed: false`, so nothing changes without one, and the
mark is cleared once the change has finished. An entry that keeps the mark
belongs to a change that failed or was cut short and may have landed in part;
the User's page shows what holds.

An operator cannot ban their own account: the ban would end their session and
block the sign-in back. Another operator can still ban them.

Rotate `RPC_TOKEN_ADMIN_TO_AUTH` or `RPC_TOKEN_ADMIN_TO_API` by changing it on
both ends and restarting the `admin` Deployment together with `auth` or `api`. To remove an operator, delete
the User id from `ADMIN_ACCOUNT_IDS` and the email from the Access policy and
`ADMIN_OPERATOR_EMAILS`.

Platform roles reach the services as the `X-Auth-Roles` forward-auth header,
which the edge must clear on incoming requests and copy from `/auth/verify`
like the identity headers beside it. Deploy the Traefik change before or with
the auth service; until then no role is forwarded and role checks refuse.

The API refreshes the list of `admin` role holders every minute through
`listPlatformRoleHolders` on the auth service. These Users can choose any
aura without a grant and wear administrator auras. During an outage the API
keeps the last answer. Without a valid `RPC_TOKEN_API_TO_AUTH` it starts
with no aura administrators.

A role change, a revoked session, and a ban reach a signed-in browser within
five minutes, when its session cookie cache expires; a bearer token issued
before a ban stays valid for up to an hour. API keys of a banned User are
refused immediately.

The Better Auth admin plugin still enforces bans at sign-in, but its HTTP
endpoints (`/idp/admin/*`) answer 404: holding the `admin` role must not allow
impersonating Users.
