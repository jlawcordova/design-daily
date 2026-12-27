// Minimal WebGL2 plumbing: programs, one full-screen triangle, textures and
// off-screen targets. Raw WebGL, because everything here is a flat image.

export function program(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s) ?? "";
      throw new Error(log + "\n" + src.split("\n").map((l, i) => `${i + 1}: ${l}`).join("\n"));
    }
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vert));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link error");
  const cache = new Map<string, WebGLUniformLocation | null>();
  const loc = (n: string) => {
    if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n));
    return cache.get(n)!;
  };
  return {
    use: () => gl.useProgram(p),
    f1: (n: string, v: number) => gl.uniform1f(loc(n), v),
    f2: (n: string, a: number, b: number) => gl.uniform2f(loc(n), a, b),
    f3: (n: string, a: number, b: number, c: number) => gl.uniform3f(loc(n), a, b, c),
    f4: (n: string, a: number, b: number, c: number, d: number) => gl.uniform4f(loc(n), a, b, c, d),
    m3: (n: string, m: number[]) => gl.uniformMatrix3fv(loc(n), false, m),
    i1: (n: string, v: number) => gl.uniform1i(loc(n), v),
    tex: (n: string, unit: number, t: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(loc(n), unit);
    },
  };
}

export function fullScreen(gl: WebGL2RenderingContext) {
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return () => gl.drawArrays(gl.TRIANGLES, 0, 3);
}

type Wrap = "clamp" | "repeat";

export function texture(gl: WebGL2RenderingContext, src: TexImageSource | { data: Uint8Array | null; w: number; h: number }, wrap: Wrap = "clamp") {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if ("w" in src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, src.w, src.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
  const mode = wrap === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mode);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mode);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}

export type Target = { tex: WebGLTexture; w: number; h: number; bind: () => void; done: () => void; free: () => void };

export function target(gl: WebGL2RenderingContext, w: number, h: number, wrap: Wrap = "clamp"): Target {
  const tex = texture(gl, { data: null, w, h }, wrap);
  const fbo = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return {
    tex, w, h,
    bind() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, w, h);
    },
    done() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    free() {
      gl.deleteFramebuffer(fbo);
      gl.deleteTexture(tex);
    },
  };
}
