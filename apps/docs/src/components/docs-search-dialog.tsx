import { useStaticSearch } from "fumadocs-core/search/client";
import type { SharedProps } from "fumadocs-ui/components/dialog/search";
import { PortalSearchDialog } from "@lootlog/ui/components/portal-search-dialog";

export function DocsSearchDialog(props: SharedProps) {
  const search = useStaticSearch();

  return <PortalSearchDialog {...search} {...props} />;
}
