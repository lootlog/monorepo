import { createContext } from "react";

export type LayerNode = {
  id: string;
  children: Set<LayerNode>;
};

export type DismissReason = "outside-press" | "escape-key" | "focus-out";

const LAYER_ATTRIBUTE = "data-ll-layer";

export const LayerContext = createContext<LayerNode | null>(null);

const openLayers: LayerNode[] = [];

const ownsLayer = (layer: LayerNode, id: string): boolean => {
  if (layer.id === id) return true;

  for (const child of layer.children) {
    if (ownsLayer(child, id)) return true;
  }

  return false;
};

export const layerContains = (layer: LayerNode, target: Node) => {
  const element = target instanceof Element ? target : target.parentElement;

  const id = element
    ?.closest(`[${LAYER_ATTRIBUTE}]`)
    ?.getAttribute(LAYER_ATTRIBUTE);

  return id !== null && id !== undefined && ownsLayer(layer, id);
};

export const openLayer = (layer: LayerNode, parent: LayerNode | null) => {
  openLayers.push(layer);
  parent?.children.add(layer);

  return () => {
    openLayers.splice(openLayers.indexOf(layer), 1);
    parent?.children.delete(layer);
  };
};

export const isTopLayer = (layer: LayerNode) => openLayers.at(-1) === layer;
