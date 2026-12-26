import { foxMesh } from "./fox-mesh";

const mesh = foxMesh();

self.postMessage(mesh, {
  transfer: [mesh.vertices.buffer, mesh.indices.buffer],
});
