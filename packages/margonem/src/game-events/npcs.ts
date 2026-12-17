export type Npcs = {
  actions?: number;
  group?: number;
  grp?: number;
  icon?: string | Readonly<{ id: number }>;
  id: number;
  killSeconds?: number;
  level?: number;
  lvl?: number;
  nick?: string;
  prof?: string;
  resp_rand?: number;
  tpl?: number;
  type?: number;
  warrior_type?: number;
  wt?: number;
  x?: number;
  y?: number;
}[];

export function resolveNpcEventIcon(
  icon: Npcs[number]["icon"],
  icons: ReadonlyMap<number, string>,
) {
  if (icon === undefined) return undefined;

  return isResolvedIcon(icon) ? icon : icons.get(icon.id);
}

function isResolvedIcon(icon: Npcs[number]["icon"]): icon is string {
  return typeof icon === "string";
}
