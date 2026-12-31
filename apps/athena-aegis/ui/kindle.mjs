// SMOOTH-2: her picture is prepared while the app already answers.
//
// A graphics driver builds each shader when it is first asked about, and on
// Windows that can take longer than everything else at start-up. So every
// layer hands over its shaders first and asks only once they are done.

/** Hand a shader over to the driver. Nothing waits here. */
export function kindle(gl, vertex, fragment, first) {
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  if (first) gl.bindAttribLocation(program, 0, first);
  gl.linkProgram(program);
  return program;
}

/** A moment for the screen, between two pieces of work. */
export const breath = () => new Promise(done => setTimeout(done, 12));

/** Resolves once all of them can be drawn with, and rejects when one cannot. */
export async function burning(gl, programs) {
  const aside = gl.getExtension("KHR_parallel_shader_compile");
  // Let the page appear first, also where the driver cannot work aside.
  await breath();
  for (const program of programs) {
    while (aside && !gl.isContextLost() && !gl.getProgramParameter(program, aside.COMPLETION_STATUS_KHR)) await breath();
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "shader");
    if (!aside) await breath();
  }
}

/** Give a layer back after the graphics chip dropped it, for example because
 *  a model needed all of its memory. `again` draws it anew on the same canvas. */
export function rekindle(canvas, again) {
  canvas.addEventListener("webglcontextlost", event => event.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => setTimeout(again));
}
