import { BingoWindow } from "@/features/bingo/bingo-window";
import { useWindowPresence } from "@/hooks/ui/use-window-presence";
import { useWindowOpen } from "@/hooks/ui/use-window-open";

export const Bingo = () => {
  const open = useWindowOpen("bingo");
  const { shouldRender } = useWindowPresence(open);

  return shouldRender ? <BingoWindow isOpen={open} /> : null;
};
