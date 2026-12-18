import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import type { ComponentProps, ReactNode, Ref } from "react";
import { DetailBar } from "./detail-bar";

type DetailBodyProps = ComponentProps<typeof DetailBar> & {
  busy?: boolean;
  scrollRef?: Ref<HTMLDivElement>;
  children: ReactNode;
};

export const DetailBody = ({
  busy,
  scrollRef,
  children,
  ...bar
}: DetailBodyProps) => (
  <ScrollArea
    data-under-top-bar
    aria-busy={busy}
    ref={scrollRef}
    className="min-h-0 flex-1"
  >
    <DetailBar {...bar} />
    {children}
  </ScrollArea>
);
