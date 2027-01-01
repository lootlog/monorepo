import { BingoWindow } from "@/features/bingo/bingo-window";
import { useWindowRetention } from "@/hooks/ui/use-window-presence";
import { useWindowOpen } from "@/hooks/ui/use-window-open";

export const Bingo = () => {
  const open = useWindowOpen("bingo");
  const { shouldRender } = useWindowRetention(open);

  return shouldRender ? <BingoWindow isOpen={open} /> : null;
};
