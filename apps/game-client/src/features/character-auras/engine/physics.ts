import type { AuraMenuEvent } from "@/lib/margonem-runtime/adapters/aura-menu-runtime-adapter";
import { smoothstep, TAU } from "./math";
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

type Point = { x: number; y: number };

type Facing = NonNullable<AuraPlacement["facing"]>;

export interface Companion {
  positions: Record<Facing, Point>;
  stride: number;
  leap: (phase: number, facing: Facing, start: Point) => Point;
}

type Track = Point & { angle: number; age: number };

export class Pursuit extends Spring {
  speed = 0;
  stride = 0;
  private moving = false;
  offsetX = 0;
  offsetY = 0;
  plant = 0;
  kick = 0;
  turn?: Track & { strength: number };
  readonly tracks: Track[] = [];
  attention = 0;
  side = 1;
  howl = 0;
  sniff = 0;
  private watching = false;
  private selected = false;
  private lastX = 0;
  private lastY = 0;
  private facing?: Facing;
  private start?: Point;

  constructor(private readonly companion: Companion) {
    super(0, 0, 76, 13);
  }

  menu(event: AuraMenuEvent) {
    if (event.type === "open") {
      this.side = event.side;
      this.watching = true;
      this.selected = false;
      this.sniff = 0;
    } else if (event.type === "select") {
      this.howl = 1;
      this.selected = true;
    } else {
      this.watching = false;

      if (!this.selected) this.sniff = 1;
    }
  }

  get busy() {
    return this.moving || this.watching || this.howl > 0 || this.sniff > 0;
  }

  advance(place: AuraPlacement, dt: number, phase: number): boolean {
    const x = place.feetX + place.viewX;
    const y = place.feetY + place.viewY;
    const facing = place.facing ?? "down";
    const distance = Math.hypot(x - this.lastX, y - this.lastY);
    const reset = !this.facing || distance > 40;
    const input = distance > 0 || this.facing !== facing;
    this.howl = Math.max(0, this.howl - dt / 1.15);
    this.sniff = Math.max(0, this.sniff - dt / 0.7);
    this.attention +=
      ((this.watching || this.howl > 0.25 ? 1 : 0) - this.attention) *
      (1 - Math.exp(-10 * dt));

    if (reset) {
      const goal = this.companion.positions[facing];
      this.snap(x + goal.x, y + goal.y);
      this.stride = 0;
      this.start = undefined;
      this.turn = undefined;
      this.plant = 0;
      this.kick = 0;
      this.tracks.length = 0;
    } else if (phase >= 0 && !input && !this.busy) {
      this.start ??= { x: this.x - x, y: this.y - y };
      const target = this.companion.leap(phase, facing, this.start);
      this.snap(x + target.x, y + target.y);
    } else {
      this.start = undefined;
      this.run(x, y, facing, dt);
    }

    this.lastX = x;
    this.lastY = y;
    this.facing = facing;
    this.speed = Math.hypot(this.vx, this.vy);
    this.moving = !reset && (input || this.speed > 4);
    const dx = Math.round(this.x - x);
    const dy = Math.round(this.y - y);
    const changed = dx !== this.offsetX || dy !== this.offsetY;
    this.offsetX = dx;
    this.offsetY = dy;

    return changed;
  }

  private run(x: number, y: number, facing: Facing, dt: number) {
    const goal = this.companion.positions[facing];
    const beforeX = this.x;
    const beforeY = this.y;

    if (this.facing && this.facing !== facing && this.speed > 15) {
      const angle = BACK_ANGLE[this.facing];
      const strength = Math.cos(BACK_ANGLE[facing] - angle) < -0.5 ? 1 : 0.55;
      this.turn = { x: this.x, y: this.y, angle, strength, age: 0 };
    }

    if (this.turn) {
      this.turn.age += dt;
      const { age, strength } = this.turn;
      this.plant = strength * (1 - smoothstep(0.09, 0.24, age));
      this.kick =
        strength *
        smoothstep(0.16, 0.27, age) *
        (1 - smoothstep(0.27, 0.48, age));

      if (age > 0.48) this.turn = undefined;
    }

    const elapsed = Math.min(0.1, dt);
    const steps = Math.ceil(elapsed * 120);
    const drive = 1 - this.plant + this.kick * 0.22;

    const pivot =
      this.turn?.strength === 1 && (facing === "left" || facing === "right");

    const h = steps ? elapsed / steps : 0;
    const grip = Math.exp(-this.plant * h * 18);

    for (let i = 0; i < steps; i++) {
      const lateral = this.x - x;

      const arc =
        lateral * goal.x < 0 ? 1 : 1 - smoothstep(0, 24, Math.abs(lateral));

      const dx = goal.x - lateral;
      const dy = y + goal.y + ((pivot ? 19 : 16) - goal.y) * arc - this.y;
      const scale = drive / Math.max(1, Math.hypot(dx, dy) / 18);
      const radius = Math.hypot(lateral, this.y - y);
      const pull = radius > 38 ? (1 - 38 / radius) * 2 : 0;
      this.vx *= grip;

      if (!pivot) this.vy *= grip;
      this.step(
        this.x + dx * scale - lateral * pull,
        this.y + dy * (pivot ? 1 : scale) + (y - this.y) * pull,
        h,
      );
    }

    this.advanceStride(Math.hypot(this.x - beforeX, this.y - beforeY), dt);
  }

  private advanceStride(distance: number, dt: number) {
    for (const track of this.tracks) track.age += dt;

    while ((this.tracks[0]?.age ?? 0) > 0.35) this.tracks.shift();
    const previous = Math.floor(this.stride / Math.PI);
    this.stride += (distance * TAU) / this.companion.stride;
    const step = Math.floor(this.stride / Math.PI);

    if (step === previous) return;
    const angle = Math.atan2(-this.vx, this.vy);
    const side = step % 2 === 0 ? -3 : 3;

    if (this.tracks.length === 3) this.tracks.shift();
    this.tracks.push({
      x: this.x + 5 * Math.sin(angle) + side * Math.cos(angle),
      y: this.y - 5 * Math.cos(angle) + side * Math.sin(angle),
      age: 0,
      angle,
    });
  }
}

export class TrailingSprings {
  readonly offsets: readonly TrailingSpring[];
  private last?: Point;

  constructor(stiffness: readonly number[]) {
    this.offsets = stiffness.map((k) => new TrailingSpring(k));
  }

  step(
    anchor: Point,
    dt: number,
    teleported: boolean,
    facing: AuraPlacement["facing"] = "down",
    pursuit?: Pursuit,
  ): void {
    const last = this.last;
    this.last = anchor;

    const angle =
      pursuit && !pursuit.turn && pursuit.speed > 16
        ? Math.atan2(-pursuit.vx, pursuit.vy)
        : BACK_ANGLE[facing];

    if (!last || teleported) {
      for (const offset of this.offsets) offset.reset(angle);

      return;
    }

    const dx = anchor.x - last.x;
    const dy = anchor.y - last.y;
    const stride = Math.min(1, Math.hypot(dx, dy) / (80 * dt));
    const lead = this.offsets[0]?.angle ?? angle;
    const nearest = angle + TAU * Math.round((lead - angle) / TAU);

    const across =
      pursuit?.turn?.strength === 1 && Math.abs(nearest - lead) > 2.7;

    const turn =
      across && facing === "left"
        ? Math.PI
        : across && facing === "right"
          ? -Math.PI
          : nearest - lead;

    const target = pursuit
      ? lead + Math.max(-1.25, Math.min(1.25, turn))
      : nearest;

    for (const offset of this.offsets)
      offset.follow(dx, dy, target, stride, dt);
  }
}
