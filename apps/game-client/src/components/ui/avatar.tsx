import { cn } from "cn";
import {
  createContext,
  useContext,
  useState,
  type ComponentProps,
} from "react";

const AvatarImageContext = createContext<{
  loaded: boolean;
  setLoaded: (loaded: boolean) => void;
}>({ loaded: false, setLoaded: () => {} });

const Avatar = ({ className, ...props }: ComponentProps<"span">) => {
  const [loaded, setLoaded] = useState(false);

  return (
    <AvatarImageContext.Provider
      // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
      value={{ loaded, setLoaded }}
    >
      <span
        className={cn(
          "ll:relative ll:flex ll:size-10 ll:shrink-0 ll:select-none ll:overflow-hidden ll:rounded-sm ll:bg-black/25 ll:text-xs ll:font-semibold ll:leading-none ll:text-foreground",
          className,
        )}
        {...props}
      />
    </AvatarImageContext.Provider>
  );
};

const AvatarImage = ({ className, alt, ...props }: ComponentProps<"img">) => {
  const { loaded, setLoaded } = useContext(AvatarImageContext);

  return (
    <img
      alt={alt}
      hidden={!loaded}
      className={cn("ll:size-full ll:object-cover", className)}
      {...props}
      onLoad={() => setLoaded(true)}
      onError={() => setLoaded(false)}
    />
  );
};

const AvatarFallback = ({ className, ...props }: ComponentProps<"span">) => {
  const { loaded } = useContext(AvatarImageContext);

  if (loaded) return null;

  return (
    <span
      className={cn(
        "ll:flex ll:size-full ll:items-center ll:justify-center",
        className,
      )}
      {...props}
    />
  );
};

export { Avatar, AvatarImage, AvatarFallback };
