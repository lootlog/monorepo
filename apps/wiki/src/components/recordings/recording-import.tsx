import { useState } from "react";
import { usePreviewCatalogFacts } from "@lootlog/client/catalog";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { RecordingPreview } from "@/components/recordings/recording-preview";
import { useSignedInCatalogRequest } from "@/hooks/use-signed-in-catalog-request";
import { t } from "@/i18n/messages";
import {
  readRecordingFile,
  type RecordingImport as Recording,
} from "@/lib/recording-import";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";

const recordedAt = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  dateStyle: "medium",
  timeStyle: "short",
});

type ReadState =
  | { status: "idle" }
  | { status: "reading" }
  | { status: "failed" }
  | { status: "read"; recording: Recording };

export function RecordingImport() {
  const request = useSignedInCatalogRequest();
  const [read, setRead] = useState<ReadState>({ status: "idle" });
  const preview = usePreviewCatalogFacts({ request });

  const choose = async (file: File | undefined) => {
    preview.reset();

    if (!file) {
      setRead({ status: "idle" });

      return;
    }

    setRead({ status: "reading" });

    try {
      const recording = await readRecordingFile(file);

      setRead({ status: "read", recording });
      preview.mutate({ data: recording.request });
    } catch {
      setRead({ status: "failed" });
    }
  };

  const recording = read.status === "read" ? read.recording : undefined;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        {t("moderation.recordings.description")}
      </p>

      <div className="flex max-w-md flex-col gap-2">
        <Label htmlFor="recording-file">
          {t("moderation.recordings.fileLabel")}
        </Label>
        <Input
          id="recording-file"
          type="file"
          accept="application/json,.json"
          aria-invalid={read.status === "failed" || undefined}
          aria-describedby={
            read.status === "failed" ? "recording-file-error" : undefined
          }
          onChange={(event) => void choose(event.target.files?.[0])}
        />
        {read.status === "failed" ? (
          <ErrorNotice id="recording-file-error">
            {t("moderation.recordings.readError")}
          </ErrorNotice>
        ) : null}
      </div>

      {read.status === "reading" ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("moderation.recordings.reading")}
        </p>
      ) : null}

      {recording ? (
        <p className="text-sm tabular-nums">
          {t("moderation.recordings.summary", {
            file: recording.fileName,
            world: recording.extraction.world,
            // oxlint-disable-next-line react-doctor/no-locale-format-in-render -- the recording is read from a file the moderator picks in the browser, so the server never renders this line
            startedAt: recordedAt.format(
              new Date(recording.extraction.startedAt),
            ),
            count: recording.extraction.facts.length,
          })}
        </p>
      ) : null}

      {recording && preview.isPending ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : null}

      {preview.isError ? (
        <ErrorNotice>{t("moderation.recordings.previewError")}</ErrorNotice>
      ) : null}

      {recording && preview.data ? (
        <RecordingPreview recording={recording} preview={preview.data} />
      ) : null}
    </div>
  );
}
