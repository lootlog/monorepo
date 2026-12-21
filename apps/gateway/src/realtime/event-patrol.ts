import { admitWithinWindow } from "./command-admission.js";
import { isGuardLevelEligible } from "@lootlog/domain/event-hero-visibility";
import { canReadNpcFeatureSource } from "@lootlog/domain/npc-permissions";
import { getNpcTypeRoutingTier } from "@lootlog/schema/npc-routing";
import { Capability } from "@lootlog/schema/permissions";
import {
  PatrolSnapshot,
  EVENT_PATROL_FRESH_MS,
  patrolFreshMs,
  PRESENCE_EXPIRY_MS,
  type PatrolRequest,
} from "@lootlog/protocol/realtime";
import { Effect, Schema } from "effect";
import type { CommandRoutes } from "./command-routes.js";
import { consumePingRateLimit, type PingScriptStore } from "./ping-routing.js";
import {
  canReadEventTarget,
  canReadPreciseLocation,
  hasPermission,
} from "./subscription-policy.js";
import {
  OrganizationAccessDenied,
  RealtimeDependencyError,
  storeCall,
} from "./realtime-errors.js";
import type { SessionData } from "./session.js";

const MERGE_PATROL = `
local stamp = redis.call('TIME')
local now = tonumber(stamp[1]) * 1000 + math.floor(tonumber(stamp[2]) / 1000)
local who = ARGV[1]
local name = ARGV[2]
local action = ARGV[3]
local input = cjson.decode(ARGV[5])
local fresh = input.fresh
local map = tostring(input.mapId)
local route = input.route
local result = {}
local completed = false
local function write(key,field,kind,point)
  if redis.call('HLEN',key)<128 or redis.call('HEXISTS',key,field)==1 then
    local record={userId=who,name=name,at=now,kind=kind,point=point}
    if kind=='runner' then record.session=input.session end
    redis.call('HSET',key,field,cjson.encode(record))
    redis.call('PEXPIRE',key,kind=='runner' and ${EVENT_PATROL_FRESH_MS} or 3600000)
  end
end
if action=='run' then write(KEYS[2],who,'runner') end
if action=='stop' then
 local runner=redis.call('HGET',KEYS[2],who)
 if runner and cjson.decode(runner).session==input.session then redis.call('HDEL',KEYS[2],who) end
 redis.call('HDEL',KEYS[5],input.session)
end
if action=='manual' then write(KEYS[1],'manual','manual') end
if action=='observe' or action=='visit' then write(KEYS[1],'visit','visit') end
if action=='observe' then
 if ARGV[4]=='EVENT_HERO' then write(KEYS[1],'map','map'); completed=true
 else
   local required=input.required
   for i=6,#ARGV do write(KEYS[1],ARGV[i],'point',tonumber(ARGV[i])) end
   local complete=#required>0 and #ARGV>=6
   for _,point in ipairs(required) do
     local seen=redis.call('HGET',KEYS[1],tostring(point))
     if not seen or now-cjson.decode(seen).at>=fresh then complete=false; break end
   end
   if complete then write(KEYS[1],'complete','complete'); completed=true end
 end
end
local records={}
for i=1,2 do
 local entries=redis.call('HGETALL',KEYS[i])
 for j=1,#entries,2 do
  local record=cjson.decode(entries[j+1])
  local age=now-record.at
  local history=record.kind=='visit' or record.kind=='complete'
  local lifetime=i==2 and ${EVENT_PATROL_FRESH_MS} or 3600000
  if age>=lifetime then redis.call('HDEL',KEYS[i],entries[j])
  elseif i==2 then
    if input.session and entries[j]==who and record.session==input.session then
      if input.renew and age>=${EVENT_PATROL_FRESH_MS / 2} then
        write(KEYS[2],who,'runner')
        record.at=now
        record.name=name
      end
      record.owned=true
    end
    record.session=nil
    table.insert(records,cjson.encode(record))
  elseif history or age<fresh then table.insert(records,entries[j+1]) end
 end
end
if #route>0 then
 local visits={}
 local signature=table.concat(route,',')
 local same=redis.call('HGET',KEYS[3],'route')==signature
 local last=same and tonumber(redis.call('HGET',KEYS[3],'at')) or 0
 local all=completed
 for _,id in ipairs(route) do
   local tile=tostring(id)
   if tile==map and (action=='observe' or action=='visit') and (redis.call('HLEN',KEYS[3])<260 or redis.call('HEXISTS',KEYS[3],tile)==1) then
     redis.call('HSET',KEYS[3],tile,now)
     if completed then redis.call('HSET',KEYS[3],'full:'..tile,now) end
     redis.call('EXPIRE',KEYS[3],3600)
   end
   local visit=tonumber(redis.call('HGET',KEYS[3],tile))
   local full=tonumber(redis.call('HGET',KEYS[3],'full:'..tile))
   if visit and now-visit<3600000 then
     local seen={mapId=id,at=visit}
     if full and now-full<3600000 then seen.checkedAt=full end
     table.insert(visits,cjson.encode(seen))
   end
   if not full or full<=last or now-full>=fresh then all=false end
 end
 if all then last=now; redis.call('HSET',KEYS[3],'route',signature,'at',now) end
 if last>0 and now-last<3600000 then table.insert(result,'"circuitAt":'..string.format('%.0f',last)) end
 table.insert(result,'"visits":['..table.concat(visits,',')..']')
end
if input.tracking then
 redis.call('ZREMRANGEBYSCORE',KEYS[4],'-inf',now)
 if input.viewer then
   if input.watch then
     redis.call('ZADD',KEYS[4],now+5500,input.viewer)
     redis.call('PEXPIRE',KEYS[4],5500)
   else redis.call('ZREM',KEYS[4],input.viewer) end
 end
 local last=redis.call('ZREVRANGE',KEYS[4],0,0,'WITHSCORES')
 if #last==0 then
   redis.call('DEL',KEYS[5])
 elseif input.watch then
   local positions={}
   local entries=redis.call('HGETALL',KEYS[5])
   for j=1,#entries,2 do
     local point=cjson.decode(entries[j+1])
     local runner=redis.call('HGET',KEYS[2],point.userId)
     if now-point.at>=3200 or not runner or cjson.decode(runner).session~=entries[j] then redis.call('HDEL',KEYS[5],entries[j])
     else table.insert(positions,cjson.encode({sessionId=entries[j],x=point.x,y=point.y})) end
   end
   table.insert(result,'"positions":['..table.concat(positions,',')..']')
 elseif input.session then
   local run=redis.call('HGET',KEYS[2],who)
   if run and cjson.decode(run).session==input.session then
     table.insert(result,'"demandUntil":'..last[2])
     if input.position then
       local previous=redis.call('HGET',KEYS[5],input.session)
       if (previous and now-cjson.decode(previous).at>=800) or (not previous and redis.call('HLEN',KEYS[5])<128) then
         redis.call('HSET',KEYS[5],input.session,cjson.encode({userId=who,x=input.position.x,y=input.position.y,at=now}))
         redis.call('PEXPIRE',KEYS[5],3200)
       end
     end
   end
 end
end
table.insert(result,'"at":'..string.format('%.0f',now))
table.insert(result,'"records":['..table.concat(records,',')..']')
return '{'..table.concat(result,',')..'}'
`;

const decode = Schema.decodeUnknownSync(Schema.fromJsonString(PatrolSnapshot));

type Request = typeof PatrolRequest.Type;

function readable(session: SessionData, input: Request) {
  const { organizationId, npcLevel, npcType } = input;

  const membership = session.guilds.find(
    (row) => row.guild.id === organizationId,
  );

  if (
    !membership ||
    session.apiKeyAccess ||
    !hasPermission(
      session,
      organizationId,
      Capability.LOOTLOG_ONLINE_PLAYERS_READ,
    ) ||
    !canReadPreciseLocation(session, organizationId)
  )
    return false;

  if (input.target) return canReadEventTarget(session, membership, npcLevel);

  return (
    hasPermission(session, organizationId, Capability.ADMIN) ||
    canReadNpcFeatureSource(membership.roles, "timers", {
      tier: getNpcTypeRoutingTier(npcType),
      npcLevel,
    })
  );
}

function validSource(session: SessionData, input: Request) {
  if (session.closing || !readable(session, input)) return false;

  if (
    input.viewer &&
    (input.action !== "snapshot" ||
      session.platform !== "web-app" ||
      !input.target)
  )
    return false;

  if (
    input.position &&
    (!input.target ||
      input.action !== "snapshot" ||
      session.platform !== "game")
  )
    return false;

  return true;
}

function canRenewPatrol(session: SessionData, input: Request) {
  const presence = session.presence;

  return (
    session.platform === "game" &&
    !!presence?.character &&
    !presence.isAfk &&
    presence.location?.mapId === input.mapId &&
    hasPermission(
      session,
      input.organizationId,
      Capability.LOOTLOG_EVENTS_WRITE,
    )
  );
}

function allowed(session: SessionData, input: Request) {
  if (!validSource(session, input)) return false;
  const { organizationId, action, npcLevel, npcType } = input;
  const presence = session.presence;
  const character = presence?.character;

  if (
    session.platform === "game" &&
    (!presence ||
      !character ||
      character.world !== input.world ||
      !presence.organizationIds.includes(organizationId) ||
      Date.now() - presence.lastSeen >= PRESENCE_EXPIRY_MS)
  )
    return false;

  if (action === "snapshot" && !input.position) return true;

  if (action === "stop")
    return (
      session.platform === "game" &&
      hasPermission(session, organizationId, Capability.LOOTLOG_EVENTS_WRITE)
    );

  if (!canRenewPatrol(session, input) || !character) return false;

  return (
    action !== "observe" ||
    isGuardLevelEligible(
      { npcLvl: npcLevel, npcType },
      character.lvl,
      presence?.location?.dropDestroyLevel,
    )
  );
}

export const releasePatrolLeases = (session: SessionData) => {
  const leases = session.patrolLeases;

  if (!leases) return Effect.void;
  const releases = Array.from(leases.values(), (item) => item.release);
  leases.clear();

  return Effect.all(releases, { concurrency: 4, discard: true });
};

function trackPatrolLease(
  redis: PingScriptStore,
  session: SessionData,
  key: string,
  leaseId: string,
  watch: boolean,
  kind: "viewer" | "sender",
) {
  const leases = (session.patrolLeases ??= new Map());
  const id = key + ":" + leaseId;

  if (!watch) {
    leases.delete(id);

    return true;
  }

  const now = Date.now();

  for (const [name, item] of leases) if (item.until <= now) leases.delete(name);

  if (leases.size >= 8 && !leases.has(id)) return false;

  const release = storeCall("event.patrol.release", async () => {
    if (kind === "sender") {
      await redis.command.eval(
        "return redis.call('HDEL',KEYS[1],ARGV[1])",
        1,
        key + ":positions",
        leaseId,
      );

      return;
    }

    await redis.command.eval(
      "redis.call('ZREM',KEYS[1],ARGV[1]); if redis.call('ZCARD',KEYS[1])==0 then redis.call('DEL',KEYS[2]) end; return 1",
      2,
      key + ":viewers",
      key + ":positions",
      leaseId,
    );
  }).pipe(Effect.ignore);

  leases.set(id, { until: now + 6000, release });

  return true;
}

function trackRequest(
  redis: PingScriptStore,
  session: SessionData,
  area: string,
  viewer: string | undefined,
  input: Request,
) {
  if (
    viewer &&
    input.viewer &&
    !trackPatrolLease(
      redis,
      session,
      area,
      viewer,
      input.viewer.watch,
      "viewer",
    )
  )
    return false;

  if (
    input.position &&
    session.presence &&
    !trackPatrolLease(
      redis,
      session,
      area,
      session.presence.sessionId,
      true,
      "sender",
    )
  )
    return false;

  return true;
}

const PATROL_RATE_WINDOW_MS = 10_000;

const GAME_PATROL_LIMIT = { perSession: 64, perUser: 320 };

const WEB_PATROL_LIMIT = { perSession: 40, perUser: 80 };

function admitPatrol(redis: PingScriptStore, session: SessionData) {
  const limits =
    session.platform === "game" ? GAME_PATROL_LIMIT : WEB_PATROL_LIMIT;

  const local = admitWithinWindow(
    (session.patrolRequestsSentAt ??= []),
    limits.perSession,
    performance.now(),
    PATROL_RATE_WINDOW_MS,
  );

  if (!local.admitted) return Effect.succeed(false);

  return consumePingRateLimit(redis, "event.patrol", {
    key: `event-patrol:limit:${session.platform}:${session.userId}`,
    windowMs: PATROL_RATE_WINDOW_MS,
    limit: limits.perUser,
    pingId: crypto.randomUUID(),
  }).pipe(Effect.map((result) => result?.[0] === 1));
}

export const createPatrolRoute = (
  redis: PingScriptStore,
): CommandRoutes["event.patrol"] => ({
  joined: true,
  run: (socket, input) =>
    Effect.gen(function* () {
      const session = socket.data;
      const name = session.presence?.character?.name;

      if (!allowed(session, input))
        return yield* new OrganizationAccessDenied();

      if (!(yield* admitPatrol(redis, session)))
        return yield* new RealtimeDependencyError({
          operation: "event.patrol",
          cause: "Busy",
        });

      if (!allowed(session, input))
        return yield* new OrganizationAccessDenied();

      const context = JSON.stringify([
        input.organizationId,
        input.world,
        input.target?.eventId,
        input.target?.heroId,
        input.npcName,
        input.npcLevel,
        input.npcType,
        input.cycle,
      ]);

      const key = `event-patrol:{${encodeURIComponent(context)}}`;

      const area = key + ":map:" + input.mapId;

      const viewer =
        input.viewer && session.connectionId + ":" + input.viewer.id;

      if (!trackRequest(redis, session, area, viewer, input))
        return yield* new OrganizationAccessDenied();

      const metadata = {
        fresh: patrolFreshMs(input.freshMinutes),
        required: input.required ?? [],
        route:
          input.route &&
          (input.action !== "observe" || input.route.includes(input.mapId))
            ? Array.from(new Set(input.route)).sort((a, b) => a - b)
            : [],
        tracking: !!input.target,
        renew:
          input.action === "snapshot"
            ? canRenewPatrol(session, input)
            : input.action !== "stop",
        mapId: input.mapId,
        session: session.presence?.sessionId,
        viewer,
        watch: input.viewer?.watch,
        position: input.position,
      };

      const result = yield* storeCall("event.patrol", async () =>
        decode(
          await redis.command.eval(
            MERGE_PATROL,
            5,
            area,
            key + ":runners",
            key + ":circuit",
            area + ":viewers",
            area + ":positions",
            session.userId,
            name ?? "",
            input.action,
            input.npcType,
            JSON.stringify(metadata),
            ...input.points,
          ),
        ),
      );

      if (!allowed(session, input))
        return yield* new OrganizationAccessDenied();

      return result;
    }),
});
