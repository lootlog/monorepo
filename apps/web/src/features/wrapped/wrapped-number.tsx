import type { CssVariables } from "./styles/style-slide";
import { useCountUp } from "./use-count-up";
import {
  headlineFit,
  headlineLength,
  type WrappedHeadline,
} from "./wrapped-slide";

export const WrappedNumber = ({ headline }: { headline: WrappedHeadline }) => {
  const text = useCountUp(headline);
  const fit: CssVariables = { "--fit": headlineFit(headline) };

  return (
    <div className="num" data-len={headlineLength(headline)} style={fit}>
      {text}
    </div>
  );
};
