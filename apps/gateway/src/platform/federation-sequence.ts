export class FederationSequence {
  private contiguous: number | undefined;
  private readonly ahead = new Set<number>();
  private readonly deadlines = new Map<number, number>();
  private highest = 0;

  constructor(private readonly reorderWindowMs: number) {}

  resume(published: number, now: number): "intact" | "pending" | "lost" {
    if (this.contiguous === undefined) {
      this.rebase(published);

      return "intact";
    }

    if (published < this.contiguous) {
      this.rebase(published);

      return "lost";
    }

    this.require(published, now);

    return this.deadlines.size === 0 ? "intact" : "pending";
  }

  observe(sequence: number, now: number): boolean {
    if (this.contiguous === undefined || sequence <= this.contiguous)
      return false;

    if (sequence === this.contiguous + 1) {
      this.contiguous = sequence;

      while (this.ahead.delete(this.contiguous + 1)) this.contiguous++;
    } else {
      this.ahead.add(sequence);
      this.require(sequence, now);
    }

    if (!this.deadlines.size) return false;

    for (const required of this.deadlines.keys()) {
      if (required > this.contiguous) return false;
      this.deadlines.delete(required);
    }

    return true;
  }

  expired(now: number): boolean {
    const deadline = this.deadlines.values().next().value;

    if (deadline === undefined || now < deadline) return false;
    this.rebase(this.highest);

    return true;
  }

  private require(sequence: number, now: number): void {
    if (sequence <= this.highest || sequence <= (this.contiguous ?? 0)) return;
    this.highest = sequence;
    this.deadlines.set(sequence, now + this.reorderWindowMs);
  }

  private rebase(sequence: number): void {
    this.contiguous = sequence;
    this.ahead.clear();
    this.highest = sequence;
    this.deadlines.clear();
  }
}
