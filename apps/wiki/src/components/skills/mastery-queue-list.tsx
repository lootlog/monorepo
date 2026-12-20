import { masteryActionName } from "@/components/skills/basic-mastery-actions";

type MasteryQueueListProps = {
  label: string;
  actions: readonly number[];
  skillName: (skillId: number) => string | undefined;
};

export function MasteryQueueList({
  label,
  actions,
  skillName,
}: MasteryQueueListProps) {
  return (
    <ol aria-label={label} className="flex flex-wrap gap-1 text-xs">
      {actions.map((action, index) => (
        <li
          // oxlint-disable-next-line react-doctor/no-array-index-as-key -- an ordered queue repeats the same action, so only the position tells entries apart
          key={`${index}-${action}`}
          className="rounded-md border border-border px-1.5 py-0.5 tabular-nums"
        >
          {index + 1}. {masteryActionName(action, skillName)}
        </li>
      ))}
    </ol>
  );
}
