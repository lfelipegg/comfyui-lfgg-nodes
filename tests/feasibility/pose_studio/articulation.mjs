// Run only against a disposable ComfyUI host. Writes synthetic scenes and WebGL views.
import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const root = resolve(process.argv[2]),
  url = "http://127.0.0.1:" + Number(process.argv[3]);
const modulePath = (name) => pathToFileURL(root + "/web/pose_studio/" + name + ".mjs");
const { conjugate, add, axisAngle, axes, rad, rotate, solve, skeleton, product } = await import(
  modulePath("rig")
);
const { pose, plantNearby, heelLift, attach } = await import(modulePath("posing"));
const { mesh } = await import(modulePath("mesh"));
const { loadScene } = await import(modulePath("scene"));
const model = JSON.parse(await readFile(root + "/web/pose_studio/rig.json"));
const standing = await readFile(root + "/tests/fixtures/pose_studio/standing.json", "utf8");
const rx = (a) => axisAngle(axes[0], rad(a)),
  ry = (a) => axisAngle(axes[1], rad(a)),
  rz = (a) => axisAngle(axes[2], rad(a));
const scenes = {};
for (const name of [
  "cross",
  "hips",
  "face",
  "raised",
  "crouch",
  "kneel",
  "sit",
  "walk",
  "run",
  "look",
  "twist",
  "tiptoe",
  "shake",
  "grasp",
  "six",
]) {
  const scene = loadScene(standing, "front"),
    p = scene.figures[0],
    j = p.joints;
  let center = [0, 0.89, 0],
    distance = 3;
  for (const [side, s] of [
    ["left", 1],
    ["right", -1],
  ]) {
    const wrist = side + "Wrist",
      elbow = side + "Elbow",
      arm = side + "Shoulder",
      hip = side + "Hip",
      knee = side + "Knee",
      ankle = side + "Ankle";
    const reach = (target, bend) => solve(p, model, { [wrist]: target }, { [wrist]: bend });
    switch (name) {
      case "cross":
        reach([-0.115 * s, 1.19 + 0.045 * s, 0.211], [s * 0.3, -1, 0]);
        break;
      case "hips":
        reach([s * 0.201, 1.025, 0.065], [s, 0, -0.3]);
        break;
      case "face":
        if (s === 1) reach([0.128, 1.52, 0.137], [0.55, -1, 0.5]);
        break;
      case "raised":
        center[1] = 1.15;
        distance = 3.65;
        j[arm] = rx(-160);
        j[side + "Clavicle"] = rz(s * 15);
        j[elbow] = rx(-20);
        break;
      case "kneel":
        j[hip] = rx(-27);
        j[knee] = rx(123);
        j[ankle] = rx(65);
        p.position[1] = -0.48;
        center[1] = 0.66;
        break;
      case "sit":
        j[hip] = rx(-90);
        j[knee] = rx(90);
        p.position[1] = -0.43;
        center[1] = 0.68;
        break;
      case "walk":
        j[hip] = rx(-22 * s);
        j[knee] = rx(s === 1 ? 6 : 19);
        j[arm] = rx(s * 24);
        j[elbow] = rx(-13);
        break;
      case "run":
        j[hip] = rx(-62 * s - 23);
        j[knee] = rx(s === 1 ? 56 : 86);
        j[arm] = rx(75 * s);
        j[elbow] = rx(-84);
        j.spine = rx(18);
        break;
      case "look":
        j.head = ry(43);
        j.neck = ry(41);
        j.chest = ry(29);
        break;
      case "twist":
        j.chest = ry(-37);
        j.spine = ry(-14);
        j.pelvis = ry(20);
        break;
      case "grasp":
        j[arm] = rz(s * 16);
        for (const [i, d] of ["Thumb", "Index", "Middle", "Ring", "Little"].entries()) {
          j[side + d + 1] = i ? rx(50 + i * 4) : product(ry(-s * 47), rx(32));
          j[side + d + 2] = rx(i ? 76 : 44);
          j[side + d + 3] = rx(i ? 42 : 25);
        }
        center = [0.45, 0.769, 0.04];
        distance = 0.39;
        break;
    }
  }
  if (name === "tiptoe" || name === "crouch") {
    plantNearby(scene, p, model);
    if (name === "tiptoe") {
      for (const side of ["left", "right"]) heelLift(p, side, 42);
      p.position[1] = 0.05;
    } else {
      p.position[1] = -0.44;
      p.position[2] = -0.2;
      j.spine = rx(29);
      center[1] = 0.68;
    }
    pose(scene, p, model);
  }
  if (name === "shake") {
    const other = structuredClone(p);
    other.id = "partner";
    scene.figures.push(other);
    for (const [f, s] of [
      [p, 1],
      [other, -1],
    ]) {
      f.position = [-0.5 * s, 0, 0];
      f.rotation = ry(90 * s);
      f.poles.rightWrist = [-0.8, -1, -0.3];
      solve(
        f,
        model,
        { rightWrist: [-0.089 * s, 1.18, -0.028 * s] },
        { rightWrist: [0, -1, 0.45 * s] },
      );
      f.joints.rightWrist = product(
        conjugate(skeleton(f, model).rightElbow.rotation),
        product(f.rotation, product(rx(-82), ry(80))),
      );
      for (const digit of ["Index", "Middle", "Ring", "Little"]) {
        f.joints["right" + digit + "1"] = rx(35);
        f.joints["right" + digit + "2"] = rx(56);
      }
    }
    attach(p, "rightHand", other, "rightHand", skeleton(p, model).rightHand.point, model);
    distance = 3.3;
  }
  if (name === "six") {
    scene.figures = Array.from({ length: 6 }, (_, i) => ({
      ...structuredClone(p),
      position: [(i - 2.5) * 0.62, 0, 0],
      id: "f" + i,
    }));
    distance = 6;
  }
  scene.cameras = [0, 90, 180, 40].map((a, i) => {
    const rotation = ry(a);
    return {
      ...scene.cameras[0],
      id: "c" + i,
      name: "Angle " + a,
      position: add(center, rotate(rotation, [0, 0, distance])),
      rotation,
    };
  });
  scenes[name] = scene;
}
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 650 } });
  page.setDefaultTimeout(15000);
  await page.route("**/*", (r) =>
    new URL(r.request().url()).origin === url ? r.continue() : r.abort(),
  );
  await page.goto(url);
  await page.waitForFunction(
    () => window.app?.graph && window.LiteGraph?.registered_node_types?.LFGG_PoseStudio,
  );
  await page.waitForTimeout(800);
  await page.keyboard.press("Escape");
  const button = (name) => page.getByRole("button", { name, exact: true });
  for (const [name, scene] of Object.entries(scenes)) {
    await page.evaluate((scene) => {
      app.graph.clear();
      const node = LiteGraph.createNode("LFGG_PoseStudio");
      app.graph.add(node);
      for (const [name, value] of Object.entries({
        scene: JSON.stringify(scene),
        camera_layout: "c0,c1,c2,c3",
      })) {
        const w = node.widgets.find((w) => w.name === name);
        w.value = value;
      }
      node.widgets.find((w) => w.name === "scene").callback();
    }, scene);
    await button("Edit scene").click();
    const dialog = page.locator("dialog.lfgg-studio");
    await dialog.waitFor();
    await dialog.getByText("Display and inspection", { exact: true }).click();
    await button("Hide handles").click();
    const viewport = dialog.locator(".lfgg-frame canvas").nth(1);
    for (const c of scene.cameras) {
      await dialog.getByLabel("Output", { exact: true }).selectOption(c.id);
      const data = await viewport.evaluate((c) => c.toDataURL());
      await writeFile(name + "-" + c.id + ".png", Buffer.from(data.split(",")[1], "base64"));
    }
    await writeFile(name + ".json", JSON.stringify(scene));
    const vertices = scene.figures.map((f) => mesh(f, model).data.filter((_, i) => i % 7 < 3));
    await writeFile(
      name + ".vertices",
      Buffer.concat(vertices.map((v) => Buffer.from(v.buffer))),
    );
    if (name === "six") {
      await button("Show handles").click();
      await dialog.getByLabel("Output", { exact: true }).selectOption("c0");
      const rect = await viewport.boundingBox();
      const x = rect.x + rect.width * 0.184,
        y = rect.y + rect.height * 0.518;
      await page.mouse.move(x, y);
      await page.mouse.down();
      const times = [];
      for (let i = 0; i < 15; i++) {
        const start = performance.now();
        await page.mouse.move(x + i * 2, y - i * 2);
        await viewport.evaluate((c) => c.getContext("webgl2").finish());
        times.push(performance.now() - start);
      }
      await page.mouse.up();
      console.log(
        "Six figures median pointer + browser round trip (ms)",
        times.sort((a, b) => a - b)[7],
      );
    }
    await button("Cancel").click();
    console.log(name);
  }
} finally {
  await browser.close();
}
