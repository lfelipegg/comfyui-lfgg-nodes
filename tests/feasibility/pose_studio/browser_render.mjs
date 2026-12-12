import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";

const scenes = JSON.parse(await readFile("cases.json", "utf8"));
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage();
  console.log(browser.version());
  for (const [name, scene] of Object.entries(scenes)) {
    const result = await page.evaluate(
      ([name, { width: w, height: h, focal: f, eye, near, parts }]) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true });
        const program = gl.createProgram();
        function shader(type, source) {
          const s = gl.createShader(type);
          gl.shaderSource(s, "#version 300 es\n" + source);
          gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
          gl.attachShader(program, s);
        }
        shader(
          gl.VERTEX_SHADER,
          `
        void main() {
          vec2 xy=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.);
          gl_Position=vec4(xy,0.,1.);
        }`,
        );
        shader(
          gl.FRAGMENT_SHADER,
          `
        precision highp float;
        uniform vec2 size;
        uniform vec3 center;
        uniform mat3 inverseShape;
        uniform float focal, nearZ, owner;
        out vec4 pixel;
        void main() {
          vec2 xy=gl_FragCoord.xy;
          if (owner == 0.) {
            vec2 source=vec2(800.,600.);
            vec2 frame=source*max(size.x/source.x,size.y/source.y)*1.25;
            vec2 uv=(vec2(xy.x,size.y-xy.y)+(frame-size)*vec2(.2,.8))/frame;
            pixel=vec4(0.,uv,1.);
            gl_FragDepth=.999;
            return;
          }
          vec3 ray=inverseShape*vec3((xy-size*.5)/focal,-1.);
          vec3 c=inverseShape*center;
          float a=dot(ray,ray);
          float t=dot(ray,c)/a;
          vec3 closest=ray*t-c;
          float r=1.-dot(closest,closest);
          if(r<0.) discard;
          t-=sqrt(r/a);
          if(t<nearZ) discard;
          gl_FragDepth=t/10.;
          vec3 n=normalize(inverseShape*(ray*t-c));
          float shade=105.+140.*max(0.,dot(n,vec3(-.48,.64,.6)));
          pixel=vec4(120.+owner*20.,shade,shade,255.)/255.;
        }`,
        );
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
          throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.DITHER);
        const loc = Object.fromEntries(
          ["size", "center", "inverseShape", "focal", "nearZ", "owner"].map((n) => [
            n,
            gl.getUniformLocation(program, n),
          ]),
        );
        gl.uniform2f(loc.size, w, h);
        gl.uniform1f(loc.focal, f);
        gl.uniform1f(loc.nearZ, near);
        function draw(offset) {
          gl.disable(gl.SCISSOR_TEST);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.uniform1f(loc.owner, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.enable(gl.SCISSOR_TEST);
          const points = [];
          for (const [p, m, id] of parts) {
            const x = p[0] - eye[0] + offset,
              y = p[1] - eye[1],
              d = eye[2] - p[2];
            points.push([w / 2 + (f * x) / d, h / 2 - (f * y) / d]);
            const radius = 0.29;
            const bound = (c, size) => {
              const low = Math.max(d - radius, near),
                high = d + radius;
              const a = Math.floor(size / 2 + (f * (c - radius)) / (c < radius ? low : high));
              const b = Math.ceil(size / 2 + (f * (c + radius)) / (c > -radius ? low : high));
              return [a, Math.max(0, b - a)];
            };
            const [l, width] = bound(x, w),
              [b, height] = bound(y, h);
            gl.scissor(l, b, width, height);
            gl.uniform1f(loc.owner, id);
            gl.uniform3f(loc.center, x, y, -d);
            gl.uniformMatrix3fv(loc.inverseShape, false, m.flat());
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          return points;
        }
        const points = draw(0);
        const data = canvas.toDataURL();
        const frames = [];
        if (name === "group") {
          const sample = new Uint8Array(4);
          for (let i = 0; i < 15; i++) {
            const start = performance.now();
            draw(0.005 * i);
            gl.readPixels(512, 512, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, sample);
            frames.push(performance.now() - start);
          }
        }
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const renderer = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return { data, points, frames, renderer };
      },
      [name, scene],
    );
    await writeFile(name + ".json", JSON.stringify(result.points));
    await writeFile(name + ".png", Buffer.from(result.data.split(",")[1], "base64"));
    if (result.frames.length)
      console.log(
        result.renderer,
        result.frames.sort((a, b) => a - b),
      );
  }
} finally {
  await browser.close();
}
