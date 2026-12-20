import {
  type CatalogFactPreviewResponse,
  useSubmitCatalogFacts,
} from "@lootlog/client/catalog";
import { Button } from "@lootlog/ui/components/button";
import { ButtonLoadingContent } from "@lootlog/ui/components/button-loading-content";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { ArticleSections } from "@/components/article/article-sections";
import { RecordingChanges } from "@/components/recordings/recording-changes";
import { RecordingCoverage } from "@/components/recordings/recording-coverage";
import { RecordingFactCounts } from "@/components/recordings/recording-fact-counts";
import { useSignedInCatalogRequest } from "@/hooks/use-signed-in-catalog-request";
import { t } from "@/i18n/messages";
import {
  countFactsByKind,
  type RecordingImport as Recording,
} from "@/lib/recording-import";

type RecordingPreviewProps = {
  recording: Recording;
  preview: CatalogFactPreviewResponse;
};

export function RecordingPreview({
  recording,
  preview,
}: RecordingPreviewProps) {
  const request = useSignedInCatalogRequest();
  const submit = useSubmitCatalogFacts({ request });

  return (
    <>
      {preview.alreadyImported ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("moderation.recordings.alreadyImported")}
        </p>
      ) : null}

      <ArticleSections>
        <RecordingFactCounts counts={countFactsByKind(preview)} />
        <RecordingChanges preview={preview} facts={recording.request.facts} />
        <RecordingCoverage coverage={recording.extraction.coverage} />
      </ArticleSections>

      <div className="flex flex-col items-start gap-2 border-t border-border/50 pt-4">
        <Button
          type="button"
          disabled={
            preview.alreadyImported || submit.isPending || submit.isSuccess
          }
          onClick={() => submit.mutate({ data: recording.request })}
        >
          <ButtonLoadingContent loading={submit.isPending}>
            {t("moderation.recordings.submit")}
          </ButtonLoadingContent>
        </Button>
        {submit.isError ? (
          <ErrorNotice>{t("moderation.recordings.submitError")}</ErrorNotice>
        ) : null}
        {submit.data ? (
          <p role="status" className="text-sm">
            {submit.data.alreadyImported
              ? t("moderation.recordings.alreadyImported")
              : t("moderation.recordings.submitted", {
                  created: submit.data.newVariants,
                  confirmed: submit.data.confirmedVariants,
                })}
          </p>
        ) : null}
      </div>
    </>
  );
}
