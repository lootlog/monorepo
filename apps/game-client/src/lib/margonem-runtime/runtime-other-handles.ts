import type { OtherHandle } from "@lootlog/margonem/others";

type ResolveHandle = (id: string) => OtherHandle | undefined;

class RuntimeOtherHandleRegistry {
  private handlesById: Record<string, OtherHandle> = {};

  private readonly pendingIds = new Set<string>();
  private resolveHandle: ResolveHandle | null = null;

  replace(
    handlesById: Readonly<Record<string, OtherHandle>>,
    pending?: { ids: readonly string[]; resolve: ResolveHandle },
  ): void {
    this.handlesById = Object.isFrozen(handlesById)
      ? handlesById
      : { ...handlesById };
    this.pendingIds.clear();
    this.resolveHandle = null;
    this.addPending(pending);
  }

  applyBatch(batch: {
    removeIds?: readonly string[];
    upserts?: Readonly<Record<string, OtherHandle>>;
    pending?: { ids: readonly string[]; resolve: ResolveHandle };
  }): void {
    for (const id of batch.removeIds ?? []) {
      this.pendingIds.delete(id);

      if (!(id in this.handlesById)) continue;
      delete this.writableHandles()[id];
    }

    for (const [id, handle] of Object.entries(batch.upserts ?? {})) {
      this.pendingIds.delete(id);

      if (this.handlesById[id] === handle) continue;
      this.writableHandles()[id] = handle;
    }

    this.addPending(batch.pending);
  }

  get(id: string): OtherHandle | undefined {
    if (this.pendingIds.has(id)) this.resolvePending(id);

    return this.handlesById[id];
  }

  getAll(): Readonly<Record<string, OtherHandle>> {
    for (const id of this.pendingIds) this.resolvePending(id);

    return Object.freeze(this.handlesById);
  }

  clear(): void {
    this.handlesById = {};
    this.pendingIds.clear();
    this.resolveHandle = null;
  }

  private writableHandles() {
    if (Object.isFrozen(this.handlesById))
      this.handlesById = { ...this.handlesById };

    return this.handlesById;
  }

  private addPending(
    pending: { ids: readonly string[]; resolve: ResolveHandle } | undefined,
  ): void {
    if (!pending || pending.ids.length === 0) return;

    this.resolveHandle = pending.resolve;

    for (const id of pending.ids) {
      if (!(id in this.handlesById)) this.pendingIds.add(id);
    }
  }

  private resolvePending(id: string): void {
    const resolve = this.resolveHandle;

    if (!resolve) return;

    try {
      const handle = resolve(id);

      if (!handle) return;
      this.writableHandles()[id] = handle;
      this.pendingIds.delete(id);
    } catch {}
  }
}

export const runtimeOtherHandles = new RuntimeOtherHandleRegistry();
