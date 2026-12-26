import type { foxMesh } from "./fox-mesh";
import fragment from "./fox.frag.glsl?raw";
import vertex from "./fox.vert.glsl?raw";

async function buildMesh() {
  const worker = new Worker(new URL("./fox-mesh.worker.ts", import.meta.url), {
    type: "module",
  });

  try {
    return await new Promise<ReturnType<typeof foxMesh>>((resolve, reject) => {
      worker.onmessage = ({ data }) => resolve(data);
      worker.onerror = reject;
      worker.onmessageerror = reject;
    });
  } finally {
    worker.terminate();
  }
}

export async function createFox() {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 384;
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });

  if (!gl) return;

  const release = () => gl.getExtension("WEBGL_lose_context")?.loseContext();
  const program = gl.createProgram();

  if (!program) return release();

  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);

    if (!shader) return release();
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }

  gl.linkProgram(program);
  const geometry = await buildMesh().catch(() => undefined);

  if (!geometry || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);

    return release();
  }

  gl.useProgram(program);
  const { vertices, indices } = geometry;
  const mesh = gl.createBuffer();
  const faces = gl.createBuffer();

  if (!mesh || !faces) return release();
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

  for (const location of [0, 1, 2]) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(
      location,
      location === 2 ? 4 : 3,
      gl.FLOAT,
      false,
      40,
      12 * location,
    );
  }

  const recovery = gl.getUniformLocation(program, "recovery");
  const bend = gl.getUniformLocation(program, "bend");
  const grooming = gl.getUniformLocation(program, "grooming");
  const stroke = gl.getUniformLocation(program, "stroke");
  const ruff = gl.getUniformLocation(program, "ruffBreath");
  const motion = gl.getUniformLocation(program, "motion");
  const pose = gl.getUniformLocation(program, "pose");
  const ears = gl.getUniformLocation(program, "ears");
  const tail = gl.getUniformLocation(program, "tail");
  const count = indices.length;
  gl.enable(gl.DEPTH_TEST);

  return {
    render(
      c: CanvasRenderingContext2D,
      state: {
        time: number;
        breath: number;
        ruff: number;
        sleep: number;
        attention: number;
        look: number;
        shoulder: number;
        pitch: number;
        groom: number;
        load: number;
        swivel: number;
        gaze: number;
        gather: number;
        brace: number;
        liftPaw: number;
        plant: number;
        pawSwing: number;
        dip: number;
        pull: number;
        recoil: number;
        tipRipple: number;
        jaw: number;
        extension: number;
        drag: number;
        contact: number;
        near: number;
        far: number;
        blink: number;
        tail: number;
        tip: number;
        wind: number;
      },
    ) {
      if (gl.isContextLost()) return false;
      gl.uniform4f(
        recovery,
        state.brace,
        state.liftPaw,
        state.plant,
        state.pawSwing,
      );
      gl.uniform4f(bend, state.load, state.swivel, state.gaze, state.gather);
      gl.uniform4f(
        grooming,
        state.dip,
        state.pull,
        state.recoil,
        state.tipRipple,
      );
      gl.uniform4f(
        stroke,
        state.jaw,
        state.extension,
        state.drag,
        state.contact,
      );
      gl.uniform1f(ruff, state.ruff);
      gl.uniform4f(
        motion,
        state.time,
        state.breath,
        state.sleep,
        state.attention,
      );
      gl.uniform4f(pose, state.look, state.shoulder, state.pitch, state.groom);
      gl.uniform3f(ears, state.near, state.far, state.blink);
      gl.uniform3f(tail, state.tail, state.tip, state.wind);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      c.drawImage(canvas, 104, 330, 320, 384);

      return true;
    },
    dispose() {
      gl.deleteBuffer(mesh);
      gl.deleteBuffer(faces);
      gl.deleteProgram(program);
      release();
    },
  };
}
