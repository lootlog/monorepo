type FightNotesProps = {
  notes: readonly string[];
};

export function FightNotes({ notes }: FightNotesProps) {
  return (
    <ul className="ml-auto flex flex-col gap-0.5 text-xs text-muted-foreground">
      {notes.map((note) => (
        <li key={note}>{note}</li>
      ))}
    </ul>
  );
}
