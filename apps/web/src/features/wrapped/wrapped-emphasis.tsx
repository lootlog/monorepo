const EMPHASIS = /<b>(.*?)<\/b>/;

export const WrappedEmphasis = ({ text }: { text: string }) =>
  text
    .split(EMPHASIS)
    .map((part, index) =>
      index % 2 === 1 ? <strong key={`${index}:${part}`}>{part}</strong> : part,
    );
