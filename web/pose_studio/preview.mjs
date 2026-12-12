import { mesh } from "./mesh.mjs";
import { conjugate, rotate, sub } from "./rig.mjs";

const resources = new WeakMap();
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const vertex = gl.createBuffer(),
    indices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertex);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i * 12);
  }
  const state = { gl, program, vertex, indices, cache: new WeakMap() };
  resources.set(canvas, state);
  return state;
}

export function dispose(canvas) {
  const r = resources.get(canvas);
  if (!r) return;
  resources.delete(canvas);
  r.gl.deleteProgram(r.program);
  r.gl.deleteBuffer(r.vertex);
  r.gl.deleteBuffer(r.indices);
}

export function draw(canvas, scene, camera, model, transparent = false) {
  const { gl, program, cache } = resources.get(canvas) ?? initialize(canvas);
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
  for (const person of scene.figures) {
    const key = JSON.stringify(person);
    if (cache.get(person)?.key !== key) cache.set(person, { key, ...mesh(person, model) });
    const { data, indices } = cache.get(person);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.DYNAMIC_DRAW);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }
}
