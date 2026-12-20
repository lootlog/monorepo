import { cn } from "cn";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
// oxlint-disable-next-line react-doctor/no-flush-sync -- the browser scrolls to the match right after beforematch, so the id must be laid out before the handler returns
import { flushSync } from "react-dom";

const supportsHiddenUntilFound =
  typeof HTMLElement !== "undefined" &&
  "onbeforematch" in HTMLElement.prototype;

type GuildDocItemFindableIdProps = {
  itemId: string;
};

export const GuildDocItemFindableId = ({
  itemId,
}: GuildDocItemFindableIdProps) => {
  const ref = useRef<HTMLElement>(null);
  const [found, setFound] = useState(false);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- marks the id hidden until found and listens for the browser find match
  useLayoutEffect(() => {
    const element = ref.current;

    if (!supportsHiddenUntilFound || found || !element) {
      return;
    }

    element.setAttribute("hidden", "until-found");

    const reveal = () => flushSync(() => setFound(true));

    element.addEventListener("beforematch", reveal);

    return () => element.removeEventListener("beforematch", reveal);
  }, [found]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- document beforematch listener that hides the id again when find moves on
  useEffect(() => {
    if (!found) {
      return;
    }

    const hideOnOtherMatch = (event: Event) => {
      if (event.target !== ref.current) {
        setFound(false);
      }
    };

    document.addEventListener("beforematch", hideOnOtherMatch);

    return () => document.removeEventListener("beforematch", hideOnOtherMatch);
  }, [found]);

  return (
    <code
      ref={ref}
      aria-hidden={supportsHiddenUntilFound ? undefined : true}
      className={cn(
        "font-mono text-xs",
        found
          ? "basis-full break-all text-muted-foreground"
          : supportsHiddenUntilFound
            ? "absolute"
            : "sr-only",
      )}
    >
      {itemId}
    </code>
  );
};
