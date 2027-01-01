export function changedCharacterTipIds<Value>(
  previous: ReadonlyMap<string, Value>,
  next: ReadonlyMap<string, Value>,
) {
  const changed = new Set<string>();

  for (const [id, value] of next)
    if (previous.get(id) !== value) changed.add(id);

  for (const id of previous.keys()) if (!next.has(id)) changed.add(id);

  return changed;
}
