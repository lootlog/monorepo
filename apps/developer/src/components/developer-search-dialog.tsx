import { useFetchSearch } from "fumadocs-core/search/client";
import type { SharedProps } from "fumadocs-ui/components/dialog/search";
import { PortalSearchDialog } from "@lootlog/ui/components/portal-search-dialog";

export function DeveloperSearchDialog(props: SharedProps) {
  const search = useFetchSearch({
    api: `${import.meta.env.BASE_URL}api/search`,
  });

  return <PortalSearchDialog {...search} {...props} />;
}
