import { SupportAnnouncement } from "@/components/common/support-announcement";
import { useUserFeature } from "@/hooks/api/user/use-user-feature";
import { WrappedAnnouncement } from "./wrapped-announcement";
import { WRAPPED_ANNOUNCEMENT_DISMISSED_KEY } from "./wrapped-year";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { Schema } from "effect";

export const AppAnnouncement = () => {
  const isWrappedAvailable = useUserFeature("wrapped");

  const [isWrappedDismissed] = useLocalStorage(
    WRAPPED_ANNOUNCEMENT_DISMISSED_KEY,
    false,
    Schema.Boolean,
  );

  if (isWrappedAvailable === undefined) return null;

  return isWrappedAvailable && !isWrappedDismissed ? (
    <WrappedAnnouncement />
  ) : (
    <SupportAnnouncement />
  );
};
