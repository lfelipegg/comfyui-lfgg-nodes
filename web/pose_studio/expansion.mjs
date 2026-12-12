// Second collection. Hip, knee, opening, ankle, turnout, toes in degrees.
// Arms use the catalog's shoulder, elbow, swing, twist, wrist and finger curl.
const stand = [0, 0],
  base = [stand, stand],
  chair = [
    [-90, 90, 9],
    [-90, 90, 9],
  ],
  kneel = [-8, 101, 5, 66],
  high = [[-91, 97, 12, -4.2], kneel],
  knees = [kneel, kneel],
  long = [-91, 6, 8, 4],
  sit = [long, long],
  wide = [
    [0, 0, 20],
    [0, 0, 20],
  ],
  lift = [-78, 118, 21, 36, 24],
  pointed = [18, 19, 12, 38],
  rest = [4, -13, 4, 0, 0, 23],
  open = [-8, -13, 48, 0, -12, 5],
  wing = [-6, -9, 80, 0, -8, 7],
  up = [-165, -10, 12, 0, -5, 6],
  offer = [-36, -52, 13, -15, 0, 18],
  forward = [-76, -15, 1, 0, 0, 17],
  lap = [-29, -54, 2, -23, 8, 24],
  fist = [-18, -87, 14, 0, 4, 76],
  bentArm = [-32, -72, 33, 6, -14, 21],
  ease = [rest, rest];
const pose = (support, legs, arms, spine = 0, chest = 0, head = 0, extra = {}) => ({
  support,
  legs,
  arms,
  spine,
  chest,
  head,
  ...extra,
});
const standing = pose("Feet", base, ease),
  stool = pose("Chair", chair, [lap, lap], 9),
  floor = pose("Seat", sit, [lap, lap], 6),
  half = pose("Knee", high, [lap, rest], 8),
  tall = pose("Knees", knees, ease),
  balance = pose("Foot", [lift, stand], [open, wing]),
  flight = pose(
    "Airborne",
    [
      [-67, 88, 8, 36],
      [28, 79, 9, 48],
    ],
    [up, wing],
    9,
  );
const stag = pose(
  "Palms",
  [
    [-65, 12, 13, 37],
    [24, 78, 8, 47],
  ],
  [
    [-170, -8, 2, 0, -75, 1],
    [-170, -8, 2, 0, -75, 1],
  ],
  -6,
  0,
  0,
  { tilt: 180, neck: -20 },
);
const shoulder = (from, side, to, target) => [
  from,
  side,
  to,
  target + "Shoulder",
  [target === "left" ? 0.038 : -0.038, 0.056, 0.013],
];
export function expand({ solo, group, partial, q, curl, reach }) {
  const add = (name, style, angle, spec, ...tags) =>
    solo(name, style, angle, spec, ["collection 2", ...tags]);
  const ensemble = (name, style, angle, roles, links = [], ...tags) =>
    group(name, style, angle, roles, links, ["collection 2", ...tags]);
  const part = (name, style, joints, angle, category) =>
    partial(name, style, joints, angle, ["collection 2", category]);
  const hand = (name, category, amount, overrides, wrist = 0, angle = -44) => {
    const j = { leftWrist: q(wrist), leftHand: q() };
    curl(j, "left", amount);
    for (const [key, a] of Object.entries(overrides)) j["left" + key] = q(...a);
    part(name, "Hand", j, angle, category);
  };
  // Pilot
  add(
    "Stork with a square arm frame",
    "Fashion",
    -31,
    pose(
      "Foot",
      [
        [-96, 103, 36, 51, 25],
        [0, 0, -7],
      ],
      [
        [-90, -88, 22, -47, 24],
        [-138, -108, 18, -64, -23],
      ],
      [0, -18, -10],
      [-6, 24, 4],
      [9, -29, 6],
    ),
    "editorial",
  );
  add(
    "Surrender with open palms",
    "Portrait",
    -23,
    pose(
      "Knees",
      knees,
      [
        [-75, -88, 57, 25, -28, 2],
        [-86, -64, 43, 16, -14, 5],
      ],
      -10,
      [4, 14],
      [-22, -16, 9],
    ),
    "acting",
  );
  add(
    "Thread a trouser leg",
    "Everyday",
    54,
    pose(
      "Foot",
      [
        [-113, 124, 10, 41],
        [-9, 15, -6],
      ],
      [
        reach((b) => b.leftKnee.point.map((x, i) => x + [0.105, -0.18, -0.07][i]), [1, -1, 0], 0, 50),
        [-41, -55, 6, -25, 21, 49],
      ],
      42,
      [17, 14],
      13,
    ),
    "dressing",
  );
  add(
    "Straddle a chair backwards",
    "Seated",
    27,
    pose(
      "Chair",
      [
        [-90, 90, 19, 0, 9],
        [-90, 90, 19, 0, 9],
      ],
      [
        [-62, -50, 3, -41],
        [-64, -52, 6, -46],
      ],
      17,
      [-5, -12],
      [2, 37, -9],
      { extra: { leftAnkle: [0, -6, 9], rightAnkle: [0, 6, -9] } },
    ),
    "furniture",
  );
  add(
    "Corkscrew vault release",
    "Action",
    33,
    pose(
      "Airborne",
      [
        [-50, 83, 11, 36],
        [27, 62, 19, 46],
      ],
      [
        [-63, -47, 49],
        [42, -22, 31],
      ],
      [14, 25],
      [7, 27],
      [-17, 14],
      { tilt: [52, 0, -56] },
    ),
    "gymnastics",
  );
  add(
    "Tilted attitude turn",
    "Dance",
    -44,
    pose(
      "Foot",
      [
        [40, 98, 31, 47, 33],
        [0, 0, -8],
      ],
      [
        [-151, -22, 35],
        [-44, -34, 64],
      ],
      [21, -18, 14],
      [8, -19, 9],
      [-22, 36],
    ),
    "ballet",
  );
  add("Stag handstand", "Yoga", 61, stag, "inversion", "balance");
  add(
    "Rock to a diagonal tuck",
    "Floor",
    -48,
    pose(
      "Back",
      [
        [-109, 127, 19, 28],
        [-51, 31, 6, 21],
      ],
      [
        [-60, -31, 16],
        [4, -21, 72],
      ],
      11,
      [16, 17],
      17,
      { tilt: -99 },
    ),
    "rolling",
  );
  ensemble(
    "Kneel to comfort a seated friend",
    "Portrait",
    18,
    [
      [0, 0, 0, { ...stool, spine: 24, head: 22 }, "Friend"],
      [0.57, 0.2, -74, { ...half, arms: [rest, forward], head: -18 }, "Comforter"],
    ],
    [shoulder(1, "right", 0, "left")],
    "affection",
  );
  ensemble(
    "Coach a half kneeling twist",
    "Action",
    9,
    [
      [0, 0, 0, { ...standing, spine: 35, arms: [offer, rest] }, "Coach"],
      [0.4, 0.41, 25, { ...half, chest: [0, 38], arms: [open, offer] }, "Athlete"],
    ],
    [shoulder(0, "left", 1, "right")],
    "athletic",
  );
  ensemble(
    "Dress rehearsal fitting",
    "Everyday",
    13,
    [
      [0, 0, 0, stool, "Performer"],
      [-0.65, 0.27, 64, { ...half, arms: [offer, lap] }, "Tailor"],
      [0.54, -0.21, -38, { ...standing, spine: 23, arms: [rest, offer] }, "Dresser"],
    ],
    [shoulder(2, "right", 0, "left")],
  );
  ensemble(
    "Family around a rocker",
    "Portrait",
    0,
    [
      [0, 0, 0, stool, "Parent"],
      [-0.41, -0.39, 22, { ...standing, spine: 21, arms: [offer, rest] }, "Eldest"],
      [-0.66, 0.47, 32, { ...floor, head: [-12, 15] }, "Reader"],
      [0.74, 0.13, -26, { ...half, head: [-6, -18] }, "Listener"],
    ],
    [shoulder(1, "left", 0, "right")],
  );
  ensemble(
    "Receiving a medal",
    "Everyday",
    -16,
    [
      [0, 0, 0, { ...standing, spine: 24, head: 13 }, "Winner"],
      [-0.52, 0.4, 119, { ...standing, arms: [forward, offer] }, "Presenter"],
      [1, 0.43, -32, stool, "Judge"],
      [0.55, -0.51, -14, { ...standing, arms: [up, bentArm] }, "Teammate"],
      [-1.34, -0.39, 29, { ...standing, arms: [offer, offer] }, "Official"],
    ],
    [shoulder(1, "left", 0, "right")],
  );
  ensemble(
    "Two households meet",
    "Portrait",
    5,
    [
      [0, 0, 0, stool, "Host"],
      [-0.45, -0.38, 27, { ...standing, spine: 22, arms: [offer, rest] }, "Relative"],
      [-0.89, 0.35, 41, half, "Storyteller"],
      [1.17, 0.16, -20, { ...stool, head: [-9, -23] }, "Visitor"],
      [1.55, -0.14, -29, { ...standing, spine: 22, arms: [rest, offer] }, "Guest"],
      [2.19, 0.23, -53, { ...half, arms: [offer, rest] }, "Listener"],
    ],
    [shoulder(1, "left", 0, "right"), shoulder(4, "right", 3, "left")],
  );
  hand(
    "Two finger peace sign",
    "gesture",
    [64, 2, 0, 86, 82],
    { Index1: [0, 0, -14], Middle1: [0, 0, 14], Thumb1: [38, -47, 29] },
    -8,
  );
  part(
    "Listen with cupped hand",
    "Arm",
    {
      leftShoulder: q(-42, -22, 31),
      leftElbow: q(-136),
      leftWrist: q(-9, -26),
      neck: q(0, 17, -12),
      head: q(3, -24, -8),
      leftMiddle1: q(17),
      leftRing1: q(26),
    },
    -37,
    "upper",
  );
  // Finger arcs are independent at the metacarpals, with a separate thumb opposition.
  hand(
    "Call me with thumb and pinky",
    "gesture",
    [0, 86, 91, 83, 3],
    { Thumb1: [-9, -34, -32], Little1: [-8, 6, 28] },
    9,
  );
  hand(
    "Beckoning index",
    "gesture",
    [37, 60, 77, 83, 71],
    { Index1: [-14, 6, -7], Index2: [84], Index3: [61] },
    -22,
    63,
  );
  hand(
    "Three finger salute",
    "gesture",
    [53, 0, 4, 1, 93],
    { Thumb1: [47, -51, 46], Index1: [3, 0, -4], Ring1: [2, 0, 5] },
    0,
    28,
  );
  hand(
    "Split finger greeting",
    "gesture",
    [13, 0, 0, 0, 0],
    {
      Index1: [0, 0, -15],
      Middle1: [1, 0, -13],
      Ring1: [0, 0, 13],
      Little1: [3, 0, 14],
      Thumb1: [0, -14, -24],
    },
    -12,
    15,
  );
  hand(
    "Delicate trailing little finger",
    "gesture",
    [24, 36, 44, 27, 2],
    { Little1: [-19, 3, 16], Ring1: [-9, 2, 7], Thumb1: [19, -23, 8] },
    35,
    64,
  );
  hand(
    "Hook around a bag handle",
    "grip",
    [22, 81, 87, 89, 79],
    { Index1: [18], Middle1: [24], Ring1: [28], Little1: [29], Thumb1: [4, -36, 8] },
    7,
    65,
  );
  hand(
    "Camera shutter grip",
    "grip",
    [14, 47, 74, 85, 88],
    { Index1: [-12, 3, -12], Index3: [38], Thumb1: [-22, -37, -19] },
    -11,
    -69,
  );
  hand(
    "Hold a narrow paintbrush",
    "grip",
    [64, 59, 67, 73, 79],
    { Thumb1: [40, -30, 12], Index1: [55, 0, -5], Middle1: [38, -3, 4] },
    17,
    54,
  );
  hand(
    "Cup a round fruit",
    "grip",
    [31, 32, 37, 41, 45],
    { Thumb1: [23, -51, -28], Index1: [19, 0, -19], Little1: [34, 0, 19], Ring1: [25, 0, 8] },
    -31,
    65,
  );
  hand(
    "Pin a card between two fingers",
    "grip",
    [25, 9, 12, 61, 78],
    { Index1: [6, 0, 4], Middle1: [11, 0, -4], Thumb1: [18, -45, -11] },
    24,
    30,
  );
  hand(
    "Piano chord over black keys",
    "grip",
    [14, 33, 42, 57, 25],
    { Index1: [39, 1, -17], Thumb1: [17, -49, -39], Ring1: [6, 0, 9], Little1: [29, 1, 27] },
    -25,
    35,
  );
  const upper = (name, j, a) => part(name, "Arm", j, a, "upper");
  upper(
    "Turn and point behind",
    {
      chest: q(4, 32),
      neck: q(0, 41),
      head: q(-9, 22),
      leftShoulder: q(42, 23, 64),
      leftElbow: q(-10),
      leftIndex1: q(),
      leftIndex2: q(),
      leftIndex3: q(),
      leftRing1: q(61),
      leftMiddle1: q(67),
      leftLittle1: q(75),
    },
    32,
  );
  upper(
    "Hunched collar and wary glance",
    {
      leftClavicle: q(0, 11, 26),
      rightClavicle: q(0, -12, -17),
      upperChest: q(18),
      neck: q(9, -34),
      head: q(-19, -14, 13),
    },
    -25,
  );
  upper(
    "Conduct with asymmetric elbows",
    {
      leftShoulder: q(-98, 13, 19),
      leftElbow: q(-49),
      leftWrist: q(28),
      rightShoulder: q(-28, 19, -29),
      rightElbow: q(-62),
      rightWrist: q(-14),
    },
    -33,
  );
  upper(
    "Chin up with fingers at sternum",
    {
      head: q(-23, -17),
      rightShoulder: q(-18, 56, -15),
      rightElbow: q(-121),
      rightWrist: q(-23),
      rightIndex1: q(9),
      rightMiddle1: q(23),
    },
    22,
  );
  upper(
    "Shield eyes and extend opposite hand",
    {
      leftShoulder: q(-98, -42, 8),
      leftElbow: q(-103),
      leftWrist: q(-15),
      rightShoulder: q(-76, -8, -29),
      rightElbow: q(-13),
      head: q(8, -24),
    },
    -32,
  );
  const lower = (name, j, a) => part(name, "Leg", j, a, "lower");
  lower(
    "Deep skater push",
    {
      pelvis: q(8, 14, -8),
      leftHip: q(-58, 13, 17),
      leftKnee: q(89),
      leftAnkle: q(-39),
      rightHip: q(19, -22, -33),
      rightKnee: q(16),
      rightAnkle: q(13),
    },
    38,
  );
  lower(
    "High folded hurdle knee",
    { leftHip: q(-102, 33, 38), leftKnee: q(126), leftAnkle: q(26), leftToes: q(-17) },
    -34,
  );
  lower(
    "Pivot on staggered toes",
    {
      leftAnkle: q(23, 22),
      leftToes: q(-34),
      rightAnkle: q(41, 14),
      rightToes: q(-48),
      rightKnee: q(28),
    },
    57,
  );
  lower(
    "Crossed thigh chair legs",
    {
      leftHip: q(-111, -15, -16),
      leftKnee: q(103),
      leftAnkle: q(32),
      rightHip: q(-89, 0, -8),
      rightKnee: q(90),
    },
    30,
  );
  lower(
    "Open hip and opposite heel lift",
    { leftHip: q(-58, 52, 34), leftKnee: q(84), rightAnkle: q(27), rightToes: q(-31) },
    -23,
  );
  lower(
    "Uneven kneeling base",
    {
      leftHip: q(-37, 28, 24),
      rightHip: q(-6, 0, -5),
      leftKnee: q(133),
      rightKnee: q(101),
      leftAnkle: q(48),
      rightAnkle: q(67),
    },
    49,
  );
  // Targets are in the neutral rig’s local frame, before whole-body tilt.
  const at = (x, y, z, s = 1, hand = -95, c = 21) => reach([x, y, z], [s, -0.8, -0.25], hand, c);
  const face = (s, y = 1.5, z = 0.14) => at(s * 0.12, y, z, s, -153, 17);
  const collar = (s) => at(s * 0.085, 1.34, 0.164, s, -142, 48);
  const waist = (s) => at(s * 0.211, 1.005, 0.042, s, 13, 26);
  const crown = (s) => at(s * 0.138, 1.665, 0.015, s, -155);
  const stride = [
      [-24, 17, 6],
      [13, 22, 3, 10],
    ],
    soft = [
      [-25, 51, 12],
      [-25, 51, 12],
    ],
    stepOut = [
      [-54, 77, 13],
      [7, 11, 18, 4],
    ],
    post = [0, 0, -6],
    fold = [-124, 137, 23, 29, 22],
    back = [49, -15, 13],
    drape = [-7, -107, 18, -46, 14, 29],
    highArm = [-122, -43, 32, 9, 12, 9],
    palm = [-78, -7, 16, 0, -56, 3];

  // Fashion
  add(
    "Lapels in a crosswind",
    "Fashion",
    -28,
    pose("Feet", wide, [collar(1), collar(-1)], [-7, 17, 12], [-5, -31, 4], [2, -23, -7]),
  );
  add(
    "Coat flung over one shoulder",
    "Fashion",
    38,
    pose("Foot", stride, [at(0.192, 1.432, 0.09, 1, -136, 59), back], [-5, -23, 6], [6, 42], [-8, -18]),
  );
  add(
    "Catwalk kneel with a long train",
    "Fashion",
    21,
    pose("Knee", high, [[47, -21, 54, 0, 21, 42], up], [2, 24, -17], [-12, 19, 3], [-11, -24]),
  );
  add(
    "Hooked heel and visor",
    "Fashion",
    -47,
    pose(
      "Foot",
      [post, [18, 114, 13, 52]],
      [at(0.121, 1.688, 0.154, 1, -128), waist(-1)],
      [9, 20],
      [4, -32],
      [-8, 26],
    ),
  );
  add(
    "Wide hinge with elbows back",
    "Fashion",
    38,
    pose(
      "Feet",
      wide,
      [
        [41, -88, 36, 17, 22, 25],
        [53, -96, 27, 14, -9],
      ],
      47,
      [9, 18],
      [-28, -21],
    ),
  );
  add(
    "Backward step through a sleeve",
    "Fashion",
    -26,
    pose(
      "Foot",
      [[21, 46, 6, 18], post],
      [[34, -29, 64], at(0.02, 1.23, 0.27, -1, -81, 62)],
      [9, -26],
      [-9, 8],
      [4, -37],
    ),
  );
  add(
    "Perch on the chair back",
    "Fashion",
    48,
    pose(
      "Chair",
      [
        [-117, 136, 22],
        [-38, 25, 8, 31],
      ],
      [up, [-8, -46, 17]],
      [-12, 4, 13],
      [-18, 23],
      [6, 19],
    ),
  );
  add(
    "Low diamond with hands inside",
    "Fashion",
    -19,
    pose(
      "Feet",
      [
        [-59, 112, 22, -51, 8],
        [-59, 112, 22, -51, 8],
      ],
      [
        [2, -31, -6, -14, 25],
        [4, -32, -5, -12, 22],
      ],
      34,
      -4,
      [-22, 17],
    ),
  );
  add(
    "Corset twist on one leg",
    "Fashion",
    28,
    pose(
      "Foot",
      [
        [-51, 82, -5, 31],
        [0, 0, -6],
      ],
      [waist(1), [-11, -112, 18, -54]],
      [-11, -28, -11],
      [4, -31, 9],
      [-5, 45],
    ),
  );
  add(
    "Profile with forearms on glass",
    "Fashion",
    69,
    pose(
      "Wall",
      [
        [-5, 6],
        [25, 38, 12, 19],
      ],
      [
        [-66, -102, 3, 6, -11],
        [-76, -78, 11],
      ],
      16,
      [3, -16],
      [-13, 44],
    ),
  );
  add(
    "Kneeling crescent frame",
    "Fashion",
    -17,
    pose(
      "Knees",
      knees,
      [
        [-163, -37, 15, -29, 32],
        [-118, -81, 18, -18, 11],
      ],
      [-8, -10, 24],
      [-3, 13, 18],
      [4, 12, -24],
    ),
  );
  add(
    "Toe flick with trailing wrists",
    "Fashion",
    49,
    pose(
      "Foot",
      [[-49, 17, 6, 51], post],
      [
        [24, -16, 45, 0, 38],
        [61, -23, 18, 0, 36],
      ],
      [-7, 21, 8],
      [-13, 12],
      [-4, -37],
    ),
  );
  add(
    "Floor runway with a long slit",
    "Fashion",
    -32,
    pose(
      "Seat",
      [
        [-93, 6, 20, 38],
        [-145, 150, 58, 59, 50],
      ],
      [
        [66, -8, 23, 0, -78],
        [-44, -45, 5],
      ],
      -17,
      [0, 31],
      [12, -35],
    ),
  );

  // Portrait
  add(
    "Shield from a sudden flash",
    "Portrait",
    -34,
    pose("Feet", stepOut, [[-112, -72, 18, -48, -16, 4], palm], [11, -22], [8, -16], [16, -28]),
  );
  add(
    "Gasp and recoil",
    "Portrait",
    27,
    pose(
      "Foot",
      [post, [-42, 53, 17, 18]],
      [face(1, 1.432), [-38, -54, 47, 0, -48, 6]],
      -17,
      [-8, -12],
      [-8, 7],
    ),
  );
  add(
    "Slump over a desk",
    "Portrait",
    51,
    pose(
      "Chair",
      chair,
      [
        [-103, -32, 9, -19],
        [-97, -21, 21],
      ],
      51,
      [17, 15],
      [9, 32, 7],
    ),
  );
  add(
    "Suspicious sideways glance",
    "Portrait",
    -19,
    pose(
      "Feet",
      [
        [-11, 21, 8],
        [-11, 21, 8],
      ],
      [[-11, -107, 5, -48], waist(-1)],
      [19, 18, -15],
      [7, 14],
      [-16, -43, 13],
    ),
  );
  add(
    "Plead on one knee",
    "Portrait",
    54,
    pose(
      "Knee",
      high,
      [
        [-44, -78, 8, -25, -23, 22],
        [-41, -76, 6, -24, -13, 21],
      ],
      14,
      -16,
      -29,
    ),
  );
  add(
    "Stifle a sneeze",
    "Portrait",
    -41,
    pose("Foot", [post, [22, 76, 13, 38]], [[-62, -129, 19, -41], back], 37, [18, 12], [17, 11]),
  );
  add(
    "Hands cupped to call",
    "Portrait",
    31,
    pose("Feet", stepOut, [face(1, 1.48, 0.177), face(-1, 1.48, 0.177)], -6, -5, -4),
  );
  add(
    "Wipe a tear on a sleeve",
    "Portrait",
    -18,
    pose(
      "Seat",
      [long, [-145, 123, 13, 15.5]],
      [
        [-59, -117, 28, -55, 21],
        [-39, -29, 25],
      ],
      17,
      [11, 16],
      [21, -13],
    ),
  );
  add(
    "Defiant chin and low fists",
    "Portrait",
    17,
    pose(
      "Feet",
      wide,
      [
        [9, -14, 17, 5, 4, 86],
        [13, -16, 13, -7, 2, 78],
      ],
      -8,
      [-6, 18],
      [-16, -25, 4],
    ),
  );
  add(
    "Stage fright on a stool",
    "Portrait",
    42,
    pose(
      "Chair",
      [
        [-93, 128, 4, 5],
        [-88, 113, 5, -17],
      ],
      [
        [-27, -75, 2, -34, 12, 58],
        [-38, -64, 1, -32, 17, 62],
      ],
      23,
      8,
      [18, 27, 11],
    ),
  );
  add(
    "Startled by a tap behind",
    "Portrait",
    -43,
    pose(
      "Foot",
      [lift, post],
      [
        [12, -48, 51],
        [47, -11, 33],
      ],
      [-9, 28],
      [3, 34],
      [-4, 47],
    ),
  );
  add(
    "Bow with hands over ears",
    "Portrait",
    33,
    pose("Knees", knees, [at(0.134, 1.25, 0.5), at(-0.134, 1.25, 0.5, -1)], 42, 16, 21),
  );
  add(
    "Proud hand over heart",
    "Portrait",
    22,
    pose(
      "Feet",
      [
        [-5, 14, 6],
        [-5, 14, 6],
      ],
      [at(-0.022, 1.26, 0.168, 1, -128), [13, -17, 9]],
      -9,
      [0, -25],
      [-12, 18],
    ),
  );

  // Everyday
  add(
    "Drag a loaded suitcase",
    "Everyday",
    39,
    pose("Feet", stride, [[48, -9, 16, 0, -14, 71], offer], [18, -21, 9], [5, -9], [-8, 32]),
  );
  add(
    "Search under a cabinet",
    "Everyday",
    -52,
    pose(
      "Knee",
      high,
      [
        [-109, -5, 9],
        [-39, -78, 16],
      ],
      54,
      [25, 15],
      [-24, -37],
    ),
  );
  add(
    "Catch a slipping tray",
    "Everyday",
    -34,
    pose(
      "Foot",
      [
        [-32, 48, 11],
        [12, 61, 13, 16],
      ],
      [
        [-61, -33, 28, 0, -37],
        [-24, -81, 3, -22, -23],
      ],
      [23, 19, -19],
      9,
      18,
    ),
  );
  add(
    "Twist for a seat belt",
    "Everyday",
    41,
    pose(
      "Chair",
      chair,
      [at(-0.152, 1.32, 0.28, 1, -102, 63), [-11, -63, 13, 17, 5, 61]],
      [6, -28],
      [3, -22],
      [11, -23],
    ),
  );
  add(
    "Pull a sweater over the crown",
    "Everyday",
    -22,
    pose(
      "Feet",
      base,
      [
        [-148, -88, 12, -28, 11, 51],
        [-157, -65, 18, -19, 7, 54],
      ],
      9,
      13,
      24,
    ),
  );
  add(
    "Step into a tall boot",
    "Everyday",
    42,
    pose(
      "Foot",
      [post, [-89, 118, 22, 21]],
      [
        [-49, -44, 4, -22, 28, 52],
        [-27, -42, 7, 0, 15, 65],
      ],
      39,
      [11, -20],
      16,
    ),
  );
  add(
    "Lower a washing basket",
    "Everyday",
    -25,
    pose(
      "Feet",
      soft,
      [
        [-45, -24, 9, 0, 18, 63],
        [-43, -26, 7, 0, 15, 58],
      ],
      34,
      [5, 14],
      3,
    ),
  );
  add(
    "Hang a picture from below",
    "Everyday",
    34,
    pose(
      "Knees",
      knees,
      [
        [-133, -17, 2, 0, 6, 42],
        [-105, -24, 5, 0, -12, 22],
      ],
      -7,
      [0, 8],
      -30,
    ),
  );
  add(
    "Brake with a hot mug",
    "Everyday",
    48,
    pose(
      "Foot",
      [
        [-32, 14, 6, 8],
        [8, 35, 6],
      ],
      [fist, [-7, -34, 54]],
      [-13, -18],
      [-3, 4],
      16,
    ),
  );
  add(
    "Reach behind the sofa",
    "Everyday",
    -33,
    pose(
      "Chair",
      [
        [-93, 81, 16],
        [-84, 95, 7],
      ],
      [
        [56, -5, 28],
        [-22, -40, 31],
      ],
      [-12, 30, -24],
      [-6, 39],
      [-4, 28],
    ),
  );
  add(
    "Lift a box to the top shelf",
    "Everyday",
    56,
    pose(
      "Feet",
      stride,
      [
        [-112, -15, 1, 0, -16, 47],
        [-119, -18, 3, 0, -16, 39],
      ],
      -15,
      -4,
      -16,
    ),
  );
  add(
    "Shake water off a shoe",
    "Everyday",
    -36,
    pose(
      "Foot",
      [[-19, 94, 33, 43], post],
      [
        [-36, -14, 41],
        [27, -34, 46],
      ],
      [16, 7, -13],
      [8, 13],
      27,
    ),
  );
  add(
    "Open a stubborn jar",
    "Everyday",
    35,
    pose(
      "Feet",
      [
        [0, 0, 4],
        [-31, 55, 13],
      ],
      [at(0.068, 1.21, 0.36, 1, 32, 47), at(-0.064, 1.06, 0.36, -1, -82, 51)],
      13,
      [4, 21],
      21,
    ),
  );

  // Seated
  add(
    "Knees over an armrest",
    "Seated",
    -28,
    pose(
      "Chair",
      [
        [-104, 73, 9, 25, 34],
        [-98, 82, 2, 33, -36],
      ],
      [[34, -39, 25], drape],
      [-18, -16, 12],
      [-4, -28],
      [6, 26],
    ),
  );
  add(
    "Start to rise from a low chair",
    "Seated",
    62,
    pose(
      "Chair",
      [
        [-79, 108, 13],
        [-94, 101, 7],
      ],
      [
        [-35, -19, 8],
        [-37, -21, 5],
      ],
      43,
      14,
      -22,
    ),
  );
  add(
    "One foot on the desk",
    "Seated",
    36,
    pose("Chair", [long, chair[1]], [drape, [-25, -125, 26]], -24, -4, 6),
  );
  add(
    "Lean back between bent knees",
    "Seated",
    48,
    pose(
      "Seat",
      [
        [-144.5, 125.5, 4],
        [-144.5, 125.5, 4],
      ],
      [
        [52, -8, 15, 0, -78, 2],
        [52, -8, 15, 0, -78, 2],
      ],
      -22,
      -8,
      -17,
      { extra: { leftHand: -25, rightHand: -25 } },
    ),
  );
  add(
    "Sit sideways on a saddle",
    "Seated",
    -38,
    pose(
      "Chair",
      [
        [-79, 92, 28, 12, 38],
        [-84, 108, 11, 22, -26],
      ],
      [lap, waist(-1)],
      [4, 32],
      [8, 22],
      [5, 27],
    ),
  );
  add(
    "Dangle from a high counter",
    "Seated",
    34,
    pose(
      "Chair",
      [
        [-88, 121, 4, 23],
        [-91, 63, 15, 17],
      ],
      [
        [26, -17, 12, 0, -62],
        [22, -17, 13, 0, -67],
      ],
      -7,
      [2, -16],
      [-9, 32],
    ),
  );
  add(
    "Mermaid sit with a raised elbow",
    "Seated",
    -42,
    pose(
      "Seat",
      [
        [-144, 150, 67, 58, 55],
        [-32, 149, 55, 65, -43],
      ],
      [crown(1), [61, -8, 31]],
      [-6, -13, 19],
      [4, -18],
      [-4, 19],
    ),
  );
  add(
    "Read across a chaise",
    "Seated",
    58,
    pose(
      "Chair",
      [
        [-55, 17, 6, 23],
        [-94, 86, 9],
      ],
      [
        [-28, -55, 5, -17, 9, 24],
        [-27, -57, 9, -13, 4, 22],
      ],
      -26,
      -17,
      26,
    ),
  );
  add(
    "Scoot to the edge",
    "Seated",
    29,
    pose(
      "Chair",
      [
        [-89, 112, 7],
        [-81, 81, 12],
      ],
      [
        [6, -7, 12, 0, -64],
        [11, -14, 18, 0, -61],
      ],
      17,
      [7, 9],
      9,
    ),
  );
  add(
    "Slide down a wall",
    "Seated",
    -53,
    pose(
      "Wall",
      [
        [-77, 89, 9],
        [-77, 89, 9],
      ],
      [rest, [-22, -44, 9]],
      4,
      -7,
      [21, 27, 12],
    ),
  );
  add(
    "Fold over one raised thigh",
    "Seated",
    37,
    pose(
      "Chair",
      [fold, chair[1]],
      [
        [-48, -91, 31, -23],
        [-42, -67, 8, -37],
      ],
      34,
      [14, 7],
      14,
    ),
  );
  add(
    "Prop on a cushion with ankles stacked",
    "Seated",
    -38,
    pose(
      "Seat",
      [
        [-93, 8, -3, 37, 13],
        [-101, 25, -6, 29, -4],
      ],
      [
        [85, -7, 28, 0, -78],
        [-28, -42, 3],
      ],
      [-11, 19, -9],
      [-11, 17],
      [8, -34],
    ),
  );
  add(
    "Twist to leave a booth",
    "Seated",
    22,
    pose(
      "Chair",
      [
        [-82, 91, 17, 3, 24],
        [-68, 68, 4, 7, -15],
      ],
      [forward, [31, -22, 28]],
      [19, 31, 8],
      [6, 32],
      [-12, 18],
    ),
  );
  // Ensemble spacing is measured between hip centres on the neutral build.
  const cheer = pose("Feet", base, [up, fist], -8);
  const role = (label, x, z, yaw, body, arms, head, spine, height = 0) => [
    x,
    z,
    yaw,
    { ...body, arms: arms ?? body.arms, head: head ?? body.head, spine: spine ?? body.spine },
    label,
    height,
  ];
  const touch = (i, side, j, joint, offset) => [i, side, j, joint, offset];
  const link = (i, j) => touch(i, "left", j, "rightHand", [-0.033, 0, 0.012]);
  const across = shoulder(0, "left", 1, "right"),
    near = shoulder(1, "right", 0, "left");
  const attentive = pose("Seat", [long, [-145, 123, 13, 15.5]], [offer, lap], 9),
    lean = pose("Feet", soft, [offer, bentArm], 24),
    reachOut = pose("Foot", [post, pointed], [forward, back], 16),
    arch = pose("Foot", [[38, 9, 21, 46], post], [wing, forward], 32, -7, -17),
    flare = pose("Feet", wide, [open, highArm], [0, 15, -11]);

  // Affection
  ensemble(
    "Reunion with arms around shoulders",
    "Portrait",
    7,
    [
      role(
        "Homecoming",
        0,
        0,
        67,
        { ...standing, legs: stride },
        [forward, [-12, -77, 6, -28]],
        [2, -26, 9],
        7,
      ),
      role("Welcome", 0.43, -0.01, -98, standing, [offer, [-21, -71, 4, -26]], [-8, 21], 4),
    ],
    [shoulder(0, "left", 1, "right"), shoulder(1, "left", 0, "left")],
    "affection",
  );
  ensemble(
    "Rest against a bent knee",
    "Portrait",
    29,
    [
      role("Resting", 0, 0, 0, attentive, [lap, lap], [8, 19, -18], [7, 0, -16]),
      role("Guardian", 0.42, -0.22, 16, attentive, [lap, offer], [19, -24]),
    ],
    [near],
    "affection",
  );
  ensemble(
    "Kiss on the crown",
    "Portrait",
    -24,
    [
      role("Visitor", 0, -0.37, 18, standing, [offer, offer], 28, 37),
      role("Reader", 0.23, 0, -8, stool, [lap, drape], [-14, -23]),
    ],
    [across],
    "affection",
  );
  ensemble(
    "Hold each other after a loss",
    "Portrait",
    -19,
    [
      role("Mourner", 0, 0, 43, tall, [offer, forward], [24, -12], 12),
      role("Confidant", 0.46, 0.22, -113, tall, [forward, offer], [13, 27], 4),
    ],
    [across, near],
    "affection",
  );

  // Cooperation
  ensemble(
    "Steady a tailor at work",
    "Everyday",
    -13,
    [
      role("Model", 0, 0, 0, standing, [highArm, rest], [24, 24]),
      role("Tailor", 0.65, 0.08, -83, half, [offer, bentArm], [0, -17]),
    ],
    [touch(1, "right", 0, "leftHip", [0.078, 0.02, 0.01])],
    "cooperation",
  );
  ensemble(
    "Guide a drawing hand",
    "Everyday",
    -46,
    [
      role("Student", 0, 0, 0, stool, [lap, rest], 17),
      role("Teacher", 0.49, 0.27, -27, { ...standing, chest: 7 }, [rest, offer], 24, 52),
    ],
    [touch(1, "right", 0, "leftWrist", [0.025, 0.035, 0])],
    "cooperation",
  );
  ensemble(
    "Share headphones on the floor",
    "Everyday",
    12,
    [
      role("Listener", 0, 0, 12, floor, [lap, face(-1)], [3, 28, -17]),
      role("Selector", 0.56, 0.21, -17, attentive, [face(1), lap], [18, -32, 8]),
    ],
    [],
    "cooperation",
  );
  ensemble(
    "Buckle a backpack strap",
    "Everyday",
    -27,
    [
      role("Hiker", 0, 0, 0, lean, [fist, rest], -13),
      role("Partner", 0.39, -0.34, -27, standing, [offer, forward], 19, 18),
    ],
    [near, touch(1, "left", 0, "upperChest", [0.08, 0, -0.12])],
    "cooperation",
  );
  ensemble(
    "Measure a hem",
    "Everyday",
    24,
    [
      role("Fitter", 0, 0, 65, tall, [offer, lap], 27, 35),
      role("Client", 0.75, -0.25, -11, stool, [drape, rest], 15),
    ],
    [touch(0, "left", 1, "rightKnee", [-0.052, 0, 0.016])],
    "cooperation",
  );

  // Duet
  ensemble(
    "Steady a tilted arabesque",
    "Dance",
    -19,
    [
      role("Base", 0, 0, 52, standing, [forward, open]),
      role("Flyer", 0.81, -0.13, -24, arch, [up, [-102, -8, 8]]),
    ],
    [link(0, 1)],
    "duet",
  );
  ensemble(
    "Curtsy under a raised wrist",
    "Dance",
    14,
    [
      role("Bowing dancer", 0, 0, 12, half, [up, wing], [0, 12], 27),
      role("Leader", 0.72, -0.13, -36, standing, [open, forward]),
    ],
    [touch(1, "right", 0, "leftWrist", [0.027, 0.027, 0])],
    "duet",
  );
  ensemble(
    "Swing out in opposite steps",
    "Dance",
    8,
    [
      role("Pull", 0, 0, 48, reachOut, [forward, wing], [-7, 39], -14),
      role("Swing", 0.95, -0.15, -38, balance, [up, forward], [0, -23], -12),
    ],
    [link(0, 1)],
    "duet",
  );
  ensemble(
    "Seated spiral with a guiding palm",
    "Dance",
    21,
    [
      role("Pivot", 0, 0, 12, { ...floor, chest: [0, 39] }, [wing, open]),
      role("Guide", 0.61, -0.27, -26, tall, [up, offer], 11, 21),
    ],
    [near],
    "duet",
  );
  ensemble(
    "Ballroom closed frame",
    "Dance",
    24,
    [
      role("Lead", 0, 0, 69, standing, [bentArm, [-61, -34, 54]], [-9, -33]),
      role("Follow", 0.42, 0.13, -89, standing, [offer, [-64, -47, 62]], [-13, 35], -10),
    ],
    [
      touch(0, "left", 1, "upperChest", [0.112, 0.013, 0.095]),
      touch(1, "left", 0, "upperChest", [-0.09, 0.04, 0.105]),
    ],
    "duet",
  );

  // Athletic
  ensemble(
    "Assisted hamstring stretch",
    "Yoga",
    25,
    [
      role(
        "Stretch",
        0,
        0,
        0,
        pose("Back", [[-92, 4, 2, 11], stand], [rest, open], 0, 0, 0, { tilt: -90 }),
      ),
      role("Assistant", 0.59, 0.14, -69, half, [forward, offer], 14),
    ],
    [touch(1, "right", 0, "leftKnee", [0.064, 0, 0])],
    "athletic",
  );
  ensemble(
    "Brace a forward lean",
    "Action",
    13,
    [
      role("Receiver", 0, 0, 82, lean, [forward, forward], -7, 8),
      role("Falling", 0.86, 0, -91, standing, [back, back], -14, 37),
    ],
    [shoulder(0, "left", 1, "right"), shoulder(0, "right", 1, "left")],
    "athletic",
  );
  ensemble(
    "Resistance row with a standing coach",
    "Action",
    -32,
    [
      role("Rower", 0, 0, 56, attentive, [forward, offer], 8, -8),
      role("Coach", 0.92, 0.14, -34, lean, [rest, offer], 8, 47),
    ],
    [touch(1, "right", 0, "leftHand", [0.034, 0.017, 0])],
    "athletic",
  );
  ensemble(
    "Assist a seated side bend",
    "Yoga",
    29,
    [
      role("Assistant", 0, 0, 22, tall, [offer, rest], 7),
      role("Stretch", 0.67, 0.09, 3, floor, [up, wing], [-12, 22], [0, 0, 24]),
    ],
    [across],
    "athletic",
  );

  // Trio
  ensemble("Three at the starting tape", "Action", 17, [
    role("Starter", 0, 0, 0, lean, [fist, back]),
    role("Sprinter", -0.78, 0.31, 6, standing, [back, fist], -17, 46),
    role("Waiting", 0.83, 0.62, 11, half, [forward, rest], -14, 42),
  ]);
  ensemble("Campfire storytellers", "Everyday", -8, [
    role("Narrator", 0, -0.85, 0, attentive, [bentArm, open]),
    role("Skeptic", -0.96, 0.03, 74, floor, [lap, drape], [4, -37]),
    role("Listener", 1.06, 0.36, -68, attentive, [lap, lap], [6, 26]),
  ]);
  ensemble(
    "Two wings on a steady base",
    "Dance",
    4,
    [
      role("Axis", 0, 0, 0, standing, [wing, wing]),
      role("Right wing", -0.69, 0.07, -41, arch, [forward, up]),
      role("Left wing", 0.69, 0.1, 42, balance, [highArm, forward]),
    ],
    [shoulder(0, "right", 1, "left"), shoulder(0, "left", 2, "right")],
  );
  ensemble(
    "Coronation on a low stool",
    "Portrait",
    18,
    [
      role("Attendant", 0, 0, 42, tall, [up, offer]),
      role("Sovereign", 0.64, -0.1, 0, stool, [drape, lap], 19),
      role("Herald", 1.29, 0.1, -52, tall, [offer, up]),
    ],
    [shoulder(0, "left", 1, "right"), shoulder(2, "right", 1, "left")],
  );

  // Quartet
  ensemble(
    "Shoulder train around a corner",
    "Everyday",
    -41,
    [
      role("Scout", 0, 0, 0, standing, [forward, rest]),
      role("Guide", -0.24, -0.46, 20, standing, [forward, rest]),
      role("Companion", -0.6, -0.77, 49, standing, [forward, rest]),
      role("Rear guard", -1.04, -0.9, 78, standing, [forward, bentArm]),
    ],
    [shoulder(1, "left", 0, "right"), shoulder(2, "left", 1, "right"), shoulder(3, "left", 2, "right")],
  );
  ensemble("Dice on a rug", "Everyday", 15, [
    role("Roll", 0, 0, 0, tall, [forward, lap], 17, 43),
    role("Count", 0.82, 0.23, -54, tall, [offer, offer], 31, 23),
    role("Watch", -1.04, 0.4, 63, attentive),
    role("Call", 0.27, 1.48, 174, floor, [open, lap]),
  ]);
  ensemble("Compass turns", "Dance", 29, [
    role("North", 0, -1.1, 0, arch),
    role("West", -1.26, 0.1, 90, reachOut),
    role("South", 0.15, 1.2, 180, balance),
    role("East", 1.19, -0.12, -90, arch, [up, open]),
  ]);
  ensemble("Two staggered starting blocks", "Action", -11, [
    role("Coach", 0, 0, 12, lean, [forward, rest]),
    role("Starter", 0.66, 0.43, 12, half, [back, fist], -11, 36),
    role("Official", 1.56, -0.63, 23, standing, [up, rest]),
    role("Runner", 2.36, -0.03, 16, half, [offer, back], -23, 49),
  ]);

  // Quintet
  ensemble("Quilt circle", "Everyday", 7, [
    role("Cut", 0, -1, 0, floor),
    role("Pin", -1.13, -0.31, 64, attentive),
    role("Smooth", 1, -0.36, -74, tall, [forward, forward], 19, 39),
    role("Sew", -0.78, 1.1, 138, floor, [lap, lap], 23),
    role("Fold", 0.76, 1.18, -144, attentive, [offer, offer]),
  ]);
  ensemble("Flying soloist in a canyon", "Dance", 2, [
    role("Watch", 0, 0, 19, half, [open, rest]),
    role("Reach", 0.64, -0.47, 11, flare, [highArm, rest]),
    role("Flight", 1.65, 0.22, 0, flight, [wing, wing], -13, 8, 0.29),
    role("Echo", 2.68, -0.62, -33, standing, [open, up]),
    role("Catch", 3.4, 0.21, -57, half, [offer, forward]),
  ]);
  ensemble("Magazine cover in two clusters", "Fashion", -9, [
    role("Cover", 0, 0, 0, stool, [waist(1), lap]),
    role("Profile", -0.62, -0.21, 69, standing, [rest, collar(-1)]),
    role("Kick", 1.28, 0.19, 24, balance, [up, rest]),
    role("Recline", 0.72, 0.85, -28, attentive, [drape, lap]),
    role("Turn", 2.03, -0.39, -28, standing, [waist(1), crown(-1)]),
  ]);
  ensemble(
    "Shoulder chain in a shallow arc",
    "Portrait",
    4,
    [
      role("Captain", 0, 0, 0, standing, [drape, offer]),
      role("Inside left", 0.58, 0.12, -16, standing, [rest, offer]),
      role("Outside left", 1.11, 0.4, -28, standing, [up, offer]),
      role("Inside right", -0.58, 0.12, 16, standing, [offer, rest]),
      role("Outside right", -1.11, 0.4, 28, standing, [offer, open]),
    ],
    [
      near,
      shoulder(2, "right", 1, "left"),
      shoulder(3, "left", 0, "right"),
      shoulder(4, "left", 3, "right"),
    ],
  );

  // Sextet
  ensemble(
    "Shoulder chain in an S",
    "Everyday",
    -42,
    [
      role("Leader", 0, 0, 0, cheer, [highArm, fist], -14),
      role("Turn", -0.32, -0.41, 34, standing, [offer, waist(-1)], [9, 23]),
      role("Cross", -0.74, -0.61, 62, standing, [offer, up], [-14, -29]),
      role("Bend", -1.21, -0.77, 48, standing, [offer, bentArm], [7, -19]),
      role("Pivot", -1.51, -1.11, 13, standing, [offer, open], [0, 19]),
      role("Tail", -1.47, -1.54, -14, standing, [wing, forward]),
    ],
    [
      shoulder(1, "left", 0, "right"),
      shoulder(2, "left", 1, "right"),
      shoulder(3, "left", 2, "right"),
      shoulder(4, "left", 3, "right"),
      shoulder(5, "right", 4, "left"),
    ],
  );
  ensemble("Reading circle with an opening", "Portrait", 0, [
    role("Reader", 0, -1.4, 0, floor, [offer, offer], 19),
    role("First", -0.95, -0.91, 39, attentive),
    role("Second", -1.34, 0.14, 86, floor),
    role("Third", -1, 1.19, 122, attentive, [lap, drape]),
    role("Fourth", 1.07, 0.8, -108, floor, [offer, lap]),
    role("Fifth", 1.14, -0.51, -58, attentive),
  ]);
  ensemble("Six phases of a tumble", "Action", 5, [
    role("Set", 0, 0, 0, lean),
    role("Drive", 0.91, -0.17, 53, reachOut),
    role("Spin", 2, 0, 56, flight, [bentArm, bentArm], 13, 29, 0.13),
    role("Land", 3, 0.33, 31, half, [forward, rest], 9, 49),
    role("Slide", 4, 0.46, 47, floor, [open, lap]),
    role("Rise", 5.06, 0.1, 11, tall, [up, up]),
  ]);
  ensemble("Bench with rival supporters", "Everyday", 6, [
    role("Cheer", 0, 0, 0, flare),
    role("Chant", 0.83, 0.23, 12, standing, [fist, up]),
    role("Wait", 1.52, 0.63, 19, stool, [lap, lap], 7, 24),
    role("Wince", 2.29, 0.54, -24, stool, [face(1), drape], 23),
    role("Point", 2.94, -0.11, -22, lean, [forward, rest]),
    role("Celebrate", 3.77, 0.17, -18, standing, [up, bentArm]),
  ]);
  const plant = [-171, -8, 1, 0, -76, 1],
    bentSeat = [-144.5, 125.5, 4],
    straightBack = { tilt: -90 },
    prone = { tilt: 90 },
    rollover = { tilt: -152, neck: 41 },
    split = [
      [-102, 3, 19, 43],
      [42, 8, 21, 46],
    ],
    gathered = [
      [-116, 129, 17, 41],
      [-104, 122, 11, 35],
    ],
    prayer = [at(0.047, 1.246, 0.246, 1, -160, 6), at(-0.047, 1.246, 0.246, -1, -160, 6)];

  // Action
  add(
    "Pitcher windup",
    "Action",
    49,
    pose(
      "Foot",
      [[-107, 113, 19, 28, 11], post],
      [
        [-24, -113, 25, -39, 14, 67],
        [-38, -103, 14, -33, 12, 53],
      ],
      [-6, 28],
      [4, 32],
      [6, -41],
    ),
  );
  add(
    "One arm cartwheel split",
    "Action",
    -21,
    pose(
      "Palm",
      [
        [-42, 3, 65, 40],
        [18, 5, 64, 43],
      ],
      [plant, wing],
      [7, 0, 5],
      -3,
      9,
      { tilt: [174, 0, 18], neck: -27 },
    ),
  );
  add(
    "Pike dive",
    "Action",
    66,
    pose(
      "Airborne",
      [
        [-119, 6, 5, 49],
        [-119, 6, 5, 49],
      ],
      [
        [-91, -5, 6],
        [-93, -4, 5],
      ],
      36,
      11,
      13,
      { tilt: 134 },
    ),
  );
  add(
    "Inside edge hockey turn",
    "Action",
    33,
    pose(
      "Foot",
      [
        [-45, 97, 16, -49],
        [29, 61, 29, 18],
      ],
      [
        [-22, -57, 22, 5, 7, 55],
        [28, -41, 46],
      ],
      [38, 21, 16],
      [13, -22],
      [-27, -32],
    ),
  );
  add(
    "Long jump heel lead",
    "Action",
    56,
    pose(
      "Airborne",
      [
        [-113, 6, 7, 6],
        [-86, 9, 8, 4],
      ],
      [
        [-101, -15, 18],
        [-102, -17, 7],
      ],
      27,
      6,
      -14,
      { tilt: -19 },
    ),
  );
  add(
    "Climb with a high flag",
    "Action",
    136,
    pose(
      "Wall",
      [
        [-109, 123, 42, 11, 23],
        [2, 4, 41, 19],
      ],
      [
        [-154, -22, 32, 0, 8, 69],
        [-76, -105, 28, 0, 4, 63],
      ],
      12,
      [0, 16, -12],
      [-24, 15],
    ),
  );
  add(
    "Sidearm discus release",
    "Action",
    -16,
    pose(
      "Foot",
      [post, [23, 38, 27, 33]],
      [
        [19, -8, 81, 13, 18, 31],
        [-41, -38, 49],
      ],
      [18, -31],
      [7, -38],
      [-15, -32],
    ),
  );
  add(
    "Bicycle kick",
    "Action",
    -31,
    pose(
      "Airborne",
      [
        [-123, 7, 15, 32],
        [-34, 105, 12, 33],
      ],
      [wing, open],
      24,
      [12, 22],
      19,
      { tilt: -87 },
    ),
  );
  add(
    "Catch low on the sideline",
    "Action",
    -24,
    pose(
      "Knee",
      high,
      [
        [-52, -19, 27, -31, -14, 28],
        [-64, -12, 11, 17, -11, 32],
      ],
      [31, 17, -16],
      [12, 9, -8],
      -19,
    ),
  );
  add(
    "Hurdle trail leg recovery",
    "Action",
    48,
    pose(
      "Foot",
      [
        [-16, 128, 54, 34, 46],
        [-8, 14, -7],
      ],
      [back, [-65, -69, 9]],
      36,
      [9, 22],
      -21,
    ),
  );
  add(
    "Back layout with open arms",
    "Action",
    39,
    pose(
      "Airborne",
      [
        [11, 6, 8, 49],
        [4, 15, 7, 48],
      ],
      [up, [-17, -11, 69]],
      -19,
      -14,
      -13,
      { tilt: -132 },
    ),
  );
  add(
    "Volleyball forearm pass",
    "Action",
    -41,
    pose(
      "Feet",
      [
        [-43, 78, 9],
        [-43, 78, 9],
      ],
      [
        [-87, -5, -9, -16, 4, 67],
        [-87, -5, -9, -16, 4, 65],
      ],
      21,
      9,
      -26,
    ),
  );
  add(
    "Straddle jump toe touch",
    "Action",
    -14,
    pose(
      "Airborne",
      [
        [-83, 6, 61, 49],
        [-83, 6, 61, 49],
      ],
      [
        [-56, -9, 58],
        [-56, -9, 58],
      ],
      32,
      18,
      -6,
    ),
  );

  // Dance
  add(
    "Knee slide with a chest pop",
    "Dance",
    -37,
    pose(
      "Knees",
      knees,
      [
        [-3, -122, 31, -14, 31],
        [-21, -92, 39, 4, -29],
      ],
      -21,
      [-14, 24],
      -14,
    ),
  );
  add(
    "Grand jeté with folded back leg",
    "Dance",
    -53,
    pose(
      "Airborne",
      [
        [-91, 4, 9, 43],
        [54, 115, 16, 53],
      ],
      [highArm, [-6, -7, 108]],
      -17,
      [2, 29],
      [-15, 26],
      { tilt: 13 },
    ),
  );
  add(
    "Locking with a raised heel",
    "Dance",
    24,
    pose(
      "Foot",
      [
        [-15, 25, 7],
        [-52, 88, 17, 42],
      ],
      [
        [-65, -81, 46, 16, 43],
        [-84, -64, 22, -16, -39],
      ],
      [8, -22, 16],
      [4, 31],
      [7, 19, -19],
    ),
  );
  add(
    "Flamenco skirt and high fan",
    "Dance",
    -19,
    pose(
      "Feet",
      [
        [-19, 38, 16],
        [-19, 38, 16],
      ],
      [
        [31, -32, 43, 0, 25, 54],
        [-154, -49, 22, 18, 27, 33],
      ],
      [-11, 19, 13],
      [-9, -31],
      [9, -27],
    ),
  );
  add(
    "Sweep through a coffee grinder",
    "Dance",
    27,
    pose(
      "Palm",
      [
        [-28, 8, 56, 27],
        [-91, 117, 15, 31],
      ],
      [[-77, -3, 2, 0, -78, 0], wing],
      [13, 19, -12],
      0,
      -15,
      { tilt: [77, 0, -9], extra: { leftClavicle: [0, 0, -12], leftHand: -8 } },
    ),
  );
  add(
    "Low curtsy with an offering",
    "Dance",
    39,
    pose(
      "Foot",
      [
        [-38, 73, 4],
        [13, 93, -11, 47],
      ],
      [
        [-67, -25, 19, -11, -24],
        [-61, -36, 14, -14, -21],
      ],
      23,
      [6, 14],
      -5,
    ),
  );
  add(
    "Tucked barrel turn",
    "Dance",
    15,
    pose(
      "Airborne",
      gathered,
      [
        [3, -128, 37, -35],
        [-61, -95, 26, -33],
      ],
      [13, 23],
      [6, 26],
      12,
      { tilt: [20, 0, 78] },
    ),
  );
  add(
    "Floor contraction with curved arms",
    "Dance",
    33,
    pose(
      "Seat",
      [bentSeat, [-96, 13, 19, 25]],
      [
        [-117, -62, 19, -34, 18],
        [-76, -91, 32, -21, 29],
      ],
      40,
      18,
      22,
    ),
  );
  add(
    "Heel lead in a soft shoe",
    "Dance",
    -37,
    pose(
      "Foot",
      [
        [-39, 12, 8, -7],
        [-10, 28, -4],
      ],
      [drape, [-9, -72, 56, 3, -16]],
      [-11, 11, 5],
      [-7, -25],
      [-12, -21],
    ),
  );
  add(
    "Lateral kneeling développé",
    "Dance",
    -6,
    pose(
      "Knee",
      [[-61, 3, 69, 53, 14], kneel],
      [
        [-18, -13, 117],
        [9, -12, 64],
      ],
      [2, 6, 16],
      [-5, 14, 13],
      [-11, -27],
    ),
  );
  add(
    "Tango check with broken wrists",
    "Dance",
    32,
    pose(
      "Feet",
      stepOut,
      [
        [-58, -21, 51, 6, 49],
        [-99, -52, 14, 27, -36],
      ],
      [-9, 28],
      [0, 41],
      [-11, -36],
    ),
  );
  add(
    "Pendulum leg and low wings",
    "Dance",
    -20,
    pose(
      "Foot",
      [[-34, 8, 54, 39], post],
      [
        [12, -8, 36],
        [17, -12, 42],
      ],
      [13, -21, 25],
      [0, 23, 17],
      [-8, -16, -14],
    ),
  );
  add(
    "Suspended stag arch",
    "Dance",
    41,
    pose(
      "Airborne",
      [
        [-64, 96, 28, 54],
        [41, 111, 23, 53],
      ],
      [up, highArm],
      -28,
      -22,
      -25,
      { tilt: -13 },
    ),
  );

  // Yoga
  add(
    "Warrior three with cactus arms",
    "Yoga",
    49,
    pose(
      "Foot",
      [
        [52, 0, 4, 26],
        [-3, 5, -6],
      ],
      [
        [-62, -94, 61],
        [-62, -94, 61],
      ],
      53,
      24,
      -11,
    ),
  );
  add(
    "Shoulder stand with split legs",
    "Yoga",
    -31,
    pose(
      "Shoulders",
      split,
      [
        [42, -16, 8],
        [42, -16, 8],
      ],
      26,
      0,
      11,
      rollover,
    ),
  );
  add(
    "Compass preparation",
    "Yoga",
    37,
    pose(
      "Seat",
      [[-140, 24, 45, 29, 21], long],
      [[-84, -18, 42], up],
      [6, -19, -19],
      [0, -17],
      [-4, 22],
    ),
  );
  add(
    "Gate with a side arch",
    "Yoga",
    -13,
    pose(
      "Knees",
      [[-8, 101, 5, 66], kneel],
      [wing, [-162, -18, 14]],
      [0, 0, -27],
      [0, -22, -18],
      [0, 27],
    ),
  );
  add(
    "Standing knee cradle",
    "Yoga",
    -39,
    pose(
      "Foot",
      [[-126, 118, 25, 22, 16], post],
      [at(0.33, 1.06, 0.32), at(0.036, 1.018, 0.381, -1)],
      4,
      0,
      13,
    ),
  );
  add(
    "Happy baby variation",
    "Yoga",
    29,
    pose(
      "Back",
      [
        [-125, 98, 31, -4, 17],
        [-125, 98, 31, -4, 17],
      ],
      [
        [-71, -25, 29],
        [-71, -25, 29],
      ],
      4,
      0,
      7,
      { tilt: -95 },
    ),
  );
  add(
    "Goddess with an eagle wrap",
    "Yoga",
    29,
    pose(
      "Feet",
      [
        [-48, 91, 25, -40, 5],
        [-48, 91, 25, -40, 5],
      ],
      [
        [-72, -112, 4, -36, 18],
        [-57, -115, 7, -42, 24],
      ],
      -5,
      12,
      -4,
    ),
  );
  add(
    "Straight leg L balance",
    "Yoga",
    47,
    pose(
      "Palms",
      [
        [-101, 3, 3, 51],
        [-101, 3, 3, 51],
      ],
      [
        [0, -3, -4, 0, -78, 0],
        [0, -3, -4, 0, -78, 0],
      ],
      4,
      0,
      7,
      { extra: { leftClavicle: [0, 0, -9], rightClavicle: [0, 0, 9], leftHand: -15, rightHand: -15 } },
    ),
  );
  add(
    "Wide angle side bind",
    "Yoga",
    21,
    pose(
      "Seat",
      [
        [-91, 8, 53, 16],
        [-93, 9, 47, 26],
      ],
      [
        [-130, -23, 42],
        [-158, -38, 19],
      ],
      [15, -28, -27],
      [6, -23, -22],
      [0, 32],
    ),
  );
  add(
    "Sugarcane preparation",
    "Yoga",
    -54,
    pose(
      "Foot",
      [
        [43, 117, 29, 42],
        [0, 0, -7],
      ],
      [
        [64, -17, 19],
        [-65, -12, 38],
      ],
      [35, 17, -14],
      [14, 27],
      [-14, 16],
    ),
  );
  add(
    "Bow lift",
    "Yoga",
    57,
    pose(
      "Belly",
      [
        [31, 111, 12, 54],
        [31, 111, 12, 54],
      ],
      [
        [65, -9, 11],
        [65, -9, 11],
      ],
      -24,
      -16,
      -8,
      prone,
    ),
  );
  add(
    "Half split with prayer twist",
    "Yoga",
    37,
    pose("Knee", [[-64, 3, 6, 18], kneel], prayer, [17, 24], [7, 27], [-13, 27]),
  );
  add(
    "Plough with one knee bent",
    "Yoga",
    -57,
    pose(
      "Shoulders",
      [
        [-139, 6, 6, 27],
        [-119, 105, 19, 36],
      ],
      [
        [47, -9, 12],
        [47, -9, 12],
      ],
      26,
      0,
      9,
      rollover,
    ),
  );

  // Floor
  add(
    "Crawl through a low gap",
    "Floor",
    53,
    pose(
      "Knee",
      [
        [-78, 98, 21, 71],
        [-33, 42, 13, 38],
      ],
      [
        [-116, -37, 8, 0, -48, 2],
        [-88, -52, 14, 0, -67, 3],
      ],
      [10, 17],
      [7, -14],
      -19,
      { tilt: 79 },
    ),
  );
  add(
    "Pivot on one hip",
    "Floor",
    18,
    pose(
      "Seat",
      [bentSeat, [-95, 7, 22, 19]],
      [
        [-28, -35, 16],
        [54, -8, 26],
      ],
      [-8, -28, 13],
      [4, -31],
      [11, 22],
    ),
  );
  add(
    "Push up to a pike",
    "Floor",
    57,
    pose(
      "Palms",
      [
        [-102, 7, 6, -23],
        [-102, 7, 6, -23],
      ],
      [
        [-168, -11, 8, 0, -44, 0],
        [-168, -11, 8, 0, -44, 0],
      ],
      7,
      4,
      9,
      { tilt: 131 },
    ),
  );
  add(
    "Prone crocodile rest",
    "Floor",
    -43,
    pose(
      "Belly",
      [
        [2, 16, 15, 37],
        [1, 7, 8, 31],
      ],
      [
        [-101, -102, 40, -41],
        [-108, -98, 35, -44],
      ],
      -16,
      0,
      [6, 41],
      prone,
    ),
  );
  add(
    "Walk up from kneeling",
    "Floor",
    22,
    pose("Knees", knees, [forward, back], [37, -27], [13, -18], -26),
  );
  add(
    "Supine heel slide",
    "Floor",
    -32,
    pose(
      "Back",
      [
        [-52, 91, 11, -25],
        [1, 2, 5, 14],
      ],
      [highArm, open],
      0,
      0,
      0,
      straightBack,
    ),
  );
  add(
    "Roll back from a hurdle sit",
    "Floor",
    48,
    pose(
      "Seat",
      [long, [-32, 149, 53, 65, -45]],
      [
        [-91, -23, 13],
        [-135, -11, 19],
      ],
      -26,
      11,
      21,
    ),
  );
  add(
    "Catch a sideways fall",
    "Floor",
    -16,
    pose(
      "Palm",
      [
        [-101, 34, 26, 31],
        [-127, 118, 21, 18],
      ],
      [[-13, -6, 31, 0, -78, 0], up],
      [-6, 0, -24],
      [5, 23, -11],
      [-5, -14],
    ),
  );
  add(
    "Sprinter kneeling to rise",
    "Floor",
    46,
    pose(
      "Knee",
      high,
      [
        [-68, -67, 6],
        [38, -73, 11],
      ],
      48,
      23,
      -19,
    ),
  );
  add(
    "Roll over with legs apart",
    "Floor",
    21,
    pose(
      "Shoulders",
      [
        [-82, 7, 62, 47],
        [-68, 13, 64, 39],
      ],
      [
        [47, -18, 7],
        [47, -18, 7],
      ],
      26,
      0,
      9,
      rollover,
    ),
  );
  add(
    "Low shin sweep",
    "Floor",
    -17,
    pose(
      "Seat",
      [
        [-144, 151, 65, 66, 51],
        [-94, 5, 42, 39],
      ],
      [
        [-52, -16, 46],
        [52, -19, 31],
      ],
      [11, 28],
      [4, 27],
      [-11, 18],
    ),
  );
  add(
    "Fallen star with twisted wrists",
    "Floor",
    26,
    pose(
      "Back",
      [
        [-8, 14, 37, 38],
        [-5, 9, 24, 27],
      ],
      [
        [-4, -9, 109, 0, 35],
        [-4, -7, 71, 0, -39],
      ],
      0,
      [0, 0, 12],
      [0, 38],
      straightBack,
    ),
  );
  add(
    "Prone reach for a heel",
    "Floor",
    53,
    pose(
      "Belly",
      [
        [14, 108, 15, 43],
        [2, 7, 9, 25],
      ],
      [
        [71, -8, 14],
        [-148, -27, 18],
      ],
      -19,
      [-11, 24],
      [-3, -27],
      prone,
    ),
  );
  const stridePose = pose("Feet", stride, [back, fist], 8),
    kick = pose("Foot", [[-83, 7, 48, 32], post], [wing, open], [4, 0, 18]),
    skater = pose("Foot", [post, [32, 48, 21, 24]], [back, forward], 34, 12, -21),
    lowSeat = pose("Seat", [bentSeat, bentSeat], [lap, lap], 11),
    crouched = pose("Feet", soft, [lap, offer], 34),
    turn = pose("Foot", [lift, post], [highArm, open], [0, 22], [-8, 19], [-5, -32]),
    bow = pose("Feet", base, [back, back], 43, 8, 12),
    longSplit = pose(
      "Seat",
      [
        [-91, 4, 52, 26],
        [-92, 7, 47, 34],
      ],
      [wing, open],
    ),
    soar = pose("Airborne", split, [wing, up], -6, [-7, 18], -14);

  // Affection
  ensemble(
    "Last touch before leaving",
    "Portrait",
    15,
    [
      role("Staying", 0, 0, 18, standing, [forward, rest], [0, 41], 8),
      role("Leaving", 0.96, 0.08, 48, reachOut, [offer, back], [2, -44]),
    ],
    [link(0, 1)],
    "affection",
  );
  ensemble(
    "Brush hair away from a cheek",
    "Portrait",
    -17,
    [
      role("Childhood friend", 0, 0, 0, lowSeat, [lap, drape], [-11, 32]),
      role("Confidant", 0.57, 0.3, -69, half, [rest, offer], 19, 18),
    ],
    [touch(1, "right", 0, "head", [0.098, 0.05, 0.032])],
    "affection",
  );
  ensemble(
    "Reassuring squeeze from the aisle",
    "Portrait",
    35,
    [
      role("Passenger", 0, 0, 0, stool, [drape, lap], [-8, 26]),
      role("Companion", 0.59, 0.17, -46, standing, [rest, offer], 21, 48),
    ],
    [touch(1, "right", 0, "leftElbow", [0.04, 0, 0.024])],
    "affection",
  );

  // Cooperation
  ensemble(
    "Pull on a heavy coat together",
    "Everyday",
    22,
    [
      role("Hurrying", 0, 0, 14, skater, [back, open], -9, 11),
      role("Holding coat", -0.46, -0.27, 39, standing, [forward, offer]),
    ],
    [shoulder(1, "left", 0, "right")],
    "cooperation",
  );
  ensemble(
    "Exchange a note under the table",
    "Everyday",
    18,
    [
      role("Sender", 0, 0, 15, stool, [[-22, -42, 23], lap], [5, -31]),
      role("Recipient", 0.68, 0.08, -9, stool, [lap, offer], [0, 33]),
    ],
    [link(0, 1)],
    "cooperation",
  );
  ensemble(
    "Pass down a paint roller",
    "Everyday",
    -28,
    [
      role("Painter", 0, 0, 41, standing, [offer, waist(-1)], 18, 21),
      role("Helper", 0.83, 0.11, -26, tall, [offer, [-119, -14, 1]], -21),
    ],
    [link(0, 1)],
    "cooperation",
  );

  // Duet
  ensemble(
    "Leap past a reaching partner",
    "Dance",
    12,
    [
      role("Reach", 0, 0, 0, flare, [wing, back]),
      role("Leap", 1.15, 0.11, -14, soar, [up, wing], -11, 4, 0.18),
    ],
    [link(0, 1)],
    "duet",
  );
  ensemble(
    "Trace a circle around a kneeling dancer",
    "Dance",
    -15,
    [
      role("Centre", 0, 0, 0, tall, [highArm, open], [-17, 36]),
      role("Orbit", 0.76, -0.21, -48, turn, [wing, offer]),
    ],
    [touch(1, "right", 0, "leftWrist", [0.032, 0.014, 0])],
    "duet",
  );
  ensemble(
    "Descend into a jazz split",
    "Dance",
    28,
    [
      role("Support", 0, 0, 39, crouched, [forward, open], 12, 43),
      role("Slider", 0.59, 0.5, -19, longSplit, [highArm, up]),
    ],
    [touch(0, "left", 1, "rightElbow", [0.048, 0.015, 0])],
    "duet",
  );

  // Athletic
  ensemble(
    "Balance a high side kick",
    "Action",
    -21,
    [role("Kicker", 0, 0, 0, kick), role("Spotter", -0.65, -0.15, 42, standing, [forward, rest])],
    [shoulder(1, "left", 0, "right")],
    "athletic",
  );
  ensemble(
    "Low grapple at the shoulder",
    "Action",
    6,
    [
      role("Push", 0, 0, 70, half, [forward, offer], -12, 16),
      role("Brace", 0.78, -0.11, -76, half, [offer, forward], -16, 21),
    ],
    [across, near],
    "athletic",
  );
  ensemble(
    "Assist a rise from a bench",
    "Action",
    -24,
    [
      role("Helper", 0, 0, 98, lean, [offer, open], 8, 27),
      role("Rising", 0.71, 0.06, -69, stool, [offer, forward], -12, 35),
    ],
    [touch(0, "left", 1, "rightElbow", [0.029, 0.028, 0])],
    "athletic",
  );

  // Editorial
  ensemble(
    "Frame a seated face from below",
    "Fashion",
    24,
    [
      role("Model", 0, 0, 0, stool, [waist(1), drape], [-8, 21]),
      role("Frame", 0.59, 0.17, -64, half, [up, highArm]),
    ],
    [touch(1, "right", 0, "neck", [0.076, 0.052, 0.015])],
    "editorial",
  );
  ensemble(
    "Long coat and floor silhouette",
    "Fashion",
    16,
    [
      role("Column", 0, 0, 32, standing, [collar(1), rest], [8, -27]),
      role("Hem", 0.45, 0.18, 24, floor, [open, highArm], [-8, -39], -6),
    ],
    [touch(1, "right", 0, "leftHip", [0.075, 0.028, 0.013])],
    "editorial",
  );
  ensemble(
    "Shadow across a brow",
    "Fashion",
    -24,
    [
      role("Shade", 0, 0, 47, standing, [highArm, waist(-1)]),
      role("Subject", 0.50, 0.03, -16, standing, [back, drape], [-16, 28]),
    ],
    [touch(0, "left", 1, "head", [-0.081, 0.129, 0.032])],
    "editorial",
  );
  ensemble(
    "Rival portraits across a chair back",
    "Fashion",
    19,
    [
      role("Rival", 0, 0, -46, stool, [crown(1), lap], [4, 44], -12),
      role("Challenger", 0.66, -0.05, 71, stool, [drape, back], [0, -41], 21),
    ],
    [],
    "editorial",
  );
  ensemble(
    "Draped sleeve over a kneeling model",
    "Fashion",
    29,
    [
      role("Seam", 0, 0, 0, tall, [waist(1), open], [-16, 22]),
      role("Drape", 0.46, -0.26, -18, standing, [crown(1), offer], 13, 24),
    ],
    [near],
    "editorial",
  );
  ensemble(
    "Pull a partner into the spotlight",
    "Fashion",
    -31,
    [
      role("Director", 0, 0, 48, standing, [forward, back], [0, -39]),
      role("Star", 0.82, 0.18, -62, balance, [up, forward], [-8, 27]),
    ],
    [link(0, 1)],
    "editorial",
  );
  ensemble(
    "Intersecting legs on the studio floor",
    "Fashion",
    3,
    [
      role("Recline", 0, 0, 49, floor, [drape, wing], [0, -27], -12),
      role("Counterline", 0.83, -0.29, -43, attentive, [highArm, lap], [0, 37]),
    ],
    [],
    "editorial",
  );
  ensemble(
    "Lean across the directors chair",
    "Fashion",
    -41,
    [
      role("Director", 0, 0, 0, stool, [lap, waist(-1)], [-13, -12]),
      role("Actor", -0.56, -0.14, 59, standing, [forward, open], [0, -26], 38),
    ],
    [shoulder(1, "left", 0, "right")],
    "editorial",
  );

  // Trio
  ensemble(
    "Guide through a crowd",
    "Everyday",
    28,
    [
      role("Guide", 0, 0, 0, stridePose, [forward, rest]),
      role("Visitor", 0.52, -0.36, -9, standing, [rest, forward], [8, 34]),
      role("Escort", 1.09, -0.24, -32, standing, [back, offer], [3, -24]),
    ],
    [near, shoulder(2, "right", 1, "left")],
  );
  ensemble("Rising spiral trio", "Dance", -21, [
    role("Root", 0, 0, 0, longSplit),
    role("Middle", -0.68, -0.43, -68, half, [highArm, open]),
    role("Peak", 0.62, -0.71, 62, turn, [up, highArm]),
  ]);
  ensemble("Clear a fallen hurdle", "Action", 19, [
    role("Chase", 0, 0, 24, skater),
    role("Clear", 1.43, 0.34, 77, flight, [back, forward], -14, 23, 0.22),
    role("Recover", 2.27, -0.65, -32, half, [offer, rest], 14, 34),
  ]);
  ensemble("Lean over a shared sketch", "Everyday", 3, [
    role("Illustrator", 0, 0, 0, standing, [forward, lap], 18, 39),
    role("Critic", -0.63, 0.44, 41, stool, [drape, lap], 19, 27),
    role("Client", 0.68, 0.48, -36, stool, [lap, offer], 13, 13),
  ]);
  ensemble(
    "Acrobat and two spotters",
    "Action",
    -18,
    [
      role("Acrobat", 0, 0, 0, stag),
      role("Low spot", -0.67, 0.15, 52, half, [forward, rest], -13),
      role("High spot", 0.63, 0.06, -53, standing, [offer, forward], 9),
    ],
    [
      touch(1, "left", 0, "rightHip", [-0.07, 0, 0.012]),
      touch(2, "right", 0, "leftHip", [0.07, 0, 0.012]),
    ],
  );
  ensemble("Split focus album cover", "Fashion", 12, [
    role("Profile", 0, 0, -24, tall, [drape, crown(-1)]),
    role("Lead", 0.61, -0.42, 11, standing, [collar(1), waist(-1)]),
    role("Silhouette", 1.21, 0.44, 61, attentive, [open, lap]),
  ]);
  ensemble(
    "Victory arm lift",
    "Portrait",
    -9,
    [
      role("Judge", 0, 0, 0, standing, [highArm, rest]),
      role("Winner", 0.71, 0.16, 0, balance, [highArm, highArm]),
      role("Coach", 1.42, 0.1, -11, cheer, [fist, highArm]),
    ],
    [
      touch(0, "left", 1, "rightWrist", [-0.036, 0, 0]),
      touch(2, "right", 1, "leftWrist", [0.036, 0, 0]),
    ],
  );

  // Quartet
  ensemble("Editorial zigzag", "Fashion", -12, [
    role("Low", 0, 0, 8, attentive),
    role("High", 0.36, -0.64, -26, standing, [drape, crown(-1)]),
    role("Perch", 1.02, 0.24, 33, stool, [collar(1), lap]),
    role("Turn", 1.67, -0.43, 87, stridePose),
  ]);
  ensemble("Jump through a moving gate", "Action", 21, [
    role("Left post", 0, 0, 0, standing, [up, open]),
    role("Right post", 1.68, -0.26, 0, standing, [rest, up]),
    role("Caller", -0.96, 0.65, 72, lean),
    role("Jumper", 0.86, 0.5, 18, flight, [fist, offer], 8, 17, 0.29),
  ]);
  ensemble(
    "Backstage bench gossip",
    "Everyday",
    3,
    [
      role("Whisper", 0, 0, 33, stool, [face(1), lap], [-8, 39], 23),
      role("Listen", 0.57, 0.09, -12, stool, [drape, lap], [8, -38, 15]),
      role("React", 1.23, 0.14, -31, stool, [bentArm, offer], -14, -12),
      role("Ignore", 1.96, -0.03, 48, stool, [lap, lap], 24, 37),
    ],
    [shoulder(2, "right", 1, "left")],
  );
  ensemble("Four beats of a solo", "Dance", -17, [
    role("Drop", 0, 0, 49, half, [back, up]),
    role("Fold", 0.86, 0.54, -24, lowSeat, [drape, drape], 19, 37),
    role("Unwind", 1.46, -0.53, 9, flare),
    role("Extend", 2.71, -0.03, 16, arch, [wing, up]),
  ]);
  ensemble(
    "Curtain call bow",
    "Dance",
    0,
    [
      role("Left end", 0, 0, 14, bow, [up, rest], 8, 27),
      role("Deep bow", 0.72, 0.33, 0, bow),
      role("Rise", 1.55, 0.33, 0, standing, [open, open], -11),
      role("Right end", 2.32, 0.12, -17, bow, [rest, up], 9, 26),
    ],
    [link(0, 1), link(1, 2), link(2, 3)],
  );
  ensemble("Inverted bookends", "Dance", -15, [
    role("Inversion", 0, 0, 0, stag),
    role("Echo", 0.93, 0.43, 31, tall, [up, open]),
    role("Reverse", 1.82, 0.67, -34, tall, [wing, highArm]),
    role("Return", 2.93, 0.09, 149, { ...stag, legs: split }),
  ]);
  ensemble("Picnic interrupted", "Everyday", 25, [
    role("Look out", 0, 0, 9, lowSeat, [forward, lap], -16),
    role("Spill", -0.95, 0.64, 64, attentive, [open, bentArm], -8, -14),
    role("Turn", 0.92, 0.5, -74, floor, [lap, lap], [-12, 39]),
    role("Arrive", -0.5, -0.94, 21, stridePose),
  ]);

  // Quintet
  ensemble("Low choir around a score", "Portrait", -3, [
    role("Tenor", 0, 0, 34, tall, [offer, offer]),
    role("Alto", 0.63, -0.35, 8, half, [drape, rest]),
    role("Score", 1.27, 0.58, 0, lowSeat, [offer, offer], 22),
    role("Bass", 1.95, -0.46, -12, half, [lap, offer]),
    role("Soprano", 2.62, 0.15, -31, tall, [drape, open]),
  ]);
  ensemble("Skating slalom", "Action", -18, [
    role("Cut", 0, 0, 27, skater),
    role("Set", 0.97, -0.63, -18, lean),
    role("Push", 2, 0.29, -23, reachOut),
    role("Check", 3.04, -0.41, 19, crouched),
    role("Drive", 4.06, 0.49, 42, skater, [fist, back]),
  ]);
  ensemble("Watching the final point", "Everyday", 7, [
    role("Shout", 0, 0, 0, cheer),
    role("Hope", 0.71, 0.17, 8, stool, [drape, drape]),
    role("Watch", 1.36, 0.34, -7, stool, [lap, lap], -9, 27),
    role("Pray", 2.01, 0.64, -26, tall, prayer),
    role("Gasp", 1.02, 1.15, 17, lowSeat, [face(1), open], -24),
  ]);
  ensemble("Circus pinwheel", "Dance", 19, [
    role("Handstand", 0, 0, 0, stag),
    role("Juggler", -1.14, 0.33, 54, cheer, [offer, highArm]),
    role("Clown", 0.34, 1.27, -25, half, [bentArm, wing]),
    role("Tumbler", 1.21, -0.09, 23, flight, [highArm, highArm], -11, 21, 0.35),
    role("Watch", -0.62, -1.04, -43, attentive),
  ]);
  ensemble(
    "Congratulate the captain",
    "Action",
    -11,
    [
      role("Captain", 0, 0, 0, standing, [fist, fist], -14),
      role("Teammate", -0.65, 0.11, 44, standing, [offer, up]),
      role("Manager", 0.57, -0.27, -41, standing, [rest, offer]),
      role("Dance", 1.47, 0.23, -18, turn),
      role("Wave", -1.47, -0.23, 41, cheer),
    ],
    [shoulder(1, "left", 0, "right"), shoulder(2, "right", 0, "left")],
  );
  ensemble("Garden party triangle", "Portrait", 28, [
    role("Listener", 0, 0, 0, floor, [lap, lap], -12),
    role("Pour", -0.79, -0.18, 52, lean),
    role("Toast", 1.03, 0.13, -44, attentive, [bentArm, lap]),
    role("Serve", 1.85, 0.49, -54, standing, [offer, offer]),
    role("Read", 0.49, -1.08, 158, lowSeat),
  ]);
  ensemble("Five dancers in a spiral", "Dance", -23, [
    role("Kneel", 0, 0, 0, half, [back, up]),
    role("Turn", -0.96, 0.39, 66, turn),
    role("Drop", -0.73, 1.39, 128, tall, [open, wing]),
    role("Sweep", 0.57, 1.69, 204, arch),
    role("Resolve", 1.29, 0.67, -69, half, [wing, up]),
  ]);

  // Sextet
  ensemble("Procession with a central aisle", "Everyday", 3, [
    role("First", 0, 0, 57, tall, [offer, rest]),
    role("Second", -0.44, -0.76, 48, tall, [up, offer]),
    role("Lead", 0.95, 0.47, 0, stridePose),
    role("Companion", 1.01, -0.62, 6, standing, [offer, offer]),
    role("Third", 1.9, 0, -54, tall, [rest, offer]),
    role("Fourth", 2.36, -0.86, -63, tall, [offer, up]),
  ]);
  ensemble("Radial speed skaters", "Action", 19, [
    role("Exit", 0, 0, 0, skater),
    role("Accelerate", 0.68, 1.17, 62, reachOut),
    role("Overtake", 2.01, 1.21, 121, skater, [fist, back]),
    role("Brake", 2.76, 0.05, 175, balance),
    role("Recover", 2.11, -1.19, -121, reachOut, [open, offer]),
    role("Corner", 0.71, -1.14, -61, skater),
  ]);
  ensemble("Film poster on a slope", "Fashion", -12, [
    role("Lead", 0, 0, 0, stool, [waist(1), lap]),
    role("Confidant", -0.71, 0.48, -32, lowSeat),
    role("Rival", 0.57, -0.68, 42, standing, [drape, waist(-1)]),
    role("Ally", 1.12, 0.29, -17, half),
    role("Observer", 1.86, -0.19, 87, stridePose),
    role("Outsider", 2.42, 0.71, 54, attentive, [highArm, lap]),
  ]);
  ensemble(
    "Twin acrobat teams",
    "Action",
    7,
    [
      role("Stag", 0, 0, 0, stag),
      role("Catch", 0.73, 0.16, -49, half, [offer, forward]),
      role("Spot", -0.68, -0.07, 56, standing, [forward, rest]),
      role("Brace", 1.53, 0.53, 66, lean),
      role("Guide", 2.94, 0.42, -52, half, [offer, forward]),
      role("Split", 2.24, 0.72, 34, { ...stag, legs: split }),
    ],
    [
      touch(1, "right", 0, "leftHip", [0.07, 0, 0.012]),
      touch(2, "left", 0, "rightHip", [-0.07, 0, 0.012]),
      touch(4, "right", 5, "leftHip", [0.07, 0, 0.012]),
    ],
  );
  ensemble("Conductor and chamber players", "Portrait", 25, [
    role("Conductor", 0, 0, 0, standing, [highArm, offer]),
    role("Viola", -1.4, 1.12, 103, lowSeat, [drape, offer]),
    role("Cello", -0.58, 1.93, 157, floor, [lap, offer]),
    role("Violin", 0.64, 2, -153, attentive, [drape, offer]),
    role("Flute", 1.49, 1.19, -96, lowSeat, [face(1), offer]),
    role("Percussion", 1.37, 0.02, -51, half, [fist, fist]),
  ]);
  ensemble("Street dance face off", "Dance", 17, [
    role("Caller", 0, 0, 73, lean, [forward, rest]),
    role("Pop", -0.97, -0.42, 32, flight, [fist, up], 8, 14, 0.19),
    role("Floor", -0.66, 0.83, 47, half, [open, back]),
    role("Lock", 1.27, 0.26, -65, turn),
    role("Beat", 2.39, -0.41, -41, flare),
    role("Jump", 2.61, 0.92, -64, soar, [up, wing], 6, 14, 0.13),
  ]);
  ensemble("Gather around the prize", "Everyday", 9, [
    role("Presenter", 0, 0, 0, standing, [offer, offer], 21),
    role("Point", -0.73, 0.02, 36, lean, [forward, rest]),
    role("Look", 0.63, -0.27, -23, bow, [rest, lap], 6, 19),
    role("Clap", 1.39, 0.12, -48, cheer, [bentArm, bentArm]),
    role("Judge", 0.91, 0.76, -38, stool, [offer, lap]),
    role("Winner", -0.38, 0.77, 145, half, [offer, offer], -9),
  ]);
}
