const FONT_FAMILY = "Arimo, Arial, sans-serif";

const FONT_SIZE = 11;

export const TITLE_PLATE = {
  background: "rgba(21,15,13,.8)",
  color: "#f3d98b",
  font: `bold ${FONT_SIZE}px ${FONT_FAMILY}`,
  gap: 2,
  height: 16,
  paddingX: 5,
  radius: 3,
} as const;

export const TITLE_PLATE_LABEL_STYLE = `position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:${TITLE_PLATE.gap}px;padding:0 ${TITLE_PLATE.paddingX}px;border-radius:${TITLE_PLATE.radius}px;background:${TITLE_PLATE.background};color:${TITLE_PLATE.color};font:bold ${FONT_SIZE}px/${TITLE_PLATE.height}px ${FONT_FAMILY};white-space:nowrap;pointer-events:none`;
