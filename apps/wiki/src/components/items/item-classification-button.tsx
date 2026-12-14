import { useState } from "react";
import { Tags } from "lucide-react";
import {
  type CatalogItemDtoOutput,
  useCatalogReportsControllerGetViewer,
} from "@lootlog/client/catalog";
import { Button } from "@lootlog/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@lootlog/ui/components/dialog";
import { ItemClassificationForm } from "@/components/items/item-classification-form";
import { useSession } from "@/hooks/use-session";
import { useSignedInCatalogRequest } from "@/hooks/use-signed-in-catalog-request";
import { t } from "@/i18n/messages";

type ItemClassificationButtonProps = {
  item: Pick<
    CatalogItemDtoOutput,
    "id" | "name" | "stat" | "event" | "retired"
  >;
};

export function ItemClassificationButton({
  item,
}: ItemClassificationButtonProps) {
  const { session } = useSession();
  const request = useSignedInCatalogRequest();
  const [open, setOpen] = useState(false);

  const viewer = useCatalogReportsControllerGetViewer({
    query: { enabled: session !== null },
    request,
  });

  if (!session || !viewer.data?.canModerate) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button type="button" variant="outline" size="sm" />}
      >
        <Tags aria-hidden="true" />
        {t("itemClassification.open")}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("itemClassification.title")}</DialogTitle>
          <DialogDescription>
            {t("itemClassification.description", { name: item.name })}
          </DialogDescription>
        </DialogHeader>
        <ItemClassificationForm
          key={`${item.id}:${item.event}:${item.retired}`}
          item={item}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
