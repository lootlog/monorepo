import {
  type GamePacket,
  isGamePacket,
} from "@/lib/margonem-runtime/decode-game-event";
import { useState } from "react";

export function RawEventForm({
  onEmit,
}: {
  onEmit: (event: GamePacket) => void;
}) {
  const [value, setValue] = useState('{\n  "h": { "x": 20, "y": 12 }\n}');
  const [error, setError] = useState<string | null>(null);

  const emit = () => {
    try {
      const event: unknown = JSON.parse(value);

      if (!isGamePacket(event)) {
        setError("A game packet must be a JSON object");

        return;
      }

      setError(null);
      onEmit(event);
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "Bad JSON");
    }
  };

  return (
    <section className="sbx-section">
      <h2>Raw packet</h2>
      <textarea
        aria-label="Raw game packet JSON"
        className="sbx-textarea"
        rows={5}
        spellCheck={false}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      {error ? <p className="sbx-error">{error}</p> : null}
      <div className="sbx-buttons">
        <button type="button" onClick={emit}>
          Emit through parseJSON
        </button>
      </div>
    </section>
  );
}
