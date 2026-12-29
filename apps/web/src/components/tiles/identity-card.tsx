type IdentityCardProps = {
  name?: string;
  detail?: string;
} & (
  | { kind: "player"; profession?: string }
  | { kind: "npc"; npcType?: string | null }
);

export const IdentityCard = (props: IdentityCardProps) => (
  <p
    data-slot="identity-card"
    data-profession={props.kind === "player" ? props.profession : undefined}
    data-npc-type={props.kind === "npc" ? props.npcType : undefined}
    className="wrap-anywhere font-semibold text-foreground"
  >
    <span>
      {props.name}
      {props.detail && (
        <span className="font-normal text-muted-foreground">
          {props.kind === "npc" ? (
            <span className="block text-xs">{props.detail}</span>
          ) : (
            ` (${props.detail})`
          )}
        </span>
      )}
    </span>
  </p>
);
