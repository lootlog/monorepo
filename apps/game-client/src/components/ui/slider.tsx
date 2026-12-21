import { cn } from "cn";
import { useRef, type ComponentProps, type PointerEvent } from "react";

type SliderProps = Omit<
  ComponentProps<"div">,
  "defaultValue" | "onChange" | "aria-label"
> & {
  "aria-label"?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  onValueChange?: (value: number) => void;
  onValueCommitted?: (value: number) => void;
};

const snapToStep = (value: number, min: number, max: number, step: number) => {
  const stepped = min + Math.round((value - min) / step) * step;
  const precision = (String(step).split(".")[1] ?? "").length;

  return Math.min(max, Math.max(min, Number(stepped.toFixed(precision))));
};

function Slider({
  "aria-label": ariaLabel,
  className,
  id,
  value,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  onValueChange,
  onValueCommitted,
  ...props
}: SliderProps) {
  const draggedValueRef = useRef<number>(null);
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const disabledAttribute = disabled ? "" : undefined;

  const change = (next: number) => {
    if (next !== value) onValueChange?.(next);
  };

  const dragTo = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const ratio = width > 0 ? (event.clientX - left) / width : 0;
    const next = snapToStep(min + ratio * (max - min), min, max, step);

    draggedValueRef.current = next;
    change(next);
  };

  const endDrag = () => {
    const dragged = draggedValueRef.current;

    draggedValueRef.current = null;

    if (dragged !== null) onValueCommitted?.(dragged);
  };

  return (
    <div
      data-slot="slider"
      data-orientation="horizontal"
      data-disabled={disabledAttribute}
      className={cn("ll:w-full", className)}
      {...props}
    >
      <div
        data-orientation="horizontal"
        data-disabled={disabledAttribute}
        className="ll:relative ll:flex ll:w-full ll:touch-none ll:items-center ll:select-none ll:data-disabled:opacity-50"
        onPointerDown={(event) => {
          if (disabled || event.button !== 0) return;

          event.currentTarget.setPointerCapture?.(event.pointerId);
          event.currentTarget.querySelector("input")?.focus();
          event.preventDefault();
          dragTo(event);
        }}
        onPointerMove={(event) => {
          if (draggedValueRef.current !== null) dragTo(event);
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          data-slot="slider-track"
          className="ll:relative ll:h-1.5 ll:w-full ll:grow ll:overflow-hidden ll:rounded-full ll:bg-muted ll:select-none"
        >
          <div
            data-slot="slider-range"
            className="ll:h-full ll:bg-primary ll:select-none"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div
          data-slot="slider-thumb"
          style={{ left: `${percent}%` }}
          className="ll:absolute ll:top-1/2 ll:block ll:size-3 ll:shrink-0 ll:-translate-1/2 ll:rounded-full ll:border ll:border-ring ll:bg-white ll:ring-ring/50 ll:transition-[color,box-shadow] ll:select-none ll:after:absolute ll:after:-inset-2 ll:hover:ring-3 ll:data-focus-visible:ring-3 ll:data-focus-visible:outline-hidden ll:active:ring-3 ll:motion-reduce:transition-none ll-custom-cursor-pointer"
        >
          <input
            type="range"
            id={id}
            aria-label={ariaLabel}
            min={min}
            max={max}
            step={step}
            value={value}
            disabled={disabled}
            className="ll:absolute ll:size-px ll:overflow-hidden ll:opacity-0 ll:[clip-path:inset(50%)]"
            onChange={(event) => change(Number(event.currentTarget.value))}
            onKeyUp={(event) =>
              onValueCommitted?.(Number(event.currentTarget.value))
            }
            onFocus={(event) =>
              event.currentTarget.parentElement?.toggleAttribute(
                "data-focus-visible",
                event.currentTarget.matches(":focus-visible"),
              )
            }
            onKeyDown={(event) =>
              event.currentTarget.parentElement?.toggleAttribute(
                "data-focus-visible",
                true,
              )
            }
            onBlur={(event) =>
              event.currentTarget.parentElement?.toggleAttribute(
                "data-focus-visible",
                false,
              )
            }
          />
        </div>
      </div>
    </div>
  );
}

export { Slider };
