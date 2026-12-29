import { MemberIdentity } from "@/components/common/member-identity";
import { MetaItem } from "@/components/common/meta-item";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import type { GuildDocumentListResponseDtoItemsItem } from "@lootlog/client/main";
import { Clock3, PenLine } from "lucide-react";
import { useTranslation } from "react-i18next";

type GuildDocMetadataProps = {
  document: Pick<
    GuildDocumentListResponseDtoItemsItem,
    "updatedAt" | "updatedBy" | "version"
  >;
  compact?: boolean;
};

export function GuildDocMetadata({ document, compact }: GuildDocMetadataProps) {
  const { t } = useTranslation();

  return (
    <>
      {!compact && (
        <MetaItem
          icon={PenLine}
          label={t("docs.list.editorLabel")}
          className="min-w-0"
        >
          <MemberIdentity
            member={{ discordId: document.updatedBy.memberId }}
            fallback={{
              name: document.updatedBy.name ?? t("docs.list.unknownEditor"),
            }}
            display="name"
            className="relative min-w-0 pointer-events-auto"
            nameClassName="text-xs leading-5 font-normal whitespace-normal wrap-anywhere"
          />
        </MetaItem>
      )}
      <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
        <MetaItem icon={Clock3} label={t("docs.list.updatedAtLabel")}>
          <time dateTime={document.updatedAt}>
            {timestampToDate(document.updatedAt)}
          </time>
        </MetaItem>
        <MetaItem className="border-s border-border ps-3">
          {t("docs.list.version", { version: document.version })}
        </MetaItem>
      </span>
    </>
  );
}
