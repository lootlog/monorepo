import { Schema } from "effect";
import {
  CharacterAuraIdSchema,
  type CharacterAuraId,
} from "@lootlog/schema/character-aura";
import { legacyAuraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/legacy-aura-runtime-adapter";
import { HERO_AURA_KEY } from "../character-aura-renderer";
import {
  characterAuraKey,
  type CharacterAuraTargets,
} from "../character-aura-targets";
import { AURAS } from "./presets";
import type { AuraPlacement } from "./placement";
import { Aura } from "./render";
import {
  buildBoxSilhouette,
  context2d,
  type AuraSilhouette,
} from "./silhouette";

const isCharacterAuraId = Schema.is(CharacterAuraIdSchema);

const MARK_CLASS = "ll-aura-mark";

export function auraMark(id: CharacterAuraId): string {
  return `<div class="${MARK_CLASS}" data-aura="${id}" style="display:none"></div>`;
}

const MARGIN = 68;

const FRAME = 7;

export class CharacterAuraTooltip {
  private readonly observer?: MutationObserver;
  private readonly canvas: HTMLCanvasElement;
  private legacyTargets?: CharacterAuraTargets;
  private legacyTarget: HTMLElement | null = null;
  private tip: HTMLElement | null = null;
  private auraId: CharacterAuraId | null = null;
  private aura: Aura | null = null;
  private silhouette: AuraSilhouette | null = null;
  private frame = 0;
  private last = 0;

  constructor(layer: HTMLElement | "legacy") {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "ll-aura-tip-canvas";
    this.canvas.hidden = true;

    if (layer !== "legacy") {
      this.observer = new MutationObserver(() => this.check(layer));
      this.observer.observe(layer, { childList: true, subtree: true });
      this.check(layer);
    } else {
      window.addEventListener("mouseover", this.checkLegacy);
      window.addEventListener("mouseout", this.checkLegacy);
    }
  }

  dispose(): void {
    this.observer?.disconnect();
    window.removeEventListener("mouseover", this.checkLegacy);
    window.removeEventListener("mouseout", this.checkLegacy);
    this.stop();
    this.canvas.remove();
  }

  setLegacyTargets(targets: CharacterAuraTargets): void {
    this.legacyTargets = targets;
    this.checkLegacy();
  }

  private readonly checkLegacy = (): void => {
    const active = legacyAuraRuntimeAdapter.getTip();
    const targets = this.legacyTargets;

    if (!active || !targets) return this.stop();

    const id = active.owner
      ? targets.byKey.get(characterAuraKey(active.owner))
      : targets.byCharacter.get(HERO_AURA_KEY);

    if (!id) return this.stop();
    this.legacyTarget = active.target;
    this.show(active.tip, id);
  };

  private check(layer: HTMLElement): void {
    const tip = layer.querySelector<HTMLElement>(":scope > .tip-wrapper");
    const id = tip?.querySelector<HTMLElement>(`.${MARK_CLASS}`)?.dataset.aura;

    if (!tip || !isCharacterAuraId(id)) return this.stop();

    this.show(tip, id);
  }

  private show(tip: HTMLElement, id: CharacterAuraId): void {
    if (this.tip !== tip) this.unmarkTip();

    if (this.observer && tip.dataset.llAura !== id) {
      const [a, b, c] = AURAS[id].nick;
      tip.dataset.llAura = id;
      tip.style.setProperty("--ll-aura-a", a);
      tip.style.setProperty("--ll-aura-b", b);
      tip.style.setProperty("--ll-aura-c", c);
    }

    this.tip = tip;
    this.auraId = id;

    if (!this.canvas.isConnected) document.body.append(this.canvas);

    if (!this.frame) {
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.render);
    }
  }

  private unmarkTip(): void {
    if (!this.tip || !this.observer) return;
    delete this.tip.dataset.llAura;
  }

  private stop(): void {
    if (!this.tip) return;

    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.unmarkTip();
    this.tip = null;
    this.legacyTarget = null;
    this.auraId = null;
    this.aura = null;
    this.canvas.hidden = true;
  }

  private readonly render = (now: number): void => {
    try {
      this.renderFrame(now);
    } catch (error) {
      this.stop();
      console.warn("[CharacterAuras] Tooltip aura failed:", error);
    }
  };

  private renderFrame(now: number): void {
    this.frame = 0;
    const tip = this.tip;
    const id = this.auraId;

    if (!tip?.isConnected || !id) return this.stop();

    if (
      this.legacyTarget &&
      !legacyAuraRuntimeAdapter.isCurrentTipTarget(this.legacyTarget)
    )
      return this.stop();
    const dt = (now - this.last) / 1000;
    this.last = now;
    const rect = tip.getBoundingClientRect();
    const tipW = Math.round(rect.width);
    const tipH = Math.round(rect.height);

    if (tipW < 4 || tipH < 4) {
      if (this.legacyTarget) return this.stop();
      this.frame = requestAnimationFrame(this.render);

      return;
    }

    const width = tipW + FRAME * 2;
    const height = tipH + FRAME * 2;

    if (this.aura) this.aura.setPreset(id);
    else this.aura = new Aura(id);

    if (
      !this.silhouette ||
      this.silhouette.width !== width ||
      this.silhouette.height !== height
    ) {
      this.silhouette = buildBoxSilhouette(width, height);
    }

    const place: AuraPlacement = {
      silhouette: this.silhouette,
      x: MARGIN,
      y: MARGIN,
      viewX: 0,
      viewY: 0,
      ground: false,
      feetX: MARGIN + width / 2,
      feetY: MARGIN + height,
    };

    this.aura.update(dt, place, 1);

    const canvas = this.canvas;
    const w = width + MARGIN * 2;
    const h = height + MARGIN * 2;

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    canvas.style.left = `${Math.round(rect.left) - FRAME - MARGIN}px`;
    canvas.style.top = `${Math.round(rect.top) - FRAME - MARGIN}px`;
    canvas.hidden = false;
    const ctx = context2d(canvas);
    ctx.clearRect(0, 0, w, h);
    this.aura.drawBack(ctx, place, 1);
    ctx.clearRect(MARGIN, MARGIN, width, height);
    this.aura.drawFront(ctx, place, 1);

    this.frame = requestAnimationFrame(this.render);
  }
}
