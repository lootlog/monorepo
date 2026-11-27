import type { CSSProperties, ReactNode } from "react";
import type { WrappedSlide } from "../wrapped-slides";

export type StyleSlideProps = {
  slide: WrappedSlide;
  index: number;
  total: number;
  year: number;
  finale: ReactNode;
};

export type CssVariables = CSSProperties &
  Record<`--${string}`, string | number>;
