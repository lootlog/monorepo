import { TAU } from "./math";
import type { AuraPlacement } from "./placement";

const BACK_ANGLE = {
  down: 0,
  left: Math.PI / 2,
  right: -Math.PI / 2,
  up: Math.PI,
};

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

class TrailingSpring extends Spring {
  angle = 0;
  side = 0;
  profile = 0;
  back = 0;
  stride = 0;
  turn = 0;
  lagX = 0;
  lagY = 0;
  private readonly response: number;

  constructor(k: number, angle = 0) {
    const frequency = Math.sqrt(k);
    super(0, 0, k, 1.15 * frequency);
    this.response = frequency * 1.6;
    this.orient(angle, angle);
  }

  private orient(angle: number, target: number) {
    this.angle = angle;
    this.side = Math.sin(angle);
    this.profile = Math.abs(this.side);
    this.back = Math.max(0, -Math.cos(angle));
    this.turn = Math.sin(target - angle);
    this.lagX = Math.tanh(this.x / 16);
    this.lagY = Math.tanh(this.y / 17);
  }

  reset(angle: number) {
    this.snap(0, 0);
    this.stride = 0;
    this.orient(angle, angle);
  }

  follow(dx: number, dy: number, angle: number, stride: number, dt: number) {
    this.x -= dx;
    this.y -= dy;
    this.step(0, 0, dt);

    const turn = angle - this.angle;
    const response = 1 - Math.exp(-this.response * dt);
    this.orient(
      Math.abs(turn) < 0.01 ? angle : this.angle + turn * response,
      angle,
    );
    this.stride += (stride - this.stride) * response;
  }
}

const AT_REST = {
  down: new TrailingSpring(0, BACK_ANGLE.down),
  left: new TrailingSpring(0, BACK_ANGLE.left),
  right: new TrailingSpring(0, BACK_ANGLE.right),
  up: new TrailingSpring(0, BACK_ANGLE.up),
};

export function restingPose(facing: AuraPlacement["facing"]) {
  return AT_REST[facing ?? "down"];
}

export class TrailingSprings {
  readonly offsets: readonly TrailingSpring[];
  private last?: { x: number; y: number };

  constructor(stiffness: readonly number[]) {
    this.offsets = stiffness.map((k) => new TrailingSpring(k));
  }

  step(
    anchor: { x: number; y: number },
    dt: number,
    teleported: boolean,
    facing: AuraPlacement["facing"] = "down",
  ): void {
    const last = this.last;
    this.last = anchor;
    const angle = BACK_ANGLE[facing];

    if (!last || teleported) {
      for (const offset of this.offsets) offset.reset(angle);

      return;
    }

    const dx = anchor.x - last.x;
    const dy = anchor.y - last.y;
    const stride = Math.min(1, Math.hypot(dx, dy) / (80 * dt));
    const lead = this.offsets[0]?.angle ?? angle;
    const target = angle + TAU * Math.round((lead - angle) / TAU);

    for (const offset of this.offsets)
      offset.follow(dx, dy, target, stride, dt);
  }
}
