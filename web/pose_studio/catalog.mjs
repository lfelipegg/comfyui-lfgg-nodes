import { expand } from "./expansion.mjs";
import {
  axes,
  axisAngle,
  rad,
  product,
  identity,
  digits,
  sides,
  solve,
  skeleton,
  limitRotation,
  localRotation,
  add,
  rotate,
} from "./rig.mjs";
import { neutral } from "./fit.mjs";

const q = (x = 0, y = 0, z = 0) =>
  [x, y, z].reduce((r, d, i) => (d ? product(r, axisAngle(axes[i], rad(d))) : r), identity);
const turn = (a) => axisAngle(axes[1], rad(a));
const angles = (v) => (Array.isArray(v) ? q(...v) : q(v));

export function curl(j, side, amount) {
  const sign = side === "left" ? 1 : -1;
  digits.forEach((digit, i) => {
    const a = Array.isArray(amount) ? amount[i] : amount;
    const key = side + digit;
    j[key + "1"] = i ? q(a * (0.68 + i * 0.045)) : q(a * 0.45, -sign * a * 0.65);
    j[key + "2"] = q(a * (i ? 1 : 0.55));
    j[key + "3"] = q(a * (i ? 0.58 : 0.32));
  });
}
// Arm angles are flexion, elbow, outward swing, twist, wrist and curl.
// Wrist targets use metres on the reference figure, with an explicit elbow pole.
const reach = (point, pole, hand, curl = 15) => ({ point, pole, hand, curl });
const rest = [6, -14, 2, 0, 0, 18],
  straight = [0, 0],
  seat = [-90, 90, 6],
  kneel = [-8, 101, 5, 66];
function body(
  model,
  {
    legs = [straight, straight],
    arms = [rest, rest],
    pelvis = 0,
    spine = 0,
    chest = 0,
    neck = 0,
    head = 0,
    tilt = 0,
    support = "Feet",
    extra = {},
  },
) {
  const p = neutral(0),
    j = p.joints;
  Object.assign(j, {
    pelvis: angles(pelvis),
    spine: angles(spine),
    chest: angles(chest),
    neck: angles(neck),
    head: angles(head),
  });
  for (const [i, side] of sides.entries()) {
    const s = i ? -1 : 1;
    const [hip, knee, out = 0, ankle = -hip - knee, turn = 0, toes = 0] = legs[i];
    j[side + "Hip"] = q(hip, s * turn, s * out);
    j[side + "Knee"] = q(knee);
    j[side + "Ankle"] = limitRotation(p, side + "Ankle", q(ankle, 0, -s * out));
    j[side + "Toes"] = q(toes);
    const a = arms[i],
      w = side + "Wrist";
    if (a.point) {
      const goal = typeof a.point === "function" ? a.point(skeleton(p, model)) : a.point;
      p.poles[w] = a.pole;
      solve(p, model, { [w]: goal }, p.poles);
      if (a.hand) j[w] = limitRotation(p, w, localRotation(skeleton(p, model), w, angles(a.hand)));
      curl(j, side, a.curl);
    } else {
      const [pitch, elbow = 0, swing = 0, twist = 0, wrist = 0, fingers = 12] = a;
      j[side + "Shoulder"] = q(pitch, s * twist, s * swing);
      j[side + "Elbow"] = q(elbow);
      j[w] = angles(wrist);
      curl(j, side, fingers);
    }
  }
  for (const [k, v] of Object.entries(extra)) j[k] = angles(v);
  return {
    label: "Figure",
    offset: [0, 0, 0],
    rotation: angles(tilt),
    support,
    joints: j,
    poles: p.poles,
    contacts: {},
  };
}
const pilot = [
  [
    "Tie a shoelace",
    "Everyday",
    53,
    {
      support: "Knee",
      legs: [[-91, 97, 12, -4.2], kneel],
      spine: 47,
      chest: [25, 17],
      neck: 17,
      arms: [1, -1].map((s) =>
        reach(
          (b) => add(b.leftAnkle.point, [s * 0.076, 0.085, 0.103]),
          [s, -0.3, 0.2],
          [6, 0, -s * 23],
          36,
        ),
      ),
    },
  ],
  [
    "Chin in palm",
    "Portrait",
    27,
    {
      neck: [10, 8, -9],
      spine: 8,
      arms: [
        reach([0.075, 1.467, 0.175], [0.45, -1, 0.4], [-159, 0, -15], 12),
        reach([0.067, 1.125, 0.235], [-0.6, -1, 0]),
      ],
    },
  ],
  [
    "Runway pivot",
    "Fashion",
    -28,
    {
      pelvis: [0, -23, -5],
      chest: [-6, 35, 11],
      head: [2, 21, -10],
      legs: [
        [0, 2, 1],
        [-24, 44, -13, 12, 9],
      ],
      arms: [reach([0.204, 1.02, 0.03], [1, 0, -0.5]), [18, -19, 7]],
    },
  ],
  [
    "Sprint start",
    "Action",
    63,
    {
      legs: [
        [-82, 106, 7, 9, 0, -34],
        [19, 75, 4, -35, 0, -56],
      ],
      spine: 55,
      chest: 37,
      extra: { upperChest: 17 },
      neck: -35,
      arms: [
        [-104, -7, 7, 0, 10, 0],
        [-103, -6, 6, 0, 8, 0],
      ],
    },
  ],
  [
    "Split leap",
    "Dance",
    68,
    {
      support: "Airborne",
      legs: [
        [-104, 3, 10, 42],
        [54, 5, 13, 46],
      ],
      spine: -15,
      head: -14,
      arms: [
        [68, -8, 58],
        [-131, -6, 36],
      ],
    },
  ],
  [
    "Crow balance",
    "Yoga",
    64,
    {
      support: "Palms",
      pelvis: 34,
      legs: [
        [-118, 138, 26, 51],
        [-118, 138, 26, 51],
      ],
      spine: 49,
      chest: 23,
      neck: -36,
      head: -19,
      arms: [1, -1].map(() => [-77, -54, -6, 0, -58, 0]),
    },
  ],
  [
    "Reclining spinal twist",
    "Floor",
    32,
    {
      support: "Back",
      tilt: -95,
      pelvis: [0, 84],
      spine: [1, -32],
      chest: [-1, -41],
      extra: { upperChest: [0, -11] },
      head: [0, -37],
      legs: [
        [-81, 95, 6, 19],
        [-80, 101, -14, 21],
      ],
      arms: [
        [0, -9, 77],
        [0, -18, 85],
      ],
    },
  ],
];

export function catalog(model) {
  const list = [];
  function entry(name, style, angle, roles, tags = [], partial = false) {
    const id = name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    const keywords = new Set(tags);
    for (const role of roles) {
      if (Object.keys(role.contacts).length) keywords.add("contact");
      if (["Seat", "Chair"].includes(role.support)) keywords.add("sitting");
      if (role.support === "Airborne") keywords.add("jump");
      if (role.support === "Back") keywords.add("supine");
      if (role.support === "Belly") keywords.add("prone");
    }
    if (roles.length === 2) keywords.add("pair");
    if (roles.length > 2) keywords.add("group");
    list.push({
      id,
      version: 1,
      rig: 2,
      sharedFloor: roles.length > 1,
      name,
      style,
      angle,
      roles,
      tags: [...keywords],
      partial,
    });
  }
  const solo = (name, style, angle, spec, tags) => entry(name, style, angle, [body(model, spec)], tags);
  // Layout coordinates describe the ensemble before moving the first role to the origin.
  function group(name, style, angle, parts, links = [], tags = []) {
    const [x0, z0, yaw0] = parts[0],
      a = rad(yaw0);
    const origin = rotate(angles(parts[0][3].tilt), [0, 0.905, 0]);
    const roles = parts.map(([x, z, yaw, spec, label, y = 0], i) => {
      const r = body(model, spec),
        dx = x - x0,
        dz = z - z0;
      r.label = label || "Role " + (i + 1);
      r.offset = [
        dx * Math.cos(a) - dz * Math.sin(a),
        y - (parts[0][5] ?? 0),
        dx * Math.sin(a) + dz * Math.cos(a),
      ];
      r.rotation = product(turn(yaw - yaw0), r.rotation);
      const hip = rotate(r.rotation, [0, 0.905, 0]);
      for (const axis of [0, 2]) r.offset[axis] += origin[axis] - hip[axis];
      return r;
    });
    for (const [i, side, role, joint, offset] of links)
      roles[i].contacts[side + "Hand"] = { role, joint, offset };
    entry(name, style, angle - yaw0, roles, tags);
  }
  pilot.forEach((args) => solo(...args));
  group(
    "Dance dip",
    "Dance",
    20,
    [
      [
        -0.19,
        0,
        55,
        {
          legs: [
            [-36, 59, 19],
            [9, 4, 14],
          ],
          arms: [
            [-59, -48],
            [-27, -105, 28],
          ],
          chest: 18,
        },
        "Lead",
      ],
      [
        0.18,
        0.14,
        -65,
        {
          spine: -28,
          chest: -22,
          neck: -18,
          arms: [
            [-117, -21, 53],
            [-57, -37],
          ],
          legs: [
            [-31, 48],
            [2, 10, 14],
          ],
        },
        "Dipping partner",
      ],
    ],
    [[0, "left", 1, "spine", [0.044, 0.09, -0.134]]],
  );
  group(
    "Help a friend walk",
    "Everyday",
    16,
    [
      [
        0,
        0,
        0,
        {
          spine: 12,
          head: 12,
          legs: [
            [-15, 14],
            [3, 42],
          ],
          arms: [
            [0, -19, 69],
            [0, -19, 69],
          ],
        },
        "Walker",
      ],
      [
        0.54,
        -0.06,
        -12,
        {
          head: [6, -30],
          arms: [rest, [-12, -84]],
          legs: [
            [-14, 20],
            [10, 5],
          ],
        },
        "Left helper",
      ],
      [
        -0.54,
        -0.06,
        12,
        {
          head: [0, 31],
          arms: [[-11, -90], rest],
          legs: [
            [10, 8, 0, -14],
            [-11, 20],
          ],
        },
        "Right helper",
      ],
    ],
    [
      [0, "left", 1, "leftShoulder", [0, 0.065, 0]],
      [0, "right", 2, "rightShoulder", [0, 0.065, 0]],
    ],
  );
  group(
    "Dance ripple",
    "Dance",
    7,
    [0, 1, 2, 3].map((i) => [
      i * 0.92,
      i * -0.18,
      14 - i * 8,
      {
        arms: [
          [-32, -18, 17 + i * 44],
          [-15, -38, 12 + i * 22],
        ],
        chest: [0, i * 9, -18 + i * 11],
        legs: [
          [-9, 18, 12],
          [0, 7, 8],
        ],
      },
    ]),
  );
  group(
    "Fan of five",
    "Portrait",
    0,
    [0, 1, -1, 2, -2].map((i) => [
      i * 0.61,
      -Math.abs(i) * 0.2,
      i * 11,
      {
        arms: [i >= 0 ? [-12, -12, 151 - i * 25] : rest, i <= 0 ? [-12, -12, 151 + i * 25] : rest],
        spine: [0, 0, -i * 8],
        head: [0, -i * 14],
        legs: [
          [0, 0, 6],
          [0, 6, 7, -3.5],
        ],
      },
      i ? "Wing " + i : "Center",
    ]),
  );
  const stack = Array.from({ length: 6 }, (_, i) => {
    const a = i * 60;
    return [
      -0.57 * Math.sin(rad(a)),
      -0.57 * Math.cos(rad(a)),
      a,
      {
        spine: 17,
        neck: 19,
        legs: [
          [-16, 19, 5, 0],
          [4, 8, 6],
        ],
        arms: [reach([0.012, 1.14 + i * 0.034, 0.54], [0.56, -1, 0], [-89], 2), rest],
      },
    ];
  });
  group(
    "Team hands in",
    "Everyday",
    22,
    stack,
    stack.slice(1).map((_, i) => [i + 1, "left", i, "leftHand", [0, 0, 0.036]]),
    ["team", "huddle"],
  );

  const both = (fn) => [fn(1), fn(-1)];
  const wrist = (x, y, z, s = 1, hand, curl) => reach([x, y, z], [s * 0.62, -1, -0.12], hand, curl);
  const waist = (s) => reach([s * 0.192, 1.036, 0.062], [s, -0.1, -0.55], [14, 0, -s * 23]);
  const face = (s) => wrist(s * 0.116, 1.522, 0.135, s, [-163, 10 * s, -s * 13]);
  const hair = (s) => reach([s * 0.12, 1.619, -0.094], [s, 0.65, 0.4], [-176], 21);
  const folded = both((s) => wrist(-s * 0.124, 1.187 + s * 0.048, 0.154, s));
  const up = [-164, -9, 11, 0, -6, 4],
    wing = [0, -7, 79, 0, 0, 4],
    fist = [-43, -85, 18, 0, 0, 67];
  const step = [
      [-25, 15, 3],
      [11, 18, 1, 4],
    ],
    run = [
      [-69, 58, 1, 13],
      [17, 79, 4, 18],
    ];
  const chair = { legs: [seat, seat], support: "Chair" };
  const low = { legs: [kneel, kneel], support: "Knees" };
  const lineLegs = [
    [-89, 2, 5, 12],
    [-89, 2, 5, 12],
  ];
  const lunge = [
    [-75, 91, 9],
    [28, 14, 11, -4],
  ];
  const wide = [
    [-22, 39, 26, -13, 24],
    [-22, 39, 26, -13, 24],
  ];
  const cross = [
    [-145, 147, 67, 59, 57],
    [-141, 152, 64, 59, 51],
  ];
  const runner = {
    legs: run,
    spine: 22,
    arms: [
      [54, -79, 6],
      [-55, -85, 4],
    ],
  };
  const sets = (style, rows) =>
    rows.forEach(([name, angle, spec, tags]) => solo(name, style, angle, spec, tags));

  sets("Everyday", [
    [
      "Step over a puddle",
      54,
      {
        legs: [
          [-53, 27, 8, 12],
          [18, 6, 1, 8],
        ],
        arms: [
          [26, -19, 24],
          [-39, -21, 21],
        ],
        head: 30,
        spine: 8,
      },
    ],
    [
      "Check a wristwatch",
      22,
      {
        head: [23, 15],
        neck: 17,
        arms: [
          wrist(-0.014, 1.209, 0.325),
          wrist(-0.066, 1.271, 0.36, -1, undefined, [35, 0, 52, 56, 65]),
        ],
      },
    ],
    [
      "Pull on a sleeve",
      -27,
      {
        chest: [0, -12],
        arms: [[-61, -14, 4], wrist(0.12, 1.203, 0.27, -1, undefined, 43)],
        head: [24, 30],
      },
    ],
    [
      "Look back mid-stride",
      -46,
      {
        legs: step,
        chest: [0, 37],
        neck: [0, 45],
        head: [3, 39],
        arms: [
          [26, -22],
          [-23, -26],
        ],
      },
    ],
    [
      "Stretch after waking",
      14,
      {
        arms: [up, [-147, -42, 32]],
        spine: [-16, 0, 14],
        head: [-14, 12],
        legs: [straight, [1, 13, 15, 26]],
      },
    ],
    [
      "Reach to a low shelf",
      56,
      {
        spine: 49,
        chest: [16, 14],
        legs: [
          [-45, 67, 4],
          [13, 9, 5],
        ],
        arms: [[-105, -12], waist(-1)],
        neck: -12,
      },
    ],
    [
      "Listen around a corner",
      10,
      {
        support: "Wall",
        spine: [0, 7, -25],
        chest: [5, 21, -9],
        head: [3, -24, 24],
        arms: [face(1), [-28, -82, 13]],
        legs: [
          [1, 4, 14],
          [0, 20, 21],
        ],
      },
    ],
  ]);
  sets("Portrait", [
    ["Hands behind the head", 34, { arms: both(hair), chest: -9, head: 10 }],
    ["Crossed arms with a shoulder drop", -24, { arms: folded, chest: [0, -15, 8], head: [2, 21, -12] }],
    [
      "Fingertips at the temple",
      27,
      { arms: [face(1), rest], head: [0, 6, -9], legs: [[-11, 28], straight] },
    ],
    ["Frame the face with both hands", 11, { arms: both(face), head: [-7, 6, 4] }],
    [
      "Clasped hands at the collarbone",
      25,
      { arms: both((s) => wrist(0.048 * s, 1.338, 0.185, s, [-152, 0, -24 * s], 41)), head: [16, -18] },
    ],
    [
      "Seated forward lean",
      36,
      {
        ...chair,
        spine: 26,
        neck: -18,
        legs: [
          [-90, 82, 18],
          [-86, 112, 17],
        ],
        arms: [
          [-41, -44],
          [-36, -51],
        ],
      },
    ],
    [
      "One elbow cradled",
      -20,
      { arms: [[-12, -121, 8], wrist(0.15, 1.035, 0.099, -1)], head: [-3, 21, 11] },
    ],
  ]);
  sets("Fashion", [
    [
      "Cross-step with hand at waist",
      18,
      {
        legs: [
          [-23, 12, -17],
          [3, 13, 0, 11],
        ],
        arms: [waist(1), [-18, -11]],
        chest: [0, -18, 6],
      },
    ],
    [
      "Asymmetric hip shift",
      21,
      {
        pelvis: [0, 5, 11],
        spine: [0, 0, -23],
        head: [0, -24, 9],
        legs: [
          [-26, 29, 19],
          [0, 0, 0, 0.75],
        ],
        arms: [rest, waist(-1)],
      },
    ],
    [
      "Look over a raised shoulder",
      124,
      {
        extra: { leftClavicle: [0, -7, 23] },
        neck: [-7, 46],
        head: [6, 37, -9],
        chest: [0, 26],
        arms: [[9, -24], wrist(0.041, 1.35, 0.203, -1)],
      },
    ],
    [
      "Long diagonal with a pointed toe",
      -18,
      {
        legs: [straight, [-12, 6, 37, 53]],
        spine: [0, 0, -21],
        arms: [
          [-9, -8, 131],
          [-14, -16, 24],
        ],
        head: [-11, -16],
      },
    ],
    [
      "Bent wrist above the brow",
      24,
      { arms: [wrist(0.153, 1.709, 0.164, 1, [-137, 12, -67]), waist(-1)], pelvis: [0, -15], head: -11 },
    ],
    [
      "S-curve with hands behind the back",
      -42,
      {
        pelvis: [0, -17, -8],
        spine: [-11, 14, 19],
        chest: [0, 15, -18],
        arms: [
          [49, -52, -14],
          [53, -54, -14],
        ],
        legs: [
          [0, 0, 1],
          [-8, 22, 8],
        ],
      },
    ],
    [
      "Seated ankle cross",
      21,
      {
        ...chair,
        legs: [
          [-92, 74, -1, 31, 21],
          [-91, 88, 1, 29, 20],
        ],
        extra: { leftKnee: [74, 0, -7], rightKnee: [88, 0, 7] },
        arms: [waist(1), [29, -17, 12]],
        chest: [0, -23],
      },
    ],
  ]);
  sets("Action", [
    [
      "Hard stop",
      57,
      {
        spine: -23,
        chest: [0, -18],
        legs: [
          [-41, 7],
          [0, 42, 12],
        ],
        arms: [
          [-36, -48, 35],
          [25, -65, 37],
        ],
      },
    ],
    ["Running high knee", 43, runner],
    [
      "Dive for a catch",
      68,
      {
        tilt: 65,
        support: "Airborne",
        arms: [up, [-151, -9]],
        legs: [
          [4, 22, 4, 32],
          [-20, 67, 8, 39],
        ],
        neck: -38,
      },
    ],
    [
      "Two-handed overhead throw",
      -38,
      {
        arms: [
          [-167, -62, -19, 0, 22, 46],
          [-168, -58, -18, 0, 23, 45],
        ],
        spine: -23,
        head: 15,
        legs: step,
      },
    ],
    [
      "Sideways dodge",
      13,
      { spine: [28, 0, -31], chest: [10, 19, -24], legs: wide, arms: [fist, [46, -23, 65]], neck: -21 },
    ],
    [
      "Low landing on one hand",
      35,
      {
        legs: [
          [-93, 122, 21, -32],
          [18, 83, 13, -20],
        ],
        extra: {
          upperChest: 16,
          leftHand: 8,
          leftIndex1: -25,
          leftMiddle1: -25,
          leftRing1: -25,
          leftLittle1: -25,
        },
        spine: 53,
        chest: [32, -10, -16],
        arms: [
          [-89.5, -3, 0, 0, -69, 0],
          [41, -11, 71],
        ],
        neck: -30,
        support: "Palm",
      },
    ],
    [
      "Climb onto a ledge",
      50,
      {
        support: "Wall",
        legs: [
          [-109, 110, 15],
          [6, 22],
        ],
        arms: [
          [-144, -14],
          [-44, -86],
        ],
        spine: 19,
        head: -31,
      },
    ],
  ]);
  sets("Dance", [
    [
      "Arabesque",
      62,
      {
        legs: [straight, [54, 3, 22, 48]],
        pelvis: 26,
        extra: { leftHip: -26 },
        spine: 14,
        arms: [
          [-144, -3],
          [8, -10, 79],
        ],
        neck: -31,
      },
    ],
    [
      "Spiral on tiptoe",
      30,
      {
        legs: [
          [0, 0, 0, 42, 0, -42],
          [-46, 83, 29, 49],
        ],
        spine: [-8, 30],
        chest: [0, 36],
        head: [0, 37],
        arms: [up, [-80, -29, 38]],
      },
    ],
    [
      "Low sweeping turn",
      20,
      {
        legs: [
          [-75, 136, 23, -48],
          [-12, 9, 61],
        ],
        spine: 42,
        chest: [12, 43],
        arms: [
          [-56, -6, 64],
          [25, -9, 76],
        ],
        head: [-17, 26],
      },
    ],
    [
      "Deep side bend",
      4,
      { legs: wide, spine: [0, 0, 32], chest: [-7, 0, 28], arms: [up, [8, -10, 13]], head: -16 },
    ],
    [
      "Open-chest arch",
      52,
      {
        spine: -31,
        chest: -24,
        neck: -28,
        arms: [
          [41, -12, 47],
          [47, -9, 51],
        ],
        legs: [
          [-36, 62, 8],
          [-34, 62, 9],
        ],
      },
    ],
    [
      "High kick with counterreach",
      46,
      {
        legs: [[-128, 4, 16, 42], straight],
        spine: -19,
        arms: [
          [32, -5, 56],
          [-101, -6, 28],
        ],
      },
    ],
    [
      "Fold into a lunge",
      63,
      {
        legs: lunge,
        spine: 46,
        chest: 23,
        arms: [
          [39, -8, 24],
          [-102, -16, 12],
        ],
        head: 19,
      },
    ],
  ]);
  sets("Yoga", [
    [
      "Half moon balance",
      15,
      {
        tilt: [0, 0, -63],
        legs: [
          [0, 0, 63],
          [0, 0, 28, 22],
        ],
        spine: [0, 0, -24],
        arms: [wing, wing],
        head: [-12, -32],
      },
    ],
    [
      "Twisted low lunge",
      43,
      {
        legs: [[-91.5, 90, 8, 1.5], kneel],
        spine: [33, 32],
        chest: [16, 38],
        arms: [wing, [-66, -8, 22]],
        neck: [-10, 25],
        support: "Knee",
      },
    ],
    [
      "Tree with arms overhead",
      5,
      {
        legs: [[-46, 117, 43, 47, 53], straight],
        arms: [
          [-170, -4, -6],
          [-170, -4, -6],
        ],
        spine: [0, 0, 6],
      },
    ],
    [
      "Triangle",
      9,
      {
        legs: [
          [0, 0, 62, 0, 6],
          [0, 0, 2],
        ],
        pelvis: [0, 0, -28],
        spine: [0, 0, -31],
        chest: [0, 0, -25],
        arms: [wing, wing],
        neck: [-13, -43],
      },
    ],
    [
      "Boat",
      65,
      {
        support: "Seat",
        legs: [
          [-88, 4, 1, 22],
          [-88, 4, 1, 22],
        ],
        tilt: -38,
        arms: [
          [-48, -4],
          [-48, -4],
        ],
        neck: 19,
      },
    ],
    [
      "Three-legged downward dog",
      69,
      {
        support: "Palms",
        tilt: 135,
        legs: [
          [-97, 4, 2, -28],
          [32, 0, 3, 41],
        ],
        arms: [
          [-173, -5, 2, 0, -42, 0],
          [-173, -5, 2, 0, -42, 0],
        ],
        neck: 11,
      },
    ],
    [
      "Bridge",
      64,
      {
        support: "Shoulders",
        tilt: -113,
        legs: [
          [16, 105, 3, -7.75],
          [16, 105, 3, -7.75],
        ],
        spine: -21,
        neck: 45,
        head: 19,
        arms: [
          [46, -4, 4],
          [46, -4, 4],
        ],
      },
    ],
  ]);
  sets("Floor", [
    [
      "Cross-legged forward fold",
      34,
      {
        support: "Seat",
        legs: cross,
        spine: 43,
        chest: 26,
        arms: [
          [-127, -7],
          [-122, -14],
        ],
        head: 18,
      },
    ],
    [
      "Side lounge on one elbow",
      34,
      {
        support: "Side",
        tilt: [0, 0, -88],
        spine: [0, 0, 32],
        legs: [
          [0, 6, -2, -6],
          [-43, 67, 11],
        ],
        arms: [[-21, -99, -4], waist(-1)],
        head: [0, 0, 24],
      },
    ],
    [
      "Prone reading",
      58,
      {
        support: "Belly",
        tilt: 90,
        spine: -29,
        chest: -16,
        legs: [
          [0, 106, 4, 27],
          [4, 86, 3, 35],
        ],
        arms: [
          [-43, -96, 3],
          [-43, -96, 3],
        ],
        neck: -20,
      },
    ],
    [
      "Kneeling reach behind",
      -56,
      { ...low, spine: -15, chest: [-12, -29], arms: [up, [42, -19, 21]], head: [-16, -34] },
    ],
    [
      "Seated knees to chest",
      46,
      {
        support: "Seat",
        legs: [
          [-144.5, 125.5, 4],
          [-144.5, 125.5, 4],
        ],
        arms: both((s) => wrist(s * 0.137, 1.121, 0.345, s)),
        head: 16,
      },
    ],
    [
      "Opposite arm and leg balance",
      53,
      {
        support: "Knee",
        tilt: 83,
        legs: [
          [-82, 92, 4, 66],
          [7, 3, 3, 33],
        ],
        arms: [up, [-91, -12, 0, 0, -78, 0]],
        neck: -16,
      },
    ],
    [
      "Supine with one knee drawn in",
      55,
      {
        support: "Back",
        tilt: -90,
        legs: [[-121, 109, 8], straight],
        arms: both((s) => wrist(0.134 + s * 0.124, 1.113, 0.352, s)),
        head: 12,
      },
    ],
  ]);
  const pair = (name, style, d, a, b, ya = 80, yb = -80, depth = 0, links = [], angle = 18) =>
    group(
      name,
      style,
      angle,
      [
        [-d / 2, 0, ya, a, "Lead"],
        [d / 2, depth, yb, b, "Partner"],
      ],
      links,
    );
  const touch = (side, joint, offset = [0, 0.05, 0]) => [[1, side, 0, joint, offset]];
  const shake = { arms: [rest, wrist(-0.035, 1.154, 0.463, -1, [-84, 72], 34)] };
  const high = { arms: [wrist(0.06, 1.774, 0.34, 1, [-175], 0), rest] };
  const twist = { arms: [up, wing], spine: [0, 26], legs: [[-18, 48, 23, 38], straight] };
  const greeting = { arms: [[-96, -55, 19], waist(-1)], head: [3, 12, -7] };
  const seated = {
    support: "Seat",
    legs: cross,
    arms: [
      [-32, -34],
      [-34, -22],
    ],
  };
  const support = {
    legs: [
      [-41, 66, 10],
      [8, 9, 6],
    ],
    spine: 17,
    arms: [
      [-42, -36],
      [-48, -52],
    ],
  };
  pair(
    "Handshake",
    "Everyday",
    1.02,
    shake,
    { ...shake, legs: step, head: 8 },
    90,
    -90,
    0,
    touch("right", "rightHand", [0, 0, 0.046]),
  );
  pair(
    "Passing high five",
    "Everyday",
    0.64,
    { ...high, legs: step },
    {
      ...high,
      legs: [
        [4, 14],
        [-39, 52],
      ],
      spine: 6,
    },
    80,
    -86,
    -0.09,
    touch("left", "leftHand", [0, 0, -0.043]),
  );
  pair(
    "Walking arm in arm",
    "Everyday",
    0.55,
    { legs: step, arms: [[-9, -85, 9], rest] },
    { legs: [step[1], step[0]], arms: [rest, wrist(-0.29, 1.1, 0.16, -1)] },
    4,
    -7,
    0,
    touch("right", "leftElbow", [0, -0.038, 0.07]),
  );
  pair(
    "Hands on shoulders from behind",
    "Everyday",
    0.03,
    { head: [2, 33], arms: folded },
    {
      head: [0, -25],
      arms: [
        [-74, -21],
        [-84, -24],
      ],
    },
    0,
    0,
    -0.45,
    [...touch("left", "leftShoulder"), ...touch("right", "rightShoulder")],
    44,
  );
  pair(
    "Share a secret",
    "Everyday",
    0.5,
    { head: [5, -18, -9], arms: [rest, waist(-1)] },
    { spine: [0, 0, 22], neck: [7, -15, 14], arms: [rest, face(-1)] },
    -8,
    -58,
    -0.08,
  );
  pair(
    "Back-to-back lean",
    "Portrait",
    0.33,
    { arms: folded, spine: -7, legs: step },
    { arms: both(waist), spine: -4, head: [0, 34] },
    -90,
    90,
  );
  pair(
    "Seated conversation",
    "Portrait",
    1.43,
    {
      ...chair,
      spine: 24,
      arms: [
        [-21, -44],
        [-24, -35],
      ],
    },
    { ...chair, arms: [face(1), rest], spine: -6 },
    67,
    -62,
  );
  pair(
    "Side hug",
    "Portrait",
    0.49,
    { arms: [rest, waist(-1)], head: [0, 8, -12] },
    { arms: [rest, [-33, -64, 35]], head: [0, -9, 12] },
    13,
    -15,
    -0.14,
    touch("right", "rightShoulder", [0.03, 0.05, -0.02]),
  );
  pair(
    "One up and one kneeling",
    "Portrait",
    0.63,
    { ...low, arms: folded, head: [-19, 39] },
    { arms: [waist(1), rest], head: [27, -34] },
    20,
    -8,
  );
  pair(
    "Shoulder to shoulder laughing",
    "Portrait",
    0.48,
    { head: [-26, 36], arms: [rest, [-9, -107]], spine: [0, 0, -11] },
    { head: [-15, -24], spine: [16, 0, 12], arms: [waist(1), rest] },
    9,
    -9,
    0.12,
  );
  pair(
    "Help someone up",
    "Action",
    0.88,
    { ...low, arms: [rest, [-117, -23]], head: -28 },
    support,
    86,
    -85,
    0.04,
    touch("left", "rightHand", [0, 0, -0.045]),
  );
  pair(
    "Partner stretch",
    "Action",
    1.29,
    { legs: [[-92, 4, 3, 27], straight], arms: [wing, wing] },
    { ...support, spine: 23 },
    90,
    -90,
    0,
    touch("right", "leftFoot", [0, -0.05, 0]),
  );
  pair(
    "Relay pass",
    "Action",
    0.26,
    { ...runner, arms: [[-91, -17], rest] },
    { legs: step, arms: [rest, [54, -17]], head: [0, -42], chest: [0, -24] },
    0,
    0,
    0.94,
    touch("right", "leftHand", [0, 0.043, 0]),
    66,
  );
  pair(
    "Two-person counterbalance",
    "Action",
    0.79,
    {
      spine: -19,
      arms: [
        [-70, -6],
        [-71, -6],
      ],
      legs: wide,
    },
    {
      spine: -15,
      arms: [
        [-72, -12],
        [-70, -11],
      ],
      legs: [
        [-42, 69, 9],
        [-42, 69, 9],
      ],
    },
    90,
    -90,
    0,
    [...touch("left", "rightHand", [0, 0.045, 0]), ...touch("right", "leftHand", [0, 0.045, 0])],
  );
  pair(
    "Catch a stumbling partner",
    "Action",
    0.88,
    {
      spine: 44,
      legs: step,
      arms: [
        [-79, -26],
        [32, -19, 35],
      ],
    },
    support,
    79,
    -80,
    0,
    touch("left", "rightShoulder", [0, 0.035, 0.048]),
  );
  pair(
    "Guide a turn",
    "Dance",
    0.73,
    { ...high, legs: lunge },
    { ...twist, arms: [up, wing] },
    74,
    2,
    0.07,
    touch("right", "leftHand", [0, 0.034, 0]),
  );
  pair(
    "Mirror dance",
    "Dance",
    1.49,
    { arms: [wing, up], legs: [straight, [-56, 104, 33, 47]] },
    { arms: [up, [0, -12, 64]], legs: [[-33, 76, 39, 42], straight] },
    12,
    -14,
  );
  pair(
    "Hands forming an arch",
    "Dance",
    0.89,
    { arms: [[-8, -6, 143], wing] },
    {
      arms: [
        [-21, -8, 47],
        [-6, -6, 143],
      ],
      legs: step,
    },
    0,
    0,
    0,
    touch("right", "leftHand", [0.045, 0, 0]),
  );
  pair(
    "Floor duet",
    "Floor",
    1.07,
    { ...seated, arms: [up, wing], spine: [0, 0, -24] },
    { ...low, arms: [wing, up], spine: [0, 0, 23] },
    -24,
    14,
    0.26,
  );

  const row = (specs, space = 0.84, depth = 0) =>
    specs.map((spec, i) => [i * space, i * depth, 0, spec]);
  const ring = (n, r, fn) =>
    Array.from({ length: n }, (_, i) => {
      const a = (360 * i) / n;
      return [-r * Math.sin(rad(a)), -r * Math.cos(rad(a)), a, fn(i)];
    });
  const squat = {
    extra: { leftAnkle: [-50, 0, -7], rightAnkle: [-50, 0, 7] },
    legs: [
      [-68, 118, 19],
      [-68, 118, 19],
    ],
    spine: 31,
    arms: [
      [-74, -16],
      [-62, -39],
    ],
  };
  const jump = {
    legs: [
      [-72, 105, 18, 28],
      [13, 77, 7, 35],
    ],
    arms: [up, wing],
    support: "Airborne",
  };
  const sideBend = (s) => ({
    spine: [0, 0, s * 31],
    chest: [0, 0, s * 17],
    legs: wide,
    arms: s > 0 ? [up, rest] : [rest, up],
  });
  const reachUp = { ...low, arms: [up, up], spine: -17 };
  const rows = (n, fn, spacing = 0.75) =>
    Array.from({ length: n }, (_, i) => [i * spacing, -(i % 2) * 0.63, 0, fn(i)]);
  group("Relay runner between two teammates", "Action", 27, [
    [0, 0, 0, runner],
    [-0.87, -0.6, 28, high],
    [0.87, 0.18, -34, greeting],
  ]);
  group("Friends on a step", "Portrait", 18, [
    [0, 0, 6, chair],
    [0.66, 0, -14, { ...chair, arms: folded }],
    [-0.55, -0.47, 16, greeting],
  ]);
  group("Two dancers frame a turn", "Dance", 4, row([sideBend(-1), twist, sideBend(1)], 1.21));
  group("Low central crouch and two reaches", "Action", 12, [
    [0, 0, 0, squat],
    [0.73, -0.29, 35, high],
    [-0.73, -0.29, -35, { arms: [rest, up] }],
  ]);
  group(
    "Seated triangle",
    "Floor",
    36,
    ring(
      3,
      0.89,
      (i) =>
        [
          seated,
          { ...seated, arms: [up, [-37, -52]] },
          {
            ...seated,
            spine: 23,
            arms: [
              [-69, -35],
              [-68, -33],
            ],
          },
        ][i],
    ),
  );
  group(
    "Running start in staggered lanes",
    "Action",
    -17,
    row([support, squat, runner, { ...runner, arms: [fist, rest], spine: 36 }], 0.84, 0.54),
  );
  group(
    "Two seated and two standing",
    "Portrait",
    2,
    rows(4, (i) => [chair, greeting, { ...chair, arms: folded }, { arms: both(waist) }][i], 0.57),
  );
  group("Crossing paths", "Everyday", 21, [
    [-0.82, 0, 79, { legs: step }],
    [0.68, -0.24, -74, { legs: step, arms: folded }],
    [0, 0.67, 22, greeting],
    [0, -0.96, 155, runner],
  ]);
  group(
    "Four-way floor stretch",
    "Floor",
    38,
    ring(4, 1.17, (i) => ({
      ...seated,
      legs: lineLegs,
      spine: 15 + i * 9,
      arms: [[-90 - i * 9], [-86 - i * 8]],
    })),
  );
  group(
    "Two linked turns",
    "Dance",
    7,
    row([{ arms: [up, rest] }, twist, { ...high, legs: wide }, { ...twist, arms: [wing, up] }], 0.67),
    [
      [1, "right", 0, "leftHand", [0.04, 0, 0]],
      [3, "right", 2, "leftHand", [0, 0.04, 0]],
    ],
  );
  group(
    "Staggered band portrait",
    "Portrait",
    10,
    rows(
      5,
      (i) => [greeting, low, { arms: folded }, { ...chair, spine: 22 }, { arms: both(waist) }][i],
      0.63,
    ),
  );
  group(
    "Staggered jumping sequence",
    "Action",
    17,
    row([squat, support, jump, { ...jump, legs: run, arms: [up, up] }, runner], 1.07, -0.19),
  );
  group(
    "Seated semicircle",
    "Portrait",
    4,
    [-2, -1, 0, 1, 2].map((i) => [
      i * 0.66,
      i * i * 0.17,
      -i * 24,
      { ...chair, arms: [folded, both(waist), [face(1), rest], [rest, rest], [waist(1), rest]][i + 2] },
    ]),
  );
  group(
    "Alternating side bends",
    "Yoga",
    14,
    rows(5, (i) => sideBend(i % 2 ? 1 : -1), 1.04),
  );
  group("Two pairs and a soloist", "Dance", 9, [
    [-2.06, 0, 60, high],
    [-1.11, 0.14, -51, twist],
    [0, 0.64, 0, jump],
    [1.21, 0.13, 44, twist],
    [2, 0, -65, greeting],
  ]);
  group(
    "Two staggered rows",
    "Portrait",
    0,
    rows(6, (i) => [low, greeting, chair, { arms: folded }, seated, { arms: both(waist) }][i], 0.48),
  );
  group(
    "Dancers in a V",
    "Dance",
    11,
    [-3, -2, -1, 1, 2, 3].map((i) => [
      i * 0.95,
      -Math.abs(i) * 0.79,
      12 * i,
      { arms: i < 0 ? [up, wing] : [wing, up], legs: step, spine: [0, 0, i * 5] },
    ]),
  );
  group(
    "Three conversation pairs",
    "Everyday",
    23,
    [-1, 0, 1].flatMap((i) => [
      [i * 1.64, 0, 51, greeting],
      [i * 1.64 + 0.79, i * 0.39, -55, { arms: i ? folded : both(waist), head: 8 * i }],
    ]),
  );
  group(
    "Floor-to-standing wave",
    "Dance",
    13,
    row([seated, low, squat, support, high, { arms: [up, up] }], 0.78, -0.1),
  );
  group(
    "Six runners rounding a bend",
    "Action",
    27,
    Array.from({ length: 6 }, (_, i) => [
      i * 0.85,
      i * i * 0.135,
      59 - i * 14,
      { ...runner, legs: i % 2 ? step : run, spine: [19, 0, -4 * i] },
    ]),
  );

  function partial(name, style, joints, angle = 23, tags = []) {
    entry(
      name,
      style,
      angle,
      [
        {
          label: "Figure",
          support: "Partial",
          offset: [0, 0, 0],
          rotation: identity,
          joints,
          poles: {},
          contacts: {},
        },
      ],
      ["gesture", ...tags],
      true,
    );
  }
  for (const [name, a] of [
    ["Relaxed curl", 21],
    ["Flat palm", 0],
    ["Loose fist", 77],
    ["Point", [48, 0, 76, 79, 74]],
    ["Precision pinch", [60, 52, 26, 21, 12]],
    ["Spread fingers", 4],
  ]) {
    const j = { leftHand: identity, leftWrist: identity };
    curl(j, "left", a);
    if (name === "Spread fingers") digits.forEach((d, i) => (j["left" + d + 1] = q(0, 0, (i - 2) * 13)));
    if (name === "Precision pinch") {
      j.leftThumb1 = q(43, -26, 14);
      j.leftIndex1 = q(62, 1, -3);
    }
    partial(name, "Hand", j, -44);
  }
  partial("Straight index", "Finger", {
    leftIndex1: identity,
    leftIndex2: identity,
    leftIndex3: identity,
  });
  partial("Curled little finger", "Finger", {
    leftLittle1: q(48),
    leftLittle2: q(84),
    leftLittle3: q(51),
  });
  partial("Tucked thumb", "Finger", {
    leftThumb1: q(22, -38, 43),
    leftThumb2: q(37),
    leftThumb3: q(27),
  });
  partial("Bent middle knuckle", "Finger", { leftMiddle2: q(83) }, 68);
  partial("Wrist flexion", "Hand", { leftWrist: q(59) }, 69);
  partial("Elbow bend", "Arm", { leftElbow: q(-93) }, 59);
  const fold = body(model, { arms: folded }).joints;
  partial(
    "Folded arms",
    "Arm",
    Object.fromEntries(Object.entries(fold).filter(([k]) => /Shoulder|Elbow|Wrist/.test(k))),
  );
  partial("One arm overhead", "Arm", {
    leftClavicle: q(0, 0, 13),
    leftShoulder: q(-151),
    leftElbow: q(-17),
  });
  partial("Shoulders raised", "Arm", { leftClavicle: q(0, 0, 24), rightClavicle: q(0, 0, -24) });
  partial("Head tilted with neck turn", "Portrait", { head: q(6, 13, -18), neck: q(0, 28) });
  partial("Torso countertwist", "Portrait", { pelvis: q(0, -19), spine: q(0, 21), chest: q(0, 27) });
  partial("Two arms framing the head", "Arm", {
    leftShoulder: q(-141, 3, 29),
    rightShoulder: q(-141, -3, -29),
    leftElbow: q(-76),
    rightElbow: q(-76),
  });
  partial("Bent knee", "Leg", { leftKnee: q(102) }, 58);
  partial("Crossed ankles", "Leg", { leftHip: q(-14, 0, -14), rightHip: q(4, 0, 11) });
  partial("Turned-out leg", "Leg", { leftHip: q(-21, 48, 25), leftKnee: q(27) });
  partial(
    "Wide squat stance",
    "Leg",
    Object.fromEntries(
      Object.entries(body(model, { legs: wide }).joints).filter(([k]) => /Hip|Knee|Ankle/.test(k)),
    ),
  );
  partial("Pointed foot", "Foot", { leftAnkle: q(53), leftToes: q(14) }, 71);
  partial("Toes lifted", "Foot", { leftToes: q(-39) }, 71);

  const pocket = (s) => reach([s * 0.148, 0.96, 0.113], [s, 0, -0.75], [5, 0, -s * 22], 36);
  const floorSit = { support: "Seat", legs: lineLegs };
  const tucked = [-127, 117, 13];
  const pray = both((s) => wrist(s * 0.048, 1.267, 0.244, s, [-161], 3));
  const prone = { tilt: 90, support: "Belly" };
  const back = { tilt: -90, support: "Back" };
  const push = [-76, -8, 0, 0, -72, 2];
  sets("Everyday", [
    [
      "Pull off a boot",
      42,
      {
        ...chair,
        legs: [[-120, 88, 34, 8, 50], seat],
        spine: 33,
        head: 22,
        arms: [wrist(0.182, 0.96, 0.51), wrist(-0.02, 0.986, 0.507, -1, undefined, 49)],
      },
    ],
    [
      "Tuck a phone to one ear",
      26,
      {
        arms: [face(1), pocket(-1)],
        head: [8, 13, -21],
        extra: { leftClavicle: [0, 6, 14] },
        legs: step,
      },
    ],
    [
      "Balance with shopping bags",
      -17,
      {
        legs: [
          [-43, 45, 18],
          [2, 7],
        ],
        spine: [3, -9, 19],
        arms: [
          [14, -28, 32, 0, 0, 68],
          [-15, -11, 21, 0, 0, 72],
        ],
        head: [18, 0, -16],
      },
    ],
    [
      "Wring out a towel",
      30,
      {
        arms: [
          wrist(0.064, 1.095, 0.385, 1, [-74, -61], 59),
          wrist(-0.093, 1.108, 0.367, -1, [-86, 73], 64),
        ],
        spine: 14,
        head: 23,
        legs: wide,
      },
    ],
    [
      "Tuck a shirt into jeans",
      -39,
      { arms: [pocket(1), [24, -57, -7, 2, 13, 38]], spine: [9, 0, -16], pelvis: [0, 24], head: 14 },
    ],
    [
      "Crouch to pick up keys",
      42,
      {
        ...squat,
        spine: 54,
        chest: 21,
        arms: [
          [-83, -8, 4, 0, 19, 26],
          [-25, -44],
        ],
        head: 6,
      },
    ],
    [
      "Swing a backpack on",
      36,
      { legs: step, chest: [11, 39], arms: [hair(1), [43, -72, 38]], head: [13, 23] },
    ],
    [
      "Hail a ride",
      -12,
      {
        arms: [[-16, -11, 128, 0, 9, 2], pocket(-1)],
        chest: [-8, 24],
        head: [-6, 31],
        legs: [
          [0, 8, 12],
          [-16, 22, 6],
        ],
      },
    ],
  ]);
  sets("Portrait", [
    ["Hand behind neck", 19, { arms: [hair(1), pocket(-1)], head: [14, -28, 16], spine: [0, -12, -8] }],
    [
      "Peeking through fingers",
      25,
      {
        arms: [wrist(0.058, 1.567, 0.158, 1, [-162], 0), rest],
        extra: { leftIndex1: [0, 0, -19], leftMiddle1: [0, 0, 9], leftRing1: [0, 0, 18] },
        head: [6, 17],
      },
    ],
    [
      "Head resting on folded arms",
      57,
      {
        ...chair,
        spine: 51,
        chest: 31,
        neck: [0, -44],
        head: [2, -29],
        arms: both((s) => wrist(-s * 0.127, 1.091, 0.493 + s * 0.067, s)),
      },
    ],
    [
      "Laugh with hand over mouth",
      -23,
      {
        head: [-18, -21],
        arms: [waist(1), wrist(-0.07, 1.494, 0.138, -1, [-148, 12, 19], 22)],
        chest: -5,
      },
    ],
    [
      "Hands tucked under chin",
      9,
      {
        ...chair,
        arms: both((s) => wrist(s * 0.062, 1.462, 0.132, s, [-151, 0, -20 * s], 57)),
        head: [13, 0, 8],
      },
    ],
    ["Kneeling profile with clasped hands", 65, { ...low, arms: pray, head: [19, -12], spine: 9 }],
    [
      "Hug one knee on a stool",
      37,
      {
        ...chair,
        legs: [tucked, [-86, 103, 7]],
        arms: both((s) => wrist(0.165 + 0.142 * s, 1.117, 0.341, s)),
        head: [10, 0, -17],
      },
    ],
    [
      "Lean on a windowsill",
      -49,
      {
        support: "Wall",
        spine: 33,
        chest: [-7, -18],
        neck: -18,
        arms: [
          [-28, -82, 7],
          [-24, -88, 3],
        ],
        legs: [straight, [16, 39, 3, 28]],
      },
    ],
  ]);
  sets("Fashion", [
    [
      "Two hands in jacket pockets",
      14,
      {
        arms: both(pocket),
        legs: [[2, 6, 19], straight],
        pelvis: [0, 19, 6],
        chest: [0, -29, -9],
        head: -9,
      },
    ],
    [
      "Heel raised against a wall",
      55,
      {
        support: "Wall",
        legs: [[-25, 92, 25, 23, 14], straight],
        arms: [waist(1), pocket(-1)],
        spine: -9,
        head: [9, -34],
      },
    ],
    [
      "Adjust a cuff mid-stride",
      33,
      {
        legs: step,
        arms: [wrist(0.008, 1.052, 0.334), wrist(-0.085, 1.062, 0.321, -1, undefined, 41)],
        chest: [3, -15],
        head: 28,
      },
    ],
    [
      "Hold a hat brim in the wind",
      -32,
      {
        arms: [wrist(0.184, 1.691, 0.112, 1, [-121], 45), [37, -13, 44]],
        chest: [18, 31, -12],
        legs: wide,
        head: -11,
      },
    ],
    [
      "Floor-length skirt sweep",
      4,
      {
        arms: [
          [4, -28, 48, 0, 0, 54],
          [22, -21, 31, 0, 0, 56],
        ],
        chest: [-8, -36],
        pelvis: [0, 19],
        legs: [
          [-18, 22, 17],
          [3, 23, -9, 42],
        ],
        head: [16, -24],
      },
    ],
    [
      "Arch over a chair back",
      55,
      {
        ...chair,
        spine: -28,
        chest: -26,
        neck: -26,
        arms: [
          [-140, -34, 21],
          [29, -24, 37],
        ],
        legs: [[-94, 42, 7, 56], seat],
      },
    ],
    [
      "Knee turned in with raised elbows",
      11,
      {
        legs: [[-28, 44, -14, 17, -16], straight],
        arms: [hair(1), face(-1)],
        chest: [0, 11, 17],
        head: [11, -14, -16],
      },
    ],
    [
      "Hands gathering hair high",
      -40,
      {
        arms: both((s) => reach([s * 0.045, 1.765, -0.07], [s, 0.8, 0.4], [-174], 35)),
        head: 18,
        legs: [straight, [4, 21, 7, 23]],
      },
    ],
  ]);
  const plankArm = [-90, 0, 0, 0, -78, 0];
  sets("Action", [
    [
      "Vault with both hands",
      48,
      {
        tilt: 87,
        support: "Palms",
        arms: [plankArm, plankArm],
        legs: [
          [-65, 109, 38, 34],
          [-43, 86, -13, 29],
        ],
        pelvis: [3, 0, 0],
        neck: -36,
      },
    ],
    [
      "Tuck jump",
      61,
      {
        support: "Airborne",
        legs: [tucked, tucked],
        spine: 31,
        head: 16,
        arms: [
          [-62, -32, 11],
          [-64, -29, 11],
        ],
      },
    ],
    [
      "Slide onto one hip",
      33,
      {
        support: "Side",
        legs: [
          [-94, 4, 21],
          [-134, 93, 14],
        ],
        spine: [-15, 0, 31],
        arms: [wing, [39, -82, 7]],
        head: [11, 24],
      },
    ],
    [
      "Freestyle stroke with head turned",
      44,
      {
        ...prone,
        support: "Airborne",
        arms: [up, [52, -79, 47]],
        chest: [0, -31],
        neck: [-11, -49],
        legs: [
          [7, 3, 2, 42],
          [-13, 12, 4, 47],
        ],
      },
    ],
    [
      "Brace against the wind",
      67,
      { legs: lunge, arms: [fist, [23, -25, 33]], spine: 35, chest: [8, -34], head: -18 },
    ],
    [
      "Goalkeeper low save",
      10,
      {
        tilt: [0, 0, -62],
        support: "Airborne",
        spine: [25, 0, -18],
        arms: [up, [-149, -7, 33]],
        legs: [
          [28, 43, 21, 11],
          [-21, 18, 12, 22],
        ],
        neck: -28,
      },
    ],
    [
      "Skater crossover",
      26,
      {
        legs: [
          [-49, 67, -28, 4],
          [14, 12, 41],
        ],
        spine: [51, 0, -17],
        arms: [
          [24, -9, 77],
          [-74, -22, 29],
        ],
        neck: -32,
      },
    ],
    [
      "Push against a heavy door",
      50,
      {
        support: "Wall",
        arms: [push, push],
        spine: 24,
        legs: [
          [-35, 55, 9],
          [29, 8, 9, -16],
        ],
        neck: -14,
      },
    ],
  ]);
  const freeze = {
    tilt: [96, 0, 27],
    support: "Palm",
    legs: [
      [-98, 105, 39, 33],
      [36, 12, 13, 33],
    ],
    arms: [
      [-81, -24, 13, 0, -63],
      [-102, -12, 6, 0, -63],
    ],
    neck: -24,
    extra: { leftHand: -18 },
  };
  sets("Dance", [
    [
      "Retiré balance",
      8,
      {
        legs: [
          [-66, 125, 41, 58, 45],
          [0, 0, 0, 26, 0, -26],
        ],
        arms: [[-168, -26, 16], wing],
        neck: [0, -32],
      },
    ],
    [
      "Kneeling spiral",
      37,
      { ...low, spine: [12, 31, 16], chest: [0, 37, 8], arms: [[-26, -9, 67], up], head: [-11, 41] },
    ],
    [
      "Partnerless waltz frame",
      -26,
      {
        legs: step,
        arms: [
          [-59, -46, 45],
          [-34, -88, 61],
        ],
        spine: [-13, -22],
        head: [-9, 38, 14],
      },
    ],
    ["Low breakdance freeze", 38, freeze],
    [
      "Side leap with tucked leg",
      18,
      {
        support: "Airborne",
        legs: [
          [-14, 4, 69, 49],
          [-57, 112, 36, 32],
        ],
        arms: [wing, up],
        chest: [0, 0, 22],
      },
    ],
    [
      "Deep second-position plié",
      14,
      {
        extra: { leftAnkle: [-49, 0, -12.5], rightAnkle: [-49, 0, 12.5] },
        legs: [
          [-53, 107, 29, -49, 7],
          [-53, 107, 29, -49, 7],
        ],
        arms: [
          [-47, -32, 24],
          [-47, -32, 24],
        ],
        head: [0, 21],
      },
    ],
    [
      "Body wave with trailing arms",
      54,
      {
        pelvis: 21,
        spine: -32,
        chest: -15,
        neck: 39,
        arms: [
          [51, -16, 16],
          [47, -8, 21],
        ],
        legs: [
          [-44, 54, 4],
          [7, 12],
        ],
      },
    ],
    [
      "Heel-toe shuffle",
      32,
      {
        legs: [
          [-24, 15, 12, -28],
          [1, 21, -4, 31, 0, -48],
        ],
        arms: [
          [-23, -56, 18],
          [28, -44, 31],
        ],
        spine: [14, 14, 9],
      },
    ],
  ]);
  const inverted = {
    tilt: 180,
    support: "Palms",
    arms: [
      [-170, -8, 2, 0, -75, 1],
      [-170, -8, 2, 0, -75, 1],
    ],
    neck: -24,
    legs: [
      [3, 0, 2, 26],
      [-9, 7, 2, 21],
    ],
  };
  sets("Yoga", [
    [
      "Eagle balance",
      28,
      {
        legs: [
          [-47, 61, 3],
          [-68, 99, -22, 18, -31],
        ],
        arms: both((s) => wrist(-s * 0.061, 1.447, 0.279, s, [-168])),
        spine: 11,
      },
    ],
    [
      "Revolved chair",
      41,
      {
        legs: [
          [-54, 91, 0],
          [-54, 91, 0],
        ],
        spine: [31, 32],
        chest: [10, 37],
        arms: [
          [-40, -90, 16],
          [-44, -93, 17],
        ],
        neck: [-13, 29],
      },
    ],
    [
      "Forearm stand",
      55,
      {
        ...inverted,
        support: "Forearms",
        arms: [
          [-161, -88, 1],
          [-161, -88, 1],
        ],
        spine: -13,
        legs: [
          [-32, 21, 0, 38],
          [22, 17, 0, 39],
        ],
      },
    ],
    [
      "Pigeon fold",
      51,
      {
        support: "Knee",
        pelvis: 42,
        spine: 42,
        chest: 13,
        legs: [
          [-142, 147, 24, 59, 65],
          [45, 2, 2, 72],
        ],
        arms: [up, up],
      },
    ],
    [
      "Reverse warrior",
      26,
      {
        legs: [
          [-54, 88, 42, -24, 42],
          [3, 6, 40],
        ],
        spine: [-13, 0, 30],
        chest: [-13, 0, 15],
        arms: [up, [7, -14, 16]],
        head: -31,
      },
    ],
    [
      "Camel",
      61,
      {
        ...low,
        legs: [
          [-2, 106, 5, 59],
          [-2, 106, 5, 59],
        ],
        pelvis: -12,
        spine: -31,
        chest: -19,
        neck: -33,
        arms: [
          [68, -6, -8],
          [68, -6, -8],
        ],
      },
    ],
    [
      "Seated half spinal twist",
      33,
      {
        ...floorSit,
        legs: [
          [-138, 107, -13],
          [-145, 147, 67, 65, 57],
        ],
        spine: [0, 31],
        chest: [0, 34],
        neck: [0, 34],
        arms: [
          [49, -16, 18],
          [-61, -54, 23],
        ],
      },
    ],
    [
      "Side plank with lifted leg",
      21,
      {
        support: "Palm",
        tilt: [0, 0, -64.5],
        extra: { leftHand: [0, 0, -22] },
        legs: [
          [0, 0, 5],
          [0, 0, 41, 26],
        ],
        arms: [[0, -7, 45, 0, [0, 0, -40]], wing],
        head: [0, -32, 16],
      },
    ],
  ]);
  sets("Floor", [
    [
      "Curl on one side",
      41,
      {
        tilt: [0, 0, 74],
        support: "Side",
        spine: 35,
        legs: [
          [-81, 118],
          [-92, 112, -2, -20, 16],
        ],
        head: 24,
        arms: [
          [-72, -78],
          [-114, -51, -5, -10],
        ],
      },
    ],
    [
      "Shin box sit",
      34,
      {
        ...floorSit,
        legs: [
          [-145, 148, 67, 65, 57],
          [-32, 149, 53, 65, -45],
        ],
        arms: [
          [-27, -39, 12],
          [38, -16, 27],
        ],
        chest: [0, -34],
      },
    ],
    [
      "Crab reach",
      52,
      {
        support: "Palm",
        tilt: -56,
        legs: [
          [-62, 108, 16],
          [-65, 111, 19],
        ],
        arms: [up, [69, -6, 4, 0, -72]],
        extra: { rightHand: -11 },
        chest: [-14, 12, 12],
        head: -13,
      },
    ],
    [
      "Kneel with forehead down",
      66,
      {
        support: "Knees",
        pelvis: 65,
        spine: 43,
        legs: [
          [-108, 134, 8, 65],
          [-108, 134, 8, 65],
        ],
        arms: [
          [-169, -14, 5],
          [-169, -14, 5],
        ],
        neck: 27,
      },
    ],
    [
      "Prone swimmer hold",
      64,
      {
        ...prone,
        spine: -22,
        arms: [up, up],
        legs: [
          [21, 5, 5, 47],
          [21, 5, 5, 47],
        ],
        neck: 14,
      },
    ],
    [
      "Scissor legs on back",
      54,
      {
        ...back,
        legs: [
          [-103, 4, 8, 42],
          [-21, 3, 1, 39],
        ],
        arms: [
          [9, -6, 24],
          [9, -6, 24],
        ],
        neck: 18,
      },
    ],
    [
      "Half roll onto a shoulder",
      29,
      {
        tilt: -152,
        support: "Shoulders",
        legs: [
          [-105, 24, 10, 33],
          [-48, 34, 17, 34],
        ],
        spine: 26,
        neck: 39,
        head: 9,
        arms: [
          [52, -21, 24],
          [-103, -14, 48],
        ],
      },
    ],
    [
      "Seated straddle reach",
      21,
      {
        ...floorSit,
        legs: [
          [-90, 0, 52, 11],
          [-90, 0, 52, 11],
        ],
        spine: [38, 0, -27],
        chest: [14, 22],
        arms: [[-119, -11, 6], up],
      },
    ],
  ]);

  const clasp = { arms: [wrist(0.03, 1.18, 0.459, 1, [-86, 12], 39), rest] };
  const parcel = { arms: both((s) => wrist(0.184 * s, 1.18, 0.402, s, [-82], 28)) };
  const sitBack = {
    ...seated,
    spine: -9,
    arms: [
      [56, -9, 9],
      [56, -9, 9],
    ],
  };
  pair(
    "Offer a hand on stairs",
    "Everyday",
    0.84,
    { ...clasp, spine: 18, head: 17 },
    { ...support, arms: [rest, [-102, -31]], head: -15 },
    82,
    -79,
    0,
    touch("right", "leftHand", [0, 0.04, 0]),
  );
  pair("Pass a parcel", "Everyday", 1.08, parcel, { ...parcel, legs: step, spine: 9 }, 90, -90);
  pair(
    "Fasten a necklace",
    "Everyday",
    0.12,
    { arms: both(hair), head: 21 },
    {
      arms: [
        [-79, -52],
        [-71, -65],
      ],
      head: 9,
    },
    0,
    8,
    -0.46,
    [
      ...touch("left", "neck", [0.069, 0.026, -0.055]),
      ...touch("right", "neck", [-0.069, 0.026, -0.055]),
    ],
    59,
  );
  pair(
    "Walk under one umbrella",
    "Everyday",
    0.53,
    { legs: step, arms: [wrist(0.24, 1.46, 0.285, 1, [-157], 62), rest] },
    {
      legs: [
        [6, 13],
        [-22, 19, 0, 6.25],
      ],
      spine: [0, 0, 7],
      head: [-21, -10],
    },
    7,
    -4,
    -0.14,
  );
  pair(
    "Lean in for a selfie",
    "Everyday",
    0.54,
    { arms: [rest, [-123, -6, 19, 0, 12, 52]], spine: [0, 0, -16], head: [-9, -21] },
    { ...greeting, spine: [0, 0, 14], head: [-7, -26] },
    -14,
    -24,
    0.05,
  );
  pair(
    "Adjust a partner’s collar",
    "Fashion",
    0.64,
    { arms: both(pocket), head: -13 },
    {
      arms: [
        [-78, -49],
        [-86, -41],
      ],
      head: 6,
    },
    86,
    -76,
    0,
    [
      ...touch("right", "leftClavicle", [0.042, 0.011, 0.103]),
      ...touch("left", "rightClavicle", [-0.04, 0.012, 0.1]),
    ],
  );
  pair(
    "Seated back to back",
    "Portrait",
    0.36,
    sitBack,
    { ...floorSit, legs: [[-143, 119.5, 8], lineLegs[1]], arms: folded },
    -89,
    91,
  );
  pair(
    "Draped arm over a seated partner",
    "Portrait",
    0.43,
    { ...chair, head: [-7, 14], arms: folded },
    { arms: [pocket(1), rest], spine: [19, 0, 15] },
    -8,
    -16,
    -0.33,
    touch("right", "rightShoulder", [0, 0.048, 0.016]),
  );
  pair(
    "Side by side on a ledge",
    "Fashion",
    0.62,
    { ...chair, legs: [[-90, 53, 7, 27], seat], arms: both(waist) },
    { ...chair, legs: [seat, [-84, 61, 5, 37]], arms: [face(1), [32, -6, 11]] },
    -13,
    22,
  );
  pair(
    "Peek over a shoulder",
    "Portrait",
    0.29,
    { head: [2, -34], arms: folded },
    { head: [-7, -12, -19], arms: [waist(1), [-46, -82]] },
    -17,
    -11,
    -0.37,
    touch("right", "leftShoulder"),
    -14,
  );
  pair(
    "Wheelbarrow balance",
    "Action",
    1.28,
    {
      tilt: 105,
      support: "Palms",
      arms: [
        [-107, -5, 0, 0, -78],
        [-107, -5, 0, 0, -78],
      ],
      legs: [
        [1, 4, 3, 33],
        [2, 6, 3, 33],
      ],
      neck: -31,
    },
    { ...support, spine: 24 },
    -90,
    -90,
    0,
    [...touch("left", "leftAnkle", [0, 0.021, 0.05]), ...touch("right", "rightAnkle", [0, 0.021, 0.05])],
  );
  pair(
    "Tandem rowing",
    "Action",
    1.02,
    {
      ...floorSit,
      legs: [
        [-115, 56, 9, 61.5],
        [-115, 56, 9, 61.5],
      ],
      arms: [
        [-99, -12],
        [-98, -14],
      ],
      spine: 29,
    },
    {
      ...floorSit,
      legs: [
        [-127, 82, 9],
        [-127, 82, 9],
      ],
      arms: parcel.arms,
      spine: -16,
    },
    90,
    90,
  );
  pair(
    "Race to the finish",
    "Action",
    0.9,
    {
      ...runner,
      spine: 33,
      arms: [
        [34, -17, 52],
        [44, -16, 37],
      ],
    },
    {
      legs: [run[1], run[0]],
      spine: 19,
      arms: [
        [-62, -74],
        [61, -81],
      ],
    },
    6,
    -6,
    -0.31,
    [],
    32,
  );
  pair(
    "Spot a handstand",
    "Action",
    0.57,
    inverted,
    {
      arms: [
        [-72, -53],
        [-74, -54],
      ],
      head: -9,
      legs: step,
    },
    6,
    -84,
    0,
    touch("right", "leftKnee", [0.056, 0, 0]),
  );
  pair(
    "Jump a shared puddle",
    "Action",
    0.88,
    { ...jump, arms: [[-8, -14, 41], wing] },
    { ...jump, legs: [run[1], run[0]], arms: [up, [0, -28, 51]] },
    5,
    -7,
    0.03,
    touch("right", "leftHand", [0, 0, 0.043]),
  );
  pair(
    "Promenade hold",
    "Dance",
    0.59,
    { ...clasp, legs: step },
    { arms: [wing, [-43, -33]], head: [-8, 26], legs: step },
    27,
    -28,
    0.09,
    touch("right", "leftHand", [0, 0.04, 0]),
  );
  pair(
    "Low tango lunge",
    "Dance",
    0.56,
    {
      legs: lunge,
      spine: 13,
      arms: [
        [-56, -42],
        [-83, -22, 31],
      ],
    },
    {
      legs: [
        [2, 4, 12],
        [-81, 99, 9],
      ],
      spine: -29,
      chest: -18,
      arms: [wing, [-47, -54]],
    },
    76,
    -69,
    0.19,
    touch("right", "leftElbow", [0, 0.056, 0]),
  );
  pair(
    "Linked elbow spin",
    "Dance",
    0.55,
    { arms: [[-21, -124, 9], wing], legs: [straight, [18, 62, 11, 29]] },
    { arms: [[-38, -111, 5], up], legs: [[-31, 58, 7, 26], straight] },
    0,
    180,
    0.18,
    touch("left", "leftElbow", [0, 0.043, 0.048]),
  );
  pair(
    "Reclining echo",
    "Floor",
    0.83,
    { ...back, arms: [up, rest], legs: [straight, tucked] },
    {
      ...prone,
      spine: -7,
      arms: [
        [-152, -27],
        [-152, -31],
      ],
      legs: [
        [0, 74],
        [0, 11],
      ],
    },
    0,
    0,
    -0.28,
    [],
    41,
  );
  const boat = {
    support: "Seat",
    tilt: -38,
    legs: [
      [-86, 6, 4, 23],
      [-86, 6, 4, 23],
    ],
    arms: [
      [-47, -11],
      [-47, -11],
    ],
    neck: 17,
  };
  pair(
    "Partner boat balance",
    "Yoga",
    1.18,
    boat,
    {
      ...boat,
      arms: [
        [-64, -9],
        [-63, -7],
      ],
      tilt: -32,
    },
    90,
    -90,
  );
  group(
    "Three-way high five",
    "Everyday",
    24,
    ring(3, 0.3, (i) => ({ ...high, legs: i ? step : [straight, straight], head: -18 })),
    [
      [1, "left", 0, "leftHand", [0, 0.028, 0]],
      [2, "left", 1, "leftHand", [0, 0.032, 0]],
    ],
  );
  group(
    "Jazz trio in a diagonal",
    "Dance",
    -22,
    row([twist, { ...jump, arms: [wing, wing] }, sideBend(1)], 1.38, 0.74),
  );
  group(
    "Whisper down the line",
    "Everyday",
    29,
    row(
      [
        { arms: [face(1), rest], head: [0, 43], spine: [0, 0, -18] },
        { arms: [face(1), waist(-1)], head: [0, 34], spine: [0, 0, -11] },
        { head: [8, -31, 9], arms: folded },
      ],
      0.54,
    ),
  );
  group("Two kneeling and one airborne", "Dance", 10, [
    [0, 0, 0, jump],
    [-1.13, 0.22, 42, reachUp],
    [1.13, 0.22, -42, { ...low, arms: [wing, up] }],
  ]);
  group(
    "Circular seated stretch",
    "Yoga",
    29,
    ring(3, 1.04, (i) => ({
      ...floorSit,
      legs: [
        [-90, 0, 27],
        [-90, 0, 27],
      ],
      arms: [up, [14, -14, 2]],
      spine: [16 + i * 7, 0, -19],
    })),
  );
  group(
    "Staggered hurdle race",
    "Action",
    -31,
    row(
      [
        runner,
        {
          ...jump,
          legs: [
            [-87, 9, 9, 29],
            [5, 101, 36, 36],
          ],
        },
        support,
      ],
      1.13,
      0.65,
    ),
  );
  group(
    "Four corners of a huddle",
    "Everyday",
    36,
    ring(4, 0.73, (i) => ({
      spine: 26,
      neck: 17,
      legs: i % 2 ? wide : step,
      arms: [
        [-44, -57, 33],
        [-39, -46, 27],
      ],
    })),
  );
  group("Tandem balance pairs", "Yoga", 9, [
    [-1.91, 0, 81, boat],
    [-0.75, 0, -88, boat],
    [0.76, 0, 91, { ...low, arms: [up, up] }],
    [1.76, 0, -77, twist],
  ]);
  group(
    "Passing an object down the line",
    "Everyday",
    0,
    [55, -54, 52, -61].map((a, i) => [
      0.96 * i,
      -i * 0.12,
      a,
      { ...parcel, head: [8, i % 2 ? 33 : -21], legs: i === 2 ? step : wide },
    ]),
  );
  group("Crouched group selfie", "Portrait", 2, [
    [0, 0, 0, { ...squat, arms: [[-128, -9], rest] }],
    [-0.62, 0, 13, { ...low, arms: folded }],
    [0.69, 0, -24, { ...squat, arms: greeting.arms }],
    [0, -0.55, 0, { ...support, head: -9 }],
  ]);
  group(
    "Falling domino dance",
    "Dance",
    13,
    [0, 1, 2, 3].map((i) => [
      i * 0.9,
      0,
      0,
      {
        tilt: [0, 0, -12 - i * 15],
        extra: i < 2 ? { leftAnkle: [10, 0, 9 + i * 15] } : {},
        legs: step,
        arms: [
          [-33, -38, 21],
          [-67, -23, 33],
        ],
        support: "Foot",
      },
    ]),
  );
  group("Standing arch over a seated pair", "Dance", 8, [
    [-0.64, -0.39, 0, { arms: [[-7, -9, 126], wing] }],
    [0.64, -0.39, 0, { arms: [wing, [-7, -9, 126]] }],
    [-0.49, 0.42, 16, seated],
    [0.49, 0.42, -16, sitBack],
  ]);
  group(
    "Five-point floor star",
    "Floor",
    18,
    ring(5, 1.94, (i) => ({
      ...back,
      tilt: -92,
      spine: 1,
      legs: [
        [-8, 3, 14],
        [2, 9, 14],
      ],
      arms: [wing, wing],
      head: [0, i * 8],
    })),
  );
  group(
    "Crowded elevator",
    "Everyday",
    7,
    rows(
      5,
      (i) => [{ arms: folded }, shake, { arms: both(pocket) }, greeting, { arms: [face(1), rest] }][i],
      0.34,
    ),
  );
  group("Cheering a finish", "Action", 9, [
    [-1.77, 0, 33, high],
    [-0.92, 0, 37, reachUp],
    [0, 0.81, 0, runner],
    [0.94, 0, -42, { arms: [up, up] }],
    [1.8, 0, -28, jump],
  ]);
  group("Passing through a double arch", "Dance", 32, [
    [-0.61, -0.68, 0, { arms: [[-5, -7, 126], rest] }],
    [0.61, -0.68, 0, { arms: [rest, [-5, -7, 126]] }],
    [-0.61, 0.6, 0, { arms: [[-2, -4, 129], wing] }],
    [0.61, 0.6, 0, { arms: [wing, [-2, -4, 129]] }],
    [0, 0.26, 0, { ...runner, spine: 42 }],
  ]);
  group(
    "Five models on a staircase",
    "Fashion",
    -15,
    [0, 1, 2, 3, 4].map((i) => [
      i * 0.72,
      -i * 0.38,
      17 - i * 8,
      [
        greeting,
        { arms: both(waist) },
        { arms: folded },
        { legs: step, arms: [pocket(1), rest] },
        { arms: both(hair) },
      ][i],
      null,
      i * 0.16,
    ]),
  );
  group(
    "Linked elbow circle",
    "Everyday",
    16,
    ring(5, 0.56, (i) => ({
      arms: [
        [-12, -114, 9],
        [-19, -117, 13],
      ],
      legs: i % 2 ? step : [straight, straight],
      head: [0, 20 - i * 9],
    })),
  );
  group("Three levels of a cast portrait", "Portrait", 5, [
    [-0.6, 0.5, 11, seated],
    [0.6, 0.5, -12, sitBack],
    [0, 0, 0, chair],
    [-1, 0, 8, greeting],
    [1, 0, -14, { arms: folded }],
    [0, -0.63, 0, { arms: both(waist) }],
  ]);
  group("Two intersecting dance lines", "Dance", 28, [
    [-1.58, 0, 0, twist],
    [-0.46, 0, 0, sideBend(1)],
    [1.23, 0, 0, jump],
    [0.36, -1.51, 90, twist],
    [0.36, 0.64, 90, low],
    [0.36, 1.81, 90, reachUp],
  ]);
  group(
    "Six seated around a table",
    "Everyday",
    28,
    ring(6, 1.17, (i) => ({
      ...chair,
      arms: [folded, parcel.arms, [rest, face(-1)]][i % 3],
      head: [0, i * 11 - 27],
    })),
  );
  group(
    "Staggered yoga balances",
    "Yoga",
    7,
    rows(
      6,
      (i) => [{ legs: [straight, [-43, 111, 39, 47, 41]], arms: pray }, inverted, boat][i % 3],
      1.12,
    ),
  );
  group(
    "Group jump at different heights",
    "Action",
    10,
    [0, 1, 2, 3, 4, 5].map((i) => [
      i * 1.04,
      (i % 2) * 0.62,
      i * 13 - 37,
      { ...jump, arms: i % 2 ? [wing, up] : [up, rest], legs: i % 3 ? run : [tucked, tucked] },
      null,
      [0, 0.18, 0.44, 0.22, 0.52, 0.06][i],
    ]),
  );
  group(
    "Three dancers framed by three kneeling partners",
    "Dance",
    0,
    rows(
      6,
      (i) =>
        [reachUp, twist, low, { arms: [wing, wing], legs: wide }, { ...low, arms: pray }, sideBend(-1)][
          i
        ],
      0.79,
    ),
  );
  expand({ solo, group, partial, q, curl, reach });
  return list;
}
