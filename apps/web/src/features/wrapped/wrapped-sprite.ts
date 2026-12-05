export type SpriteSize = { width: number; height: number };

export const fitScale = (natural: SpriteSize, box: SpriteSize) => {
  const ratio = Math.min(
    box.width / natural.width,
    box.height / natural.height,
  );

  return ratio >= 1 ? Math.floor(ratio) : ratio;
};

export const naturalSizeOf = (image: HTMLImageElement): SpriteSize => ({
  width: image.naturalWidth,
  height: image.naturalHeight,
});
