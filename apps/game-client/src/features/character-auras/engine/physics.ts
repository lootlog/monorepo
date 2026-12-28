export class Spring {
  x: number;
  y: number;
  vx = 0;
  vy = 0;

  constructor(
    x: number,
    y: number,
    private readonly stiffness = 40,
    private readonly damping = 7,
  ) {
    this.x = x;
    this.y = y;
  }

  step(tx: number, ty: number, dt: number): void {
    this.vx += ((tx - this.x) * this.stiffness - this.vx * this.damping) * dt;
    this.vy += ((ty - this.y) * this.stiffness - this.vy * this.damping) * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  snap(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
  }
}

export class TrailingSprings {
  readonly offsets: readonly Spring[];
  private last?: { x: number; y: number };

  constructor(stiffness: readonly number[]) {
    this.offsets = stiffness.map(
      (k) => new Spring(0, 0, k, 1.15 * Math.sqrt(k)),
    );
  }

  step(
    anchor: { x: number; y: number },
    dt: number,
    teleported: boolean,
  ): void {
    const last = this.last;
    this.last = anchor;

    if (!last || teleported) {
      for (const offset of this.offsets) offset.snap(0, 0);

      return;
    }

    const dx = anchor.x - last.x;
    const dy = anchor.y - last.y;

    for (const offset of this.offsets) {
      offset.x -= dx;
      offset.y -= dy;
      offset.step(0, 0, dt);
    }
  }
}
