import { REPLAY_VIDEO_DIMENSIONS } from "./replay-canvas-types";
import {
  buildExportFilename,
  throwIfAborted,
  yieldToMainThread,
  type ReplayExportParams,
  type ReplayExportResult,
} from "./replay-export-types";
import { renderFrame } from "./replay-renderer";

const VIDEO_FPS = 30;

const exportWithMediaRecorder = async (
  params: ReplayExportParams,
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
): Promise<ReplayExportResult> => {
  const MediaRecorderCtor = globalThis.MediaRecorder;

  if (!MediaRecorderCtor || !canvas.captureStream) {
    throw new Error("Browser does not support client-side video export");
  }

  const mimeCandidates = [
    "video/mp4",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];

  const mimeType =
    mimeCandidates.find((candidate) =>
      MediaRecorderCtor.isTypeSupported(candidate),
    ) ?? "video/webm";

  const stream = canvas.captureStream(VIDEO_FPS);

  try {
    const recorder = new MediaRecorderCtor(stream, {
      mimeType,
      videoBitsPerSecond: 4_500_000,
    });

    const chunks: BlobPart[] = [];

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };

    const stopPromise = new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error("MediaRecorder export failed"));
    });

    const frameStepMs = 1000 / VIDEO_FPS;

    const totalFrames = Math.max(
      1,
      Math.ceil(params.timeline.totalDurationMs / frameStepMs),
    );

    recorder.start();
    const startedAt = performance.now();

    try {
      for (let frame = 0; frame < totalFrames; frame += 1) {
        throwIfAborted(params.signal);

        renderFrame(ctx, params.timeline, frame * frameStepMs, params.layout, {
          ...params.renderOptions,
          reducedMotion: false,
        });

        params.onProgress?.({
          phase: "encoding",
          completedFrames: frame + 1,
          totalFrames,
          progress: (frame + 1) / totalFrames,
        });

        const nextFrameAt = startedAt + (frame + 1) * frameStepMs;

        await new Promise<void>((resolve) => {
          window.setTimeout(
            resolve,
            Math.max(0, nextFrameAt - performance.now()),
          );
        });
      }
    } finally {
      if (recorder.state !== "inactive") recorder.stop();
    }

    await stopPromise;
    throwIfAborted(params.signal);

    const extension = mimeType.includes("mp4") ? "mp4" : "webm";

    return {
      blob: new Blob(chunks, { type: mimeType }),
      filename: buildExportFilename(params.battleId, params.layout, extension),
      mimeType,
      extension,
    };
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
};

export const exportReplayToMp4 = async (
  params: ReplayExportParams,
): Promise<ReplayExportResult> => {
  const { width, height } = REPLAY_VIDEO_DIMENSIONS[params.layout];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  if (!ctx) throw new Error("Could not initialize 2D canvas context");

  if (!globalThis.VideoEncoder) {
    return exportWithMediaRecorder(params, canvas, ctx);
  }

  params.onProgress?.({
    phase: "preparing",
    completedFrames: 0,
    totalFrames: 1,
    progress: 0,
  });

  const {
    BufferTarget,
    CanvasSource,
    Mp4OutputFormat,
    Output,
    QUALITY_HIGH,
    canEncodeVideo,
  } = await import("mediabunny");

  throwIfAborted(params.signal);

  const canEncodeAvc = await canEncodeVideo("avc", {
    width,
    height,
    quality: QUALITY_HIGH,
    frameRate: VIDEO_FPS,
  });

  if (!canEncodeAvc) {
    return exportWithMediaRecorder(params, canvas, ctx);
  }

  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target: new BufferTarget(),
  });

  const source = new CanvasSource(canvas, {
    codec: "avc",
    quality: QUALITY_HIGH,
  });

  output.addVideoTrack(source, { frameRate: VIDEO_FPS });

  const frameStepMs = 1000 / VIDEO_FPS;

  const totalFrames = Math.max(
    1,
    Math.ceil(params.timeline.totalDurationMs / frameStepMs),
  );

  try {
    await output.start();

    for (let frame = 0; frame < totalFrames; frame += 1) {
      throwIfAborted(params.signal);

      renderFrame(ctx, params.timeline, frame * frameStepMs, params.layout, {
        ...params.renderOptions,
        reducedMotion: false,
      });

      // oxlint-disable-next-line react-doctor/async-await-in-loop -- the encoder takes frames in order and applies backpressure through this promise
      await source.add(frame / VIDEO_FPS, 1 / VIDEO_FPS);

      if (frame % 4 === 0 || frame === totalFrames - 1) {
        params.onProgress?.({
          phase: "encoding",
          completedFrames: frame + 1,
          totalFrames,
          progress: ((frame + 1) / totalFrames) * 0.9,
        });
        await yieldToMainThread();
      }
    }

    params.onProgress?.({
      phase: "muxing",
      completedFrames: totalFrames,
      totalFrames,
      progress: 0.94,
    });

    await output.finalize();
  } catch (error) {
    await output.cancel();

    throw error;
  }

  const { buffer } = output.target;

  if (!buffer) throw new Error("MP4 export produced no data");

  params.onProgress?.({
    phase: "muxing",
    completedFrames: totalFrames,
    totalFrames,
    progress: 1,
  });

  return {
    blob: new Blob([buffer], { type: "video/mp4" }),
    filename: buildExportFilename(params.battleId, params.layout, "mp4"),
    mimeType: "video/mp4",
    extension: "mp4",
  };
};
