// A tiny WebGL2 wrapper: one program, one full-screen triangle, uniforms by
// name. Used twice: for the main canvas and for the node-graph thumbnails.
import { FRAG, VERT } from "./flower.glsl.ts";

export type Uniforms = {
  time: number;
  light: [number, number];
  stages: number;
  view: number;
  center: [number, number];
  span: number;
  density: number;
  dotSize: number;
  sheen: number;
  sparkle: number;
  veins: number;
  transl: number;
  ruffle: number;
  grain: number;
  backdrop: number;
  // flat mode
  coverage: number;
  fleckSize: number;
  flecks: number;
  soft: number;
  yellow: number;
  mirror: number;
  blot: number;
};

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader error");
  return sh;
}

export function createRenderer(canvas: HTMLCanvasElement, frag: string = FRAG) {
  const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: false })!;
  if (!gl) throw new Error("WebGL2 is not available");
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "link error");
  gl.useProgram(prog);

  // one triangle that covers the screen
  // Two renderers can share one canvas (flower and flat modes), so each keeps
  // its own vertex array and binds its program on every draw.
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = (n: string) => gl.getUniformLocation(prog, n);
  const U = {
    res: u("uRes"), time: u("uTime"), light: u("uLight"), stages: u("uStages"), view: u("uView"),
    center: u("uCenter"), span: u("uSpan"), density: u("uDensity"), dotSize: u("uDotSize"),
    sheen: u("uSheen"), sparkle: u("uSparkle"), veins: u("uVeins"), transl: u("uTransl"),
    ruffle: u("uRuffle"), grain: u("uGrain"), backdrop: u("uBackdrop"),
    coverage: u("uCoverage"), fleckSize: u("uFleckSize"), flecks: u("uFlecks"), soft: u("uSoft"), yellow: u("uYellow"), mirror: u("uMirror"), blot: u("uBlot"),
  };

  function draw(s: Uniforms) {
    gl.useProgram(prog);
    gl.bindVertexArray(vao);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform1f(U.time, s.time);
    gl.uniform2f(U.light, ...s.light);
    gl.uniform1i(U.stages, s.stages);
    gl.uniform1i(U.view, s.view);
    gl.uniform2f(U.center, ...s.center);
    gl.uniform1f(U.span, s.span);
    gl.uniform1f(U.density, s.density);
    gl.uniform1f(U.dotSize, s.dotSize);
    gl.uniform1f(U.sheen, s.sheen);
    gl.uniform1f(U.sparkle, s.sparkle);
    gl.uniform1f(U.veins, s.veins);
    gl.uniform1f(U.transl, s.transl);
    gl.uniform1f(U.ruffle, s.ruffle);
    gl.uniform1f(U.grain, s.grain);
    gl.uniform1i(U.backdrop, s.backdrop);
    // (a uniform this program doesn't use has a null location: a no-op)
    gl.uniform1f(U.coverage, s.coverage);
    gl.uniform1f(U.fleckSize, s.fleckSize);
    gl.uniform1f(U.flecks, s.flecks);
    gl.uniform1f(U.soft, s.soft);
    gl.uniform1f(U.yellow, s.yellow);
    gl.uniform1i(U.mirror, s.mirror);
    gl.uniform1f(U.blot, s.blot);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { gl, draw };
}
