import { useCountUp } from "./use-count-up";
import { headlineLength, type WrappedHeadline } from "./wrapped-slides";

export const WrappedNumber = ({ headline }: { headline: WrappedHeadline }) => {
  const text = useCountUp(headline);

  return (
    <div className="num" data-len={headlineLength(headline)}>
      {text}
    </div>
  );
};
