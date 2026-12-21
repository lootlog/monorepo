# Events, patrols and the world map

Product and implementation plan · 21 December 2026 · One coordinated release

A leader can prepare an event before Margonem publishes the monsters. A Member can guard a Titan, search several maps for a hero, request relief and check their credit without leaving the game. A leader can explain each score, settle a missed kill without inventing one, and compare the results across periods. Existing events keep their history and active windows.

The numbered decisions below preserve the original question numbers and choices, including later qualifications. Engineering proposals describe how to deliver them. Examples use illustrative data. The coordinated changes are in the working tree. Live validation and deployment are pending. See [local verification](#local-verification) for measured results and remaining release work.

- [Product decisions 1–24](#participation-and-patrols)
- [Coordination and scoring 25–44](#coordination-and-first-spawn)
- [Web, maps and delivery 45–68](#web-and-analytics)
- [Implementation plan](#implementation-plan)
- [Measurements and release gates](#measurements-and-release-gates)
- [Migration and cutover](#migration-and-cutover)
- [Future work](#future-work)

## Participation and patrols

Keep **Eventy** as the player-facing feature. An event belongs to one Organization and world. Each target represents a monster in that event. A target can have any number of maps, including multiple maps for a regular hero. Support regular heroes, event heroes, Titans and Elite II. Verify timer, identification, sight and kill support for each additional NPC class before advertising it. Type supplies defaults. The organizer chooses the behavior per target.

Keep assignment, physical presence, patrol progress and score separate. A map can have a volunteer, a different active observer, several recently checked spots and no eligible scorer. Show each fact accurately.

| Decision | Behavior                                                                                                                                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1C       | Run a patrol from an existing timer without creating an event, or within a configured event. Share the same mechanics.                                                                                                        |
| 2D       | Record visits automatically. Check individual spawn points when visible. Allow manual confirmation, identify its author and distinguish it from automatic evidence.                                                           |
| 3C       | Anyone eligible can advance progress. “Biegnę” announces intent without reserving the route. Show who is running, allow withdrawal, expire abandoned declarations.                                                            |
| 4C       | Show elapsed time since the last active visit even on unassigned maps. The Organization sets the freshness threshold.                                                                                                         |
| 5C       | Count a Member's overlapping active time once per target. Expose concurrent distinct maps and characters to optional scoring multipliers. Three characters for an hour still give one hour of elapsed effort.                 |
| 6C       | Configure expiry per target. Default B keeps assignments and coordination open and stops scoring at maximum respawn time. Also support clearing assignments and starting an unscored round, or waiting for manual resolution. |
| 7B       | In game, offer observation, assignments, relief, notifications and the administration extensions in decision 64.                                                                                                              |
| 8B       | Seed maps and coordinates from the catalog. Let an Organization add, correct or exclude them. Preserve overrides across catalog refreshes.                                                                                    |
| 9C       | Show team progress and personal contribution. Four distinct points checked by one Member and two more by another complete a six-point map.                                                                                    |
| 10A      | Each point expires independently. Checking the last one never extends earlier checks. Keep the last full check time separately.                                                                                               |
| 11C      | Offer independent switches for the list, minimap markers and in-world markers. Extra rendering must pass Game client performance checks.                                                                                      |
| 12C      | Defer patrol-specific points. See [patrol scoring](#patrol-scoring) for the intended rules and safeguards.                                                                                                                    |
| 13C      | Configure late-kill handling. Default B sends cases beyond the configured tolerance for review. A new valid timer can start immediately.                                                                                      |
| 14C      | Allow full-window effort credit without a kill, or settlement through a supplied actual or approximate kill time. Make both options configurable and auditable.                                                               |
| 15C      | Retain compact evidence sufficient to recalculate scores indefinitely. Measure the cost before choosing the representation. Remove raw data only after verified compaction.                                                   |
| 16B      | Enrich the shared catalog and Wiki from validated map observations. Unchanged repeat visits must generate no extra catalog request.                                                                                           |
| 17C      | Inherit event scoring rules. A target can override the rulebook or apply a multiplier. Show inherited values and allow restoring defaults.                                                                                    |
| 18C      | Support fixed dates and indefinite events with weekly or monthly ranking periods. Preserve completed periods and lifetime results.                                                                                            |
| 19C      | Duplicate configuration without history, save Organization templates and provide presets for event heroes, Titans and custom events. Reuse map and rule templates.                                                            |
| 20C      | One monster can appear in concurrent events. Reuse authorized observations and kill facts. Keep assignments, windows, eligibility and scores independent.                                                                     |
| 21C      | Manual mode chooses assignment time or active time intersected with assignment. Automatic mode uses eligible active presence during the scoring window without sign-up.                                                       |
| 22B      | Stop credit immediately on AFK. Bridge a short disconnect only after confirmed return to the same map and world. Start with a proposed 15 seconds and validate it.                                                            |
| 23C      | Rank within an event by target, period and metric. Include confirmed fight counts alongside points and effort. Defer cross-event ranking.                                                                                     |
| 24B      | A character outside the monster's visibility level range can register a visit. Exclude that character from automatic spot checks and automatic guard credit. Explain why in game.                                             |

### What counts as a check

Show **last visit**, **fresh spots / known spots**, **last full check** and **current occupancy** separately. If two people leave at different times, the empty-map clock starts when the last eligible active observer leaves. Show unknown state on lost telemetry. Never infer absence from a stale socket.

- For an event hero visible map-wide, wait for eligible entry and NPC initialization. One valid check covers the map even when it has many possible spawn tiles.
- For a regular hero, intersect map visibility, character eligibility and the verified hero sight boundary. Only mark points within sight. Being on the map alone cannot clear it. A check records observation at that time, without promising the monster is still absent.
- For a moving or randomly placed NPC, show an area where appropriate. Avoid interpreting every observed kill tile as a required checkpoint.
- With missing coordinates, show visits and allow manual confirmation. Never show an empty list as 100% checked. Mark incomplete or conflicting sources. Reset progress for a new spawn cycle and prevent delayed packets from reviving old checks.
- Combine team checks within the Organization, world, target and cycle. Track the last completed circuit and active runners. Finish or cancel a run explicitly. A stale point can reopen a map before the circuit is complete.

## Coordination and first spawn

| Decision | Behavior                                                                                                                                                                                               |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 25C      | Open Events from the Game client menu or directly from a monster timer.                                                                                                                                |
| 26C      | Pin targets in the main window and detach compact windows. Share one clock, data cache and subscription set.                                                                                           |
| 27C      | Pin targets from several Organizations side by side. Label the Organization and world on each. Never merge private state or actions.                                                                   |
| 28C      | Request relief from everyone eligible or offer a handoff to a specific Member. Keep the assignment until acceptance. Allow cancel, decline and expiry.                                                 |
| 29B      | Provide configurable in-game notices and optional grouped Discord channel notices. Avoid unsolicited direct messages.                                                                                  |
| 30C      | Schedule first windows individually, open manually or start selected targets together. Support the first kill before the NPC ID is known.                                                              |
| 31C      | Configure advance sign-up, including before the event starts. A reservation earns no time by itself before scoring opens.                                                                              |
| 32D      | Configure per target whether to clear assignments, carry them forward or require reconfirmation by a deadline. Clear by default for classic events.                                                    |
| 33A      | In automatic mode account for every eligible active interval, including short visits. Use rules to qualify for points. No mandatory join button.                                                       |
| 34C      | Manual windows are event-local by default. An explicit separate action may update the shared Organization timer with the required timer permission.                                                    |
| 35D      | Configure first-spawn scoring. Default A gives fixed participation credit to everyone signed up before the kill. Offer online on the correct world, eligible on-map presence or regular rules instead. |
| 36A      | Start by schedule or manual action only. Do not infer the end of maintenance from logins.                                                                                                              |
| 37A      | All subsequent spawns use regular rules, even if killed seconds after minimum. Support advance assignments.                                                                                            |
| 38C      | Allow confirmed finder, participation in the winning fight, guarding without a fight slot and presence at detection as rule conditions for bases and bonuses. Unknown evidence cannot earn a bonus.    |
| 39C      | Support audited point adjustments and correction of missing participation for a specific window followed by recalculation. Keep those actions distinct.                                                |
| 40C      | Apply rule edits to future windows by default. Preview and explicitly confirm recalculation for a period, target or entire event. Preserve manual adjustments.                                         |
| 41A      | Every authorized participant sees the full applicable rules and rulebook. Explain their score condition by condition.                                                                                  |
| 42A      | Split all nine capabilities below. Keep existing role-level visibility.                                                                                                                                |
| 43C      | Archive and restore events. Permanent deletion is a separate, explicitly confirmed operation requiring delete access and full source visibility.                                                       |
| 44C      | Audit material administrative actions and optionally publish selected kinds to an authorized Discord channel. Reuse the activity log where its policy and retention fit.                               |

### Window lifecycle

Keep the scheduled event start, assignment opening, effective scoring start, maximum, observed kill time and settlement time distinct. Store timestamps consistently and display the selected timezone. Surface the current state and the next valid actions.

| State      | Entry and exit                                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Waiting    | Show the countdown and early assignments. Start at the configured minimum or explicit first opening.                                                 |
| Active     | Count eligible intervals. A confirmed kill settles the window. An authorized reset cancels it without awarding points.                               |
| Overdue    | At maximum, cap time, apply the chosen assignment policy and show “Po maksymalnym respie”. An elapsed timer proves no kill.                          |
| Unresolved | Keep evidence when a kill is missing or too late to correlate safely. Review can grant effort, record a supplied time, associate evidence or cancel. |
| Settled    | Record the outcome and points once. Keep kill credit separate from effort-only settlements. Correct through audited actions.                         |
| Cancelled  | Retain reason and actor. A replacement gets a new identity. No score, fabricated kill or implicit change to the shared timer.                        |

Use the earlier of the accepted kill time and maximum for the scoring end. Apply the same bound to eligibility, AFK, duration, coverage, audit explanations and recalculation. Preserve actual timestamps for the history. An immediate first kill has no meaningful duration percentage. Evaluate fixed first-spawn eligibility directly. If automatic mode has no sign-ups, propose eligible active presence as its first-spawn default and show the choice in the wizard.

**First-spawn acceptance case.** A leader registers a leaked full name on Saturday, opens sign-ups and schedules Sunday 11:00–14:00. Maintenance ends at 11:23 and the monster dies at 11:24. Under 35A, both a Saturday volunteer and a volunteer accepted at 11:23 earn the same configured amount. The default bypasses attendance percentages and does not infer a server restart or accept post-kill sign-ups. A leader may configure a separate first-spawn rule set or disable first-spawn scoring. The first kill, assignment history and score survive binding the NPC ID.

**Missed-kill acceptance case.** A target has a 13:00–16:00 window. Opponents may have killed it unseen. A later accepted kill within tolerance credits at most through 16:00. A next-day observation outside tolerance opens the next known timer and leaves the previous window for review. Never invent the number of missed kills. Display pending reviews, including when a period closes. Require a reason for effort-only settlements and estimated times.

### Access and accountability

Use the repository's `LOOTLOG_` prefix for the proposed capability suffixes. Enforce actions on the server and derive Web and Game client controls from the same policy.

| Capability suffix           | Grants                                                                   |
| --------------------------- | ------------------------------------------------------------------------ |
| `EVENTS_READ`               | Read visible events, maps, results and rules.                            |
| `EVENTS_WRITE`              | Manage own assignments, patrols, confirmations and relief requests.      |
| `EVENTS_MANAGE_ASSIGNMENTS` | Assign, remove and transfer other Members, including bulk actions.       |
| `EVENTS_MANAGE_WINDOWS`     | Open, extend, cancel or reset windows without points.                    |
| `EVENTS_SETTLE_WINDOWS`     | Settle with points and resolve missed kills.                             |
| `EVENTS_MANAGE_POINTS`      | Correct points and attendance with reasons.                              |
| `EVENTS_MANAGE_SCORING`     | Edit rules, simulate, preview and apply recalculation.                   |
| `EVENTS_MANAGE`             | Manage event configuration, targets, publication, lifecycle and archive. |
| `EVENTS_DELETE`             | Permanently delete after confirmation.                                   |

Check source visibility and capability together. Preserve Organization, world, role-level, timer, loot and location-sharing boundaries in every view, aggregate, CSV, socket, cache, job and notification. Keep hidden targets out of counts and labels. Do not introduce per-Titan role lists. Verify authority again when accepting a handoff, applying a preview or sending a notification. Log actor, reason where relevant, time, target and material changes. Exclude movement and automatic presence churn.

A relief request has one winner. Lock the assignment, check the window revision, eligibility and capacity, then transfer at one timestamp. Other attempts see the current result. The old volunteer keeps credit up to transfer, with no gaps or duplicate credit.

### Notification defaults

Offer opt-in advance warnings, window opening and maximum-time alerts. Enable relief requests for watched events, takeover confirmation, assignment by a manager, own unguarded map, settlement result and pending review for authorized operators. Provide per-Organization and target preferences, mute and unsubscribe. Group repeated alerts, suppress obsolete requests and deduplicate by window and recipient. Discord delivery requires a configured channel whose audience can see the content. Omit sensitive details if audience visibility cannot be established.

## Web and analytics

| Decision | Behavior                                                                                                                                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 45C      | Show pinned and active events as cards. Put the rest in a searchable, sortable, filterable table. Cards show world, dates, active windows, gaps, people, own standing and a direct guard action.                            |
| 46A      | Use Przegląd, Obstawa, Ranking, Historia, Statystyki and Zasady. Keep settings separate and link directly to the Member's own profile.                                                                                      |
| 47C      | Combine collapsible sections for all targets with dedicated target detail. Filter by active, missing coverage, free, AFK and mine.                                                                                          |
| 48C      | Remember the personal tile/table preference. Use tiles when rows would scroll horizontally. Support ordered groups and ordering of individual maps in both layouts.                                                         |
| 49A      | Deliver the interactive Web map in this release. Include checks, elapsed times, optional positions, assignments and transitions.                                                                                            |
| 50A      | Build a five-step wizard for basics, targets and maps, guard settings, scoring, then review and publication. Make advanced steps skippable with visible defaults.                                                           |
| 51C      | Autosave manager-only drafts. Show saving, saved, failure, retry and stale-revision states. Resume or discard, then publish explicitly.                                                                                     |
| 52A      | Search the catalog, enter a full name without an ID, paste multiple lines, add multiple targets, import maps or templates and copy earlier targets. Preview duplicates and unresolved matches.                              |
| 53C      | Offer immediate or next-window activation with a consequence preview. Default material changes to next window. Keep historical targets, maps and scores when removed from future configuration.                             |
| 54A      | Include participation, coverage, monsters, loot, activity and coordination analytics. Bound processing, storage and transfer costs.                                                                                         |
| 55C      | Show basic Member results inside the authorized Organization. Restrict detailed personal activity and correction history to self and authorized managers.                                                                   |
| 56B      | Preserve useful historical summary information. Replace the Event Wrapped presentation with one analytical view for live and completed events. Remove the superseded event-only UI.                                         |
| 57C      | Share a world-map component with a standalone public Wiki page. Prioritize event workflows.                                                                                                                                 |
| 58C      | Support a full-world overview, target and event framing, individual maps, floors and interiors. Open focused on the relevant locations.                                                                                     |
| 59B      | Offer optional current positions for participants with location sharing enabled, limited to authorized viewers and rate-limited while visible. No trail.                                                                    |
| 60B      | Defer tactical pings and map annotations. Preserve the use cases in [future work](#future-work).                                                                                                                            |
| 61B      | Save manually ordered map and checkpoint routes. Leave route suggestions for later. No character movement automation.                                                                                                       |
| 62B      | Add menu and timer entry points. Let players open windows and opt into overlays. Membership alone must not trigger event UI, alerts or enhanced tracking.                                                                   |
| 63C      | Provide compact and expanded windows with personal choices for names, counts, time, coordinates and progress. Remember placement, pins and fields.                                                                          |
| 64A      | In game, support self-service, relief, manual checks, assignments for others, opening, resetting and settling windows. Confirm score-changing actions. Keep configuration, point corrections and advanced analytics in Web. |
| 65B      | Repair historical statistics only where the retained evidence proves the result. Preserve scores and rankings. Label incomplete historical data.                                                                            |
| 66A      | Migrate active events with current rules, timing, credit, assignments and confirmations intact. Let leaders enable new options explicitly.                                                                                  |
| 67B      | Export rankings, kill history, statistics and individual settlements as permission-filtered CSV.                                                                                                                            |
| 68A      | Build and ship one coordinated replacement across affected surfaces. No independent product releases or permanent compatibility layer.                                                                                      |

### Web workflows

Use the activity log's pinned FilterBar, ResultsSurface, responsive breakpoint and empty states. Use battle-panel navigation and KPI tiles. Reuse shared primitives, Polish translations and English routes. Verify keyboard operation, visible focus, non-color status labels, reduced motion and desktop/mobile alignment against shipped pages.

- **Przegląd** shows targets, timers, counts, recent confirmed kills and event-scoped loot, leaders and own standing. Open a target or jump directly to an uncovered map.
- **Obstawa** keeps urgent actions reachable on mobile. Show assigned versus present, AFK, last visit, stale data, why credit is paused and the Member's credited time. Offer bulk assignment cleanup, multi-map selection, relief and a focused map/list switch. Keep keyboard alternatives to drag ordering.
- **Ranking** filters by target, period and metric. Link each row to a profile with daily activity, time, points, fights and authorized adjustments. Distinguish windows guarded, confirmed fight participation and confirmed finds.
- **Historia** includes settled, cancelled and unresolved windows. Show the timeline, original evidence, effective rules, applied bases and bonuses, corrections and source of manual decisions. Provide a review queue. Explain a zero score.
- **Zasady** shows the rulebook and resolved target overrides. Retain the simulator, template ordering, join tolerances, overlapping intervals, group size, timezone and overnight rules. Recalculation previews show old, new and delta per Member. Reject stale previews and let the operator refresh.
- **Settings** cover dates, world, thresholds, rotation, confirmation deadlines, late-kill tolerance, limits, target overrides, publication and notifications. Allow archive, restore, end and resume. Validate the whole command before changing any window. A published change must reach other viewers, including renames.

### Analytical summary

Use **Statystyki** throughout the event and after completion. Start with period and target filters, totals, comparable tables and drill-downs. Use the same calculations for Web, CSV and Discord summaries. Keep the existing Discord status, ranking and summary workflows. Avoid a second reporting pipeline or an end-of-event slideshow.

| Question                 | Report                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who contributed?         | Leaderboards by points, eligible guard time, active time, windows, fights, confirmed finds, night shifts, relief accepted and consecutive participation.                              |
| Where did coverage fail? | Per-map gaps, unassigned versus assigned-but-empty time, AFK, simultaneous maps, and hourly/day-of-week coverage heatmap.                                                             |
| Which monsters differed? | Confirmed kills, shortest/longest and typical respawns with sample counts, observed locations, unresolved windows and effort-only settlements. Separate unknown outcomes from losses. |
| What dropped?            | Event-bounded loot history and rarity distribution including unique, heroic and legendary items. Respect the loot source policy.                                                      |
| What changed?            | Day and period comparisons, peak activity, most frequently uncovered location, notable streaks and individual breakdowns. Link conclusions to the contributing windows.               |

Tie loot and fight statistics to confirmed evidence in the event window. Do not equate timer creation with a winning fight or count a manually credited shift as a kill. Show data availability and denominators, distinguish an unknown value from zero and suppress metrics without adequate evidence. Publish only eligible aggregates. Do not retain raw coordinates to support a future chart.

### World map and data sources

The [MargoLab world map](https://margolab.pl/world-map?map=3737) illustrates zoom, connected areas, exits and interiors. Build the map around event work. At low zoom prioritize open coverage gaps and overdue checks. At high zoom show the local background, spawn points, remaining freshness, exits, optional current positions and assignment controls. Keep the list and map selection synchronized. Provide equivalent list actions, zoom controls and a way to return to the focused view. Hide clutter unrelated to the selected target.

Offer a list sorted by saved route or time since last visit. Let Members pin targets, start a run from a timer and see the last complete circuit without an active scoring event. Keep a separate action to confirm a map manually.

Use one versioned public catalog for map identity, dimensions, image references, transitions and public spawn definitions. Wiki consumes only public data. Keep Organization corrections, assignments and live overlays behind authenticated APIs. Never publish private configuration to the shared catalog. Verify image sourcing and permitted use, coordinate offsets, missing interiors, disconnected areas and map versions. A missing image must leave a usable coordinate list. Load visible areas and appropriate zoom detail on demand. Share static assets across Organizations and redraw only changed overlays.

The atlas is crowdsourced. The game supplies exit records in `gw2` as groups of five numbers. The client reads the destination map ID and the tile on the current map. Each direction is observed independently. Two different accounts must agree within seven days before publication. A locally cached observation may never reach that quorum on a rarely visited map. Missing exits are unknown. MargoLab is a visual reference only.

**Evidence from the two supplied recordings.** The map arrives in an earlier initialization packet than `handheld_minimap.hero_localizations`. The latter contains name, level, profession, kind, weight type, respawn parameter and coordinate pairs, with no reliable NPC ID in these samples. Do not assume this parameter alone defines the effective timer. The samples are regression cases, not a guarantee of all engine versions.

| Target     | Map ID      | Known positions | Expected treatment                        |
| ---------- | ----------- | --------------- | ----------------------------------------- |
| Młody Smok | 3325 / 3327 | 5 / 3           | Regular hero, check individual positions. |
| Hipotermia | 3737 / 3738 | 11 / 14         | Event hero, one eligible map-wide check.  |

Read map changes and subsequent packets through the approved bridge. Clear prior state on a new map generation. Bind observations to the correct world and map ID. Reject stale initialization data. Validate coordinates, bounds and duplicates. Absence of the packet never deletes known spawns. Verify transitions from `gw2` and map geometry against the runtime before exposing a route. Use catalog data before entry, current game observations on the map and explicit Organization overrides. Show discrepancies instead of silently rewriting a route.

Use the engine packet locally immediately. Compare a canonical, order-insensitive set with a bounded local cache that survives reload. Batch only new or changed observations, deduplicate across clients, validate and corroborate before updating public data. Retry failed uploads without treating them as acknowledged. Avoid sending character identity, Organization state or travel history with catalog reports. No catalog request on an unchanged, cached entry. Separate public catalog reporting from private check updates.

### Game client performance and privacy

Separate three independent workloads.

1. **Guard credit** consumes existing authorized presence changes while an applicable window is active. It works with the panel closed. A casual passer-by can satisfy automatic rules under 33A, but earns no automatic subscription to notifications or position sharing. Provide a clear explanation of participation and existing location settings. Keep patrol actions and event controls optional.
2. **Spot checks** run only against relevant points on the current map. Index points on entry, skip unchanged positions and send batched changes when a point becomes checked or needs renewal. Keep visit, freshness and patrol state bounded by active contexts and expiry. Show partial data after a cache loss until observations resume. Render no hidden overlays.
3. **Precise positions** serve a visible, authorized Web detail view of that location. Viewing the event list, minimizing a tab or leaving the map should create no demand. Reference-count viewers per Organization, world and map across replicas. Begin extra updates on first demand, coalesce and rate-limit them, then stop on last unsubscribe, tab hide, disconnect, permission loss or lease expiry. Require sharing and participation. Never write a position history. Use normal presence if precise positions are unavailable.

On reconnect, load a fresh authorized snapshot before applying newer revisions. Indicate stale state and avoid replaying expired alerts. Closing a detached window releases only its own demand. Share subscriptions, keyed state and one visible clock across windows. Avoid broad React rerenders and per-frame filtering. Preserve existing settings and behavior on both userscript and browser extension installations.

## Implementation plan

### Values to validate before cutover

| Parameter                                                                                            | How to resolve it                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First-spawn fixed amount, online/on-map alternatives, qualification rules and early sign-up deadline | Show the assigned-before-kill default in manual mode. For automatic mode, confirm the proposed first-spawn default with the product owner. Cover both in the simulator. |
| Late-kill tolerance, check freshness and reconfirmation deadline                                     | Expose target settings with inherited defaults. Exercise both sides of each deadline. Preserve existing behavior for migrated events.                                   |
| Reconnect grace, precision update rate, viewer lease, local cache limits and batch size              | Measure fast map changes and many viewers. Fifteen seconds for reconnect is a candidate. Never extrapolate through prolonged loss.                                      |
| Visibility and finder evidence                                                                       | Validate level, distance, battle ownership and already-engaged targets using supported runtimes. Seeing an enemy fight or reporting first does not establish discovery. |
| Score persistence and reporting cost                                                                 | Choose the compact representation after replay, disk, query and recovery benchmarks. Record evidence and agreed thresholds before launch.                               |
| Art and geometry                                                                                     | Confirm the map image source, permitted use, floor relationships, coordinate transforms and fallback behavior before committing to the production renderer.             |

Deliver the following work in dependency order within **one coordinated release**. Update the [applicable ADRs](adr/README.md) with the adopted contracts. Keep a single writer per domain and use existing deployment units.

### 1. Capture the baseline and reproduce defects

Record requests, response bytes, SQL work, socket deliveries and client frame costs before changing the implementation. The existing audit found the following concrete problems. Query-hook counts alone cannot establish production traffic.

| Current location                                                                                                                                              | Correction and observable result                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Window summary](../apps/api/src/events/monitoring/event-summary.service.ts) and [aggregate](../apps/api/src/events/analytics/event-analytics.aggregates.ts)  | Merge overlapping active intervals per map before summing. The existing two-person, one-of-two-maps example stored 200% and displayed 100%. Both must give 50%.     |
| [Web detail](../apps/web/src/features/guild/events/event-detail.tsx) and [loot query](../apps/web/src/features/guild/events/hooks/queries/use-event-loots.ts) | Join by stable event target ID even before NPC binding. Scope loot to the event's world, target, time and visibility. Do not mix same-name targets.                 |
| [Target queries and bulk clear](../apps/web/src/features/guild/events/use-hero-detail.ts)                                                                     | Eliminate full-event reads for one profession or target. Replace one mutation per map with one scoped bulk command and one coherent refresh.                        |
| [Assignments](../apps/api/src/events/coordination/event-map-assignments.ts) and [status](../apps/web/src/features/guild/events/components/maps/map-status.ts) | Enforce capacity inside the locked transaction. Distinguish an unrelated visitor from the assigned Member's presence.                                               |
| [Window commands](../apps/api/src/events/respawn/event-respawn-commands.ts) and [timer writes](../apps/api/src/events/respawn/event-timers.port.ts)           | Separate reset, settlement and shared timer edits. Preserve real type, level and metadata. A stale close must never delete a newer timer.                           |
| [Kill recording](../apps/api/src/events/kills/event-hero-kill-recording.ts) and [point calculation](../apps/api/src/events/kills/event-kill-points.ts)        | Avoid repeated map and presence reads. A retry after commit must finish missing ranking, summary and delivery work exactly once.                                    |
| [Matching](../apps/api/src/events/kills/find-active-event-heroes-by-npc.ts) and [temporary timer binding](../apps/api/src/timers/timer-auto.repository.ts)    | Resolve all eligible events consistently, without selecting just one match or rebinding an established ID on a name collision.                                      |
| [Presence](../apps/api/src/events/monitoring/event-presence-tracking.ts) and [recalculation](../apps/api/src/events/kills/event-point-recalculation.ts)       | Remove reliance on map name and assignment history alone for automatic mode. A replay must reproduce the original eligible intervals, including the maximum cutoff. |

Keep working optimizations when measuring, including batched catalog reads, scoped caches and existing deduplication. Retain the consecutive name-save regression check. The initial focused baseline passed 27 API and 8 Web tests. Those results do not verify the new design.

### 2. Establish the data model and shared rules

Proposed logical ownership, subject to physical storage benchmarks:

- **Event and target.** Use stable internal IDs, nullable external NPC ID, full entered name, type, optional level, world and scoped catalog reference. A template copies configuration only. Store ordered groups, maps, points and route overrides by reference where possible. Retain historical target identity through renames and retirement.
- **Binding.** Allow planning and early assignments by full name. Prefer verified ID. Before binding, try the full name within the correct game version and world, using known type and level. Preserve unambiguous accent/case matching for existing events. Ask a manager to resolve ambiguous matches. Bind from trustworthy NPC evidence. An exact name alone never overwrites a conflicting known ID. A localization report is neither a kill nor an ID.
- **Window.** Give each window an ID, revision, effective bounds, policy revision, first-spawn flag and outcome. Link a source observation or timer when available. Scope reads and mutations by Organization, event and target. Use independent window identities even if targets share a timer. Version map membership when changes take effect mid-window.
- **Participation.** Keep assignment history, eligible active intervals, confirmation status, concurrent character/map counts and relevant evidence for each rule. Capture who was already present when a window opened. Merge across simultaneous sessions while retaining the distinct counts that scoring needs. Never double count a reconnect or an overlapping window for the same target.
- **Settlement.** Persist unique source facts, effective time, participation evidence, rule revision, points, corrections and a durable delivery obligation. Use a unique settlement per window across manual and automatic paths. Apply revisions explicitly. Derive rankings and summaries from durable records and make projections rebuildable. Protect recalculation from concurrent settlement and correction.
- **Periods.** Put each result in one weekly or monthly period using the configured timezone and effective settlement boundary. Test daylight-saving changes and windows crossing midnight. Avoid resetting by deleting results. Make late resolutions visible in the affected period.
- **Storage.** Keep one compact basis per settled window for exact supported recalculation. Reference shared immutable configuration revisions. Compare interval encodings before adding tables. Avoid repeated full roster, map and rule JSON in each participant record. Keep rapid position updates and non-scoring patrol progress ephemeral.

For map coverage, union eligible non-AFK observed intervals on each map, clipped to its active window. Divide their summed duration by summed eligible map duration. For two maps active one hour each the denominator is 120 map-minutes. Zero eligible duration is unknown. A Member's personal elapsed time uses the union across maps. Preserve the difference between occupancy, assigned duty and score. Round only at the presentation boundary where possible. Keep the existing last-matching-base and additive bonus rules, simulator, confirmation flow and manual corrections.

### 3. Replace contracts and delivery paths together

- **API.** Separate configuration, live coordination, settlement and reporting. Use a light index, overview counts, focused target detail, paginated ranking/history and drill-down reports. Fetch edit history on demand. Derive the world from the event. Scope timer data by both policies. Use set-based reads and writes for bulk operations, including gaps and first-window creation. Use Drizzle and inspect generated plans for expensive queries.
- **Commands.** Validate permissions, input, window identity and revision before side effects. Keep single-resource and batch idempotency keys Organization-scoped. Report conflicts with a refresh path. Commit accepted facts and durable work atomically. Use an outbox or equivalent durable replay for asynchronous projections and messages. Duplicate delivery must repair unfinished work without duplicate credit.
- **Gateway.** Extend the [presence contract](../packages/protocol/src/rabbit/events.ts) and [gateway owner](../apps/gateway/src/realtime/presence-store.ts) with trusted world, numeric map identity, character/session identity, AFK and ordering. Use internal Member/User identity for credit. Send bounded authorized snapshots and versioned changes. Re-sync on missing revisions. Avoid global invalidations per map or repeated kill and ranking refreshes.
- **Game and catalog.** Extend the existing game bridge and [typed packet](../packages/margonem/src/game-events/game-event.ts) with bounded validation. Keep [sight checks](../apps/game-client/src/utils/game/hero-sight.ts) consistent with [observed constraints](adr/0016-loot-and-kill-records.md). The regular hero radius of 12 tiles is an observed heuristic. Verify edge tiles, level limits and game variants before relying on it. Protect the game's callbacks, exceptions, request counts and frame time.
- **Consumers.** Move Web, Wiki, Game client, Discord, activity and affected clients to the new contracts together. Scope live queries by authorization and target. Keep the filtered list usable through missing background assets, connection loss, empty data and failed mutations. Show pending and stale states honestly.
- **Documentation.** Update [Events](../apps/docs/content/docs/events.mdx), [permissions](../apps/docs/content/docs/permissions.mdx), [timers](../apps/docs/content/docs/timers.mdx), [Discord](../apps/docs/content/docs/discord.mdx) and relevant settings and developer guides. Add one Polish “Co nowego” entry on the actual landing date covering affected surfaces. Keep public SDK release work separate if its contract changes.

## Measurements and release gates

Measure current and candidate implementations against the same seeded fixtures. Record versions, sample size, cold/warm runs, p50/p95, worst cases and a before/after delta. Agree on numeric limits from the baseline before accepting the design. Use these synthetic workloads to compare designs.

| Workload              | Targets | Members |                                                Duration |
| --------------------- | ------: | ------: | ------------------------------------------------------: |
| Small event           |       5 |      30 |                                                  7 days |
| Large event           |      20 |     150 |                                                 14 days |
| Recurring Titan watch |      15 |     200 |                                                 90 days |
| Frequent patrols      |      50 |     100 | Repeated map changes, concurrent windows and reconnects |

1. **Disk.** Compare current schema, normalized intervals and compact per-participant/window intervals. Measure PostgreSQL heap, indexes, TOAST, WAL, write amplification, bytes per window/Member/day, compaction peaks, backup and migration headroom. Measure Dragonfly memory, key count and expiry under churn. Choose the smallest design that reproduces scores and meets read/write budgets. Verify compaction by round-trip before removing transient data.
2. **API and Web.** Record SQL counts and plans, response bytes, requests, refetches, CPU, render counts, latency and fan-out on overview, target, bulk clear, settlement, period filters, CSV and analytics. Compare one versus forty maps. A single clear action issues one mutation. No per-map query loop on the hot path. Verify the same behavior on mobile.
3. **Game.** Measure normal play with Events idle, one and several detached windows, rapid movement, dense spawns, multiple Organizations, overlays on/off and reconnect. Record frame times, long tasks, allocations, heap growth, messages and bytes. Use `bun run render-metrics` for render evidence. An unchanged cached map produces no catalog upload. Zero viewers produce no extra precision feed. A regression felt during play blocks release.
4. **Reliability.** Interrupt after commit, before publication and during projection. Replay duplicate, late and reordered updates. Race two last-slot claims, handoff acceptances, manual/automatic settlement, stale reset versus timer replacement and duplicate first kills. Verify one result per window, all intended projections, and no lost data.
5. **Policy.** Exercise all nine capabilities, revocation mid-session, same map name on different worlds, hidden levels, nonparticipants, two Organizations sharing a User, concurrent events, private coordinates, public Wiki, CSV and Discord audiences. Verify lists, counts, detail, links, history and realtime delivery.
6. **Product.** Replay both packet scenarios using sanitized minimal fixtures. Test stale packets, missing data, AFK, duplicates, unknown IDs, instant first kills, advance assignments, delayed maintenance, maximum cutoff, missed kills, merged intervals, historical recalculation and permission-safe analytics. Compare UI dimensions, colors, borders and alignment with reference pages. Verify the Game client extension and userscript.
7. **Repository checks.** Apply `test-audit` to behavioral tests. Run affected workspace tests, lint, typechecks and contract checks. After HTTP changes run `bun run client:generate`, review generated OpenAPI and client diffs, and run `bun run client:check`. Run `bun run check:changed` before committing and complete remaining CI checks.

### Local verification

This is a development rehearsal. No production data was used and no deployment was performed.

- PostgreSQL 18.7 in an isolated disposable database. Restored a pre-change dump, applied the single Events migration on top of the Discord delivery migration in one transaction (57 ms locally) and compared the controls. Both shared timers survived. The two event windows matched their original authors and timestamps, including the unbound target. All 150 assignments and 150 history rows, 50,000 presence rows, 150 credit records (450 points, 300 in manual adjustments), 149 ranking rows (596 points, 149 in adjustments) and the one pending confirmation remained. All three existing targets retained assignment mode with no fixed first payout and no new late cutoff. The read-only role stayed read-only. A second dump and restore after new writes preserved those totals plus new map transitions, eligibility, an accepted handoff, window bounds, action history, interval evidence, peaks and a pending verification deadline. Verify equivalent controls per Organization on a protected copy before release.
- The storage comparison uses one simulated window per target per day, four intervals per Member and one additional high-churn sample. The compact column includes version, first-spawn flag, mode, simultaneous map count, per-Member peaks and integer interval triples. The normalized table has an indexed composite key. Values below include indexes and TOAST in bytes. Both directions of the multiset comparison after decoding returned zero differences. These are isolated evidence costs. They exclude the base kill, point, summary, revision, cache and backup costs.

| Sample          | Windows | Members per window | Intervals per Member |  Compact | Normalized |
| --------------- | ------: | -----------------: | -------------------: | -------: | ---------: |
| Small           |      35 |                 30 |                    4 |   122880 |     360448 |
| Large           |     280 |                150 |                    4 |  2793472 |   14467072 |
| Recurring       |    1350 |                200 |                    4 | 17965056 |   97812480 |
| Frequent checks |      50 |                100 |                   32 |  2375680 |   12607488 |

Compact evidence used 66–82% fewer bytes than indexed interval rows in these samples. Logged tables of the same size produced the following results with PostgreSQL `EXPLAIN (ANALYZE, WAL, TIMING OFF)`. Each trial inserted from the same materialized input. The compact query builds the JSON in PostgreSQL. The API builds it before insertion, so the timings measure the synthetic conversion and write together.

| Sample          | Compact WAL bytes | Normalized WAL bytes | Compact ms | Normalized ms | Compact bytes per Member per window |
| --------------- | ----------------: | -------------------: | ---------: | ------------: | ----------------------------------: |
| Small           |             78974 |               613364 |       5.65 |          2.99 |                               117.0 |
| Large           |           2727943 |             26208902 |     211.73 |        114.42 |                                66.5 |
| Recurring       |          17484115 |            170972030 |    1417.99 |        784.57 |                                66.5 |
| Frequent checks |           2352540 |             23647382 |     185.29 |        106.74 |                               475.1 |

Dragonfly v2.1.0 with two threads ran the gateway patrol script across 20 targets and 40 maps each, with three checkpoints per map and 150 rotating observer IDs. After each of four full passes the instance reported 820 keys and 1,353,072 bytes, up from 565,392 bytes at baseline. Adding 20 runners, viewers and positions raised the count to 880. After 3.8 seconds none of the 20 position keys remained readable. All 20 viewer keys were gone at 6.3 seconds. This checks expiration and repeated writes to the same routes. It excludes socket delivery and long-running churn across new windows.

The scoped loot list and analytics match visible target IDs and count a loot once per target and once overall. Fixtures cover multiple snapshots of the same NPC, a different level sharing its name, hidden targets, another world, another Organization, archived loot, time boundaries and cursor pagination.

The uncached map service used five SQL statements in each of 31 calls per scenario with a 20-target draft and no assignments in PGlite. Times below are in milliseconds. Bytes are uncompressed JSON. The first call is separate from the 30 repeated calls. These values exclude authentication, network and rendering.

| Maps per target | Scope |  Bytes | First |  p50 |  p95 | Worst repeated |
| --------------: | ----- | -----: | ----: | ---: | ---: | -------------: |
|               1 | All   |  16948 |  5.13 | 1.84 | 4.72 |           5.15 |
|               1 | One   |    902 |  0.90 | 0.55 | 0.82 |           0.99 |
|              40 | All   | 252168 |  4.35 | 2.98 | 5.16 |          11.52 |
|              40 | One   |  12663 |  0.69 | 0.63 | 0.79 |           0.85 |

Compared with main at `3aa440513`, the local userscript grew from 716.9 to 741.1 KiB gzip (+3.38%). The Chrome and Firefox builds each measured about 3.08 MB. Three render measurements matched main for chat (45), global chat (24), notifications (51) and timer ticks (121). The synthetic runtime suite passed 10 scenarios on each revision. Movement p95 in milliseconds on NI / SI was 0.0098 / 0.0108 on main and 0.0095 / 0.0105 on the branch. With 50 players it was 0.0065 / 0.0065 versus 0.0066 / 0.0069. In the crowded case it was 0.0778 / 0.0730 versus 0.0766 / 0.0772. Small differences in a single replay do not establish an FPS change.

In isolated Chromium at 390 and 1210 CSS pixels the atlas supported keyboard navigation, selection and fallback after a failed image without horizontal overflow. The schematic overview uses reported transitions. Exact global coordinates are unavailable. Routes persist separately per device and surface. The freshness setting accepts 1–60 minutes. Optional precise positions expire independently of ordinary presence. See [Game client performance](adr/0011-game-client-performance-budget.md).

Organization templates copy ordered groups, maps and overrides. Managers can select several open windows for an immediate scoring update. The reports include window history, coordination and hourly breakdowns. Earlier records without sufficient evidence stay unknown. First-spawn online checks use Activity history. Fight matching requires verified ownership. Finder credit requires explicit confirmation when the game cannot prove who found the monster. Grouped Discord boards fall back to private actions if audience verification fails.

#### Review against the acceptance cases

- Tests cover overlapping characters, map additions and retirement inside a window, late kills, duplicate and reordered presence, a repeated first-spawn claim, replay with corrections and rollbacks when settlement fails. Cleanup retains unresolved intervals and raw records still needed by older kills without compact evidence.
- The Web list requests active event statistics in one HTTP call. Three grouped queries compute coverage, distinct assignees and the caller’s lifetime place after target filtering. Neither the shared event cache nor default Game client queries include personalized statistics.
- The initial first-spawn option uses a fixed award and eligibility or the normal scoring rules. An independent advanced first-spawn rulebook remains open. Map changes use actual membership intervals. A retired map cannot be reactivated during an open or unresolved window. The public atlas represents interiors as connected maps and has no verified floor hierarchy.

#### Remaining release checks

- Rehearse on a protected representative copy and reconcile per Organization. Measure sustained settlement and compaction, backup headroom, cache churn, recovery and delivery lag. Exercise live concurrent claims, disconnects, failover and replay at the cutover boundary.
- Verify NI and SI sight edges, eligibility, actual frame cost, memory and traffic with overlays, several detached windows and multiple Organizations. Check the complete signed-in workflow on mobile and desktop, including image availability and use rights.
- Verify the real Discord channel audience and permissions before enabling grouped delivery. Repeat the load tests with deployed services and production-like data for reports, exports, ranking, bulk operations and socket fan-out. Complete the CI and cutover checks below.

## Migration and cutover

One deployment replaces the old API, SQL representation and event UI. Preserve durable user data and settings. Do not ship parallel legacy handlers, fallback writers or duplicate databases. Coordinate changes to deployed HTTP, RabbitMQ, WebSocket and generated consumers even though old Events API compatibility is waived.

1. Inventory callers, queued work, active sessions, open windows and every dependent table. Rehearse on a representative protected copy. Verify a consistent backup and restore, time the migration and record per-Organization counts and control totals. Identify old clients and in-flight messages before cutover.
2. Map existing events, targets with and without NPC IDs, temporary timers, ordered locations, assignments, pins, rules, scores, pending confirmations, kills, gaps, manual corrections and histories. Preserve identifiers or remap every reference deterministically. Translate existing rights into equivalent grants without silently expanding authority. Keep historical outcomes and active policy semantics in the new model.
3. Quiesce writes or durably queue incoming facts at a known boundary. Drain existing consumers and account for outstanding messages. Preserve event times, open sessions and active credit across the boundary. Never acknowledge an observation that cannot be replayed. Keep Margonem playable during the maintenance window.
4. Run the rehearsed migration and reconcile relationships, per-Member results, counts, open windows, assignments and timer bounds. Recompute only provable statistics. Mark historical evidence gaps. Historical scores must match exactly. Block cutover on mismatches.
5. Activate the matching Activity service before the API that queries its history. Activate the remaining backend, gateway, workers, Web, Game client builds, Wiki and Discord together. Invalidate incompatible caches. Prompt stale clients to update or reload explicitly. Preserve local settings. Resume ingestion, replay queued facts once, verify late first kills, live maps and payouts, then monitor errors, lag, volume and latency.
6. If verification fails, stop new writes at a known boundary, preserve all accepted post-cutover facts and restore the rehearsed data state and immutable prior artifacts. Reconcile and replay deltas before resuming. Require a proven recovery path for new-format facts before launch. Remove temporary migration scaffolding after reconciliation. Retain normal versioned migration history.

## Future work

These items remain outside the coordinated release. Keep them discoverable without adding storage or services solely for future use.

### Patrol scoring

Reward efficient searching even when a fast runner spends little time on each map. Consider unique checked spots, completed maps, full circuits, team contribution, verified discovery, revisiting neglected areas and regularity within a window. Decision 38 includes verified discovery in the general rule engine for this release. Prevent duplicate rewards when combining rules.

Before enabling points, define minimum evidence, how freshness renews eligibility, how several Members share one completion and how manual checks differ from observed ones. Test repeated boundary crossings, multiboxing, stale packets, duplicate reports and partial circuits. Decide which compact facts can support replay and measure their cost. Never award historical patrol points from incomplete temporary data.

### Other deferred proposals

| Item                           | Revisit when                                                           | Intended outcome                                                                                                                                                                       |
| ------------------------------ | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PvP and expiring points        | Verified Battlelog linkage, match eligibility and abuse controls exist | Award qualifying fights on a target map once. Support configurable expiry such as seven days, independently of weekly/monthly ranking periods. Keep an audit trail.                    |
| Tactical map tools (60B)       | Live map authorization and performance are proven                      | Temporary leader markers, “Sprawdź tutaj”, “Potrzebna osoba”, specific spawn pings and corresponding in-game indicators. Include expiry, dismissal, rate limits and permission checks. |
| Suggested patrol routes        | Reliable exits, floors and freshness data exist                        | Suggest the next useful check and route order. Keep the manual order editable.                                                                                                         |
| Cross-event ranking            | Comparable definitions and normalization are agreed                    | Compare effort and confirmed fights across events without treating unlike point scales as equal.                                                                                       |
| Further end-of-event reporting | Leaders identify gaps after using the analytical report                | Consider richer personal summaries and publishing selected results to Discord. Keep the analytical tables and drill-downs as the primary experience.                                   |
| Portable template exchange     | Sharing beyond Organization templates becomes necessary                | Consider validated configuration-only JSON import/export without private history.                                                                                                      |

Excluded by design: automated maintenance detection, a special scoring exception for later short windows, a separate per-Titan role system, routine Discord direct messages, retained player movement trails and a permanent legacy Events API.
