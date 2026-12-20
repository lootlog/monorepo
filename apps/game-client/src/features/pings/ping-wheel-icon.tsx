import { PING_ICONS } from "./ping-presentation";

const ICON_PX = 20;

const SELECTED_COLOR = "#ffffff";

const IDLE_COLOR = "#cac094";

type PingWheelIconProps = {
  icon: keyof typeof PING_ICONS;
  selected: boolean;
  dimmed: boolean;
  x: number;
  y: number;
};

export const PingWheelIcon = ({
  icon,
  selected,
  dimmed,
  x,
  y,
}: PingWheelIconProps) => (
  <path
    d={PING_ICONS[icon]}
    fill="none"
    opacity={dimmed ? 0.6 : 1}
    stroke={selected ? SELECTED_COLOR : IDLE_COLOR}
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth={2.4}
    transform={`translate(${x - ICON_PX / 2} ${y - ICON_PX / 2}) scale(${ICON_PX / 24})`}
  />
);
