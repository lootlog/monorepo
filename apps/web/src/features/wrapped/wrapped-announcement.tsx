import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { AnnouncementBar } from "@/components/common/announcement-bar";
import {
  WRAPPED_ANNOUNCEMENT_DISMISSED_KEY,
  WRAPPED_YEAR,
} from "./wrapped-year";
import "./wrapped-announcement.css";

export const WrappedAnnouncement = () => {
  const { t } = useTranslation();

  return (
    <AnnouncementBar
      className="wrapped-announcement"
      backdrop={
        <span className="lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      }
      dismissedStorageKey={WRAPPED_ANNOUNCEMENT_DISMISSED_KEY}
      title={t("layout.wrappedAnnouncement.title", { year: WRAPPED_YEAR })}
      description={t("layout.wrappedAnnouncement.description")}
      actionLabel={t("layout.wrappedAnnouncement.open")}
      link={<Link to="/@me/wrapped" />}
      dismissLabel={t("layout.wrappedAnnouncement.dismiss")}
    />
  );
};
