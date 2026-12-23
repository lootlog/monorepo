export const revealControl = (node: HTMLElement | null) => {
  node?.scrollIntoView({ block: "nearest", inline: "nearest" });
};
