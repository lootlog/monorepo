export class ActivePartyGatheringError extends Error {
  constructor(readonly notificationId: string) {
    super("An active party gathering already exists");
    this.name = "ActivePartyGatheringError";
  }
}
