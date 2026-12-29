import type {
  PartyReadyRoomParticipant,
  PartyReadyRoomProjectionBase,
  PartyReadyRoomStatus,
} from "@lootlog/schema/party-ready-room";

export interface ReadyRoomAggregate extends Omit<
  PartyReadyRoomProjectionBase,
  "status" | "volunteers"
> {
  status: PartyReadyRoomStatus;
  participants: Record<string, PartyReadyRoomParticipant>;
}
