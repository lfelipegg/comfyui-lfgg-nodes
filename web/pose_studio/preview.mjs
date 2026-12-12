import { mesh } from "./mesh.mjs";
import { add, conjugate, mul, rotate, sub } from "./rig.mjs";

const resources = new WeakMap();
const cache = new WeakMap();
export function geometry(person, model, thumbnail = false) {
  const key = JSON.stringify([thumbnail, person]);
  if (cache.get(person)?.key !== key)
    cache.set(person, { key, ...mesh(person, model, thumbnail) });
  return cache.get(person);
}

// Project once per pose and view. Perspective-correct triangle depth selects
// the front surface, even across figures, without a GPU readback.
export function pickSurface(figures, model, camera, x, y, width, height) {
  const view = JSON.stringify([camera, width, height]);
  let depth = Infinity,
    person = null;
  for (const p of figures) {
    const g = geometry(p, model),
      { data, indices } = g;
    if (g.view !== view) {
      g.screen = new Float32Array((data.length / 7) * 3);
      for (let i = 0; i < data.length; i += 7)
        g.screen.set(
          project([data[i], data[i + 1], data[i + 2]], camera, width, height),
          (i / 7) * 3,
        );
      g.view = view;
    }
    const v = g.screen;
    for (let i = 0; i < indices.length; i += 3) {
      const a = 3 * indices[i],
        b = 3 * indices[i + 1],
        c = 3 * indices[i + 2];
      if (v[a + 2] < 0.02 || v[b + 2] < 0.02 || v[c + 2] < 0.02) continue;
      const u = v[b] - v[a],
        w = v[c] - v[a],
        s = v[b + 1] - v[a + 1],
        t = v[c + 1] - v[a + 1];
      const dx = x - v[a],
        dy = y - v[a + 1],
        det = u * t - w * s;
      if (Math.abs(det) < 1e-8) continue;
      const j = (dx * t - dy * w) / det,
        k = (dy * u - dx * s) / det;
      if (j < 0 || k < 0 || j + k > 1) continue;
      const d = 1 / ((1 - j - k) / v[a + 2] + j / v[b + 2] + k / v[c + 2]);
      if (d < depth) {
        depth = d;
        person = p;
      }
    }
  }
  if (!person) return null;
  const scale = (2 * Math.tan((camera.fov * Math.PI) / 360)) / height;
  return {
    person,
    depth,
    point: add(
      camera.position,
      rotate(
        camera.rotation,
        mul([(x - width / 2) * scale, (height / 2 - y) * scale, -1], depth),
      ),
    ),
  };
}
export function project(point, camera, width, height) {
  const [x, y, z] = rotate(conjugate(camera.rotation), sub(point, camera.position));
  const scale = -height / (2 * z * Math.tan((camera.fov * Math.PI) / 360));
  return [width / 2 + x * scale, height / 2 - y * scale, -z];
}

function initialize(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  if (!gl || gl.isContextLost())
    throw Error("WebGL 2 unavailable. The applied scene remains intact.");
  const program = gl.createProgram();
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, "#version 300 es\n" + source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
    gl.deleteShader(s);
  }
  shader(
    gl.VERTEX_SHADER,
    `
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in float tone;
    uniform vec4 rotation;
    uniform vec3 camera;
    uniform vec2 focal;
    out vec3 n;
    out float material;
    vec3 turn(vec3 v) {
      vec3 t=2.*cross(rotation.xyz,v);
      return v+rotation.w*t+cross(rotation.xyz,t);
    }
    void main(){
      vec3 p=turn(position-camera);
      gl_Position=vec4(p.xy*focal,-p.z-.04,-p.z);
      n=turn(normal);
      material=tone;
    }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `
    precision highp float;
    in vec3 n;
    in float material;
    out vec4 pixel;
    void main(){
      float key=max(0.,dot(normalize(n),vec3(-.48,.64,.6)));
      pixel=vec4(vec3(material*(.44+.48*key)),1.);
    }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
  const state = { gl, program, slots: [] };
  resources.set(canvas, state);
  return state;
}

export function dispose(canvas) {
  const r = resources.get(canvas);
  if (!r) return;
  resources.delete(canvas);
  r.gl.deleteProgram(r.program);
  for (const slot of r.slots) {
    r.gl.deleteBuffer(slot.vertex);
    r.gl.deleteBuffer(slot.elements);
  }
}

export function draw(canvas, scene, camera, model, transparent = false, thumbnail = false) {
  const { gl, program, slots } = resources.get(canvas) ?? initialize(canvas);
  if (gl.isContextLost()) throw Error("Graphics context lost. Reopen the editor to retry.");
  const shade = { light: 0.94, gray: 0.24, dark: 0.065 }[scene.backdrop];
  gl.viewport(0, 0, canvas.width, canvas.height);
  if (transparent) gl.clearColor(0, 0, 0, 0);
  else gl.clearColor(shade, shade, shade, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const f = 1 / Math.tan((camera.fov * Math.PI) / 360);
  gl.uniform2f(gl.getUniformLocation(program, "focal"), (f * canvas.height) / canvas.width, f);
  gl.uniform3fv(gl.getUniformLocation(program, "camera"), camera.position);
  gl.uniform4fv(gl.getUniformLocation(program, "rotation"), conjugate(camera.rotation));
  // Reuse at most six buffer pairs. Camera changes leave all six intact.
  for (const [i, person] of scene.figures.entries()) {
    const slot = (slots[i] ??= { vertex: gl.createBuffer(), elements: gl.createBuffer() });
    const { data, indices } = geometry(person, model, thumbnail);
    gl.bindBuffer(gl.ARRAY_BUFFER, slot.vertex);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, slot.elements);
    if (slot.data !== data) {
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.DYNAMIC_DRAW);
      slot.data = data;
    }
    for (let j = 0; j < 3; j++)
      gl.vertexAttribPointer(j, j === 2 ? 1 : 3, gl.FLOAT, false, 28, j * 12);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }
}

// A local guide illustrates only the crop. The connected IMAGE stays on the server.
export function drawGuide(canvas, guide, crop) {
  const { width: w, height: h } = canvas,
    ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, w, h);
  if (!guide) return;
  const scale = Math.max(w / guide.width, h / guide.height) * crop.zoom;
  const gw = guide.width * scale,
    gh = guide.height * scale;
  ctx.drawImage(guide, (w - gw) * crop.x, (h - gh) * crop.y, gw, gh);
}
