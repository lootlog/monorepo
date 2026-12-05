export type BackdropScene = "arcs" | "corners" | "tide" | "halo";

export const WrappedBackdrop = ({
  scene,
  isFlipped = false,
  depth = "full",
  flareKey,
}: {
  scene: BackdropScene;
  isFlipped?: boolean;
  depth?: "full" | "quiet" | "dim";
  flareKey?: string;
}) => (
  <div
    className="backdrop"
    aria-hidden="true"
    data-scene={scene}
    data-flip={isFlipped}
    data-depth={depth}
  >
    <i />
    <i />
    <i />
    {flareKey !== undefined && <b key={flareKey} />}
  </div>
);
