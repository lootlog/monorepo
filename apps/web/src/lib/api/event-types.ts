import type {
  EventListItemResponseDto,
  EventMapsResponseDto,
  EventMapsResponseDtoHeroNpcsItemMapsItemAssignedMembersItemRolesItem,
  EventTimerResponseDto,
  EventOverviewResponseDtoHeroNpcsItem,
  EventRankingEntryResponseDto,
  EventAnalyticsApiResponseDto,
  KillTimelineMapResponseDto,
  KillTimelineMapResponseDtoAssignmentsItem,
  KillTimelineMapResponseDtoGapsItem,
  MemberSummary,
} from "@lootlog/client/main";

type MemberRole =
  EventMapsResponseDtoHeroNpcsItemMapsItemAssignedMembersItemRolesItem;

export type Member = {
  id: number;
  name: string;
  avatar?: string | null;
  userId: string;
  reconfirmBy?: string | null;
  roles?: MemberRole[];
};

export type EventMap = {
  spotOverrides?: number[][] | null;
  id: string;
  mapId: number;
  mapName: string;
  locationId: string | null;
  assignedMembers: Member[];
  reliefRequests?: EventMapsResponseDto["heroNpcs"][number]["maps"][number]["reliefRequests"];
};

export type EventMapLocation = {
  id: string;
  name: string;
  order: number;
  maps: EventMap[];
};

export type EventHeroNpc = EventOverviewResponseDtoHeroNpcsItem & {
  locations?: EventMapLocation[];
  maps?: EventMap[];
};

export type Event = Omit<EventListItemResponseDto, "heroNpcs"> & {
  heroNpcs: EventHeroNpc[];
};

export type EventRanking = EventRankingEntryResponseDto;

export type EventTimer = EventTimerResponseDto;

export type EventMapsResponse = Omit<EventMapsResponseDto, "heroNpcs"> & {
  heroNpcs: EventHeroNpc[];
};

export type EventAnalyticsLeader = {
  member: MemberSummary;
  primaryValue: number;
  secondaryValue?: number | null;
};

export type EventAnalyticsLeaderResult = {
  winner: EventAnalyticsLeader | null;
  candidateCount: number;
  tiedWinnerCount: number;
};

export type EventAnalytics = EventAnalyticsApiResponseDto;

export type MapAssignment = KillTimelineMapResponseDtoAssignmentsItem;

export type MapGap = KillTimelineMapResponseDtoGapsItem;

export type MapTimelineData = KillTimelineMapResponseDto;
