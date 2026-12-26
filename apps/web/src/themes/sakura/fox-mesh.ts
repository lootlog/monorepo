type Point = [number, number, number];

type Surface = (u: number, v: number) => Point;

type Ring = [number, number, number, number, number];

const { sin, cos, PI } = Math;

function section(rings: Ring[], t: number): Ring {
  const phase = t * (rings.length - 1);
  const i = Math.floor(phase);
  const f = phase - i;

  const at = (index: number) =>
    rings[Math.min(rings.length - 1, Math.max(0, index))] ?? rings[0];

  const a = at(i - 1);
  const b = at(i);
  const c = at(i + 1);
  const d = at(i + 2);

  const channel = (k: 0 | 1 | 2 | 3 | 4) => {
    if (!a || !b || !c || !d) return 0;
    const left = (c[k] - a[k]) * 0.5;
    const right = (d[k] - b[k]) * 0.5;

    return (
      b[k] +
      f *
        (left +
          f *
            (3 * (c[k] - b[k]) -
              2 * left -
              right +
              f * (2 * (b[k] - c[k]) + left + right)))
    );
  };

  return [channel(0), channel(1), channel(2), channel(3), channel(4)];
}

function difference(a: Point, b: Point): Point {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function normal([x, y, z]: Point, [a, b, c]: Point): Point {
  const n = [y * c - z * b, z * a - x * c, x * b - y * a] as const;
  const length = Math.hypot(...n) || 1;

  return [n[0] / length, n[1] / length, n[2] / length];
}

export function foxMesh() {
  const vertices: number[] = [];
  const indices: number[] = [];
  let seed = 71;

  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;

    return (seed >>> 0) / 4294967296;
  }

  function furProfile(part: number, [x, y]: Point, u: number, v: number) {
    const lock = sin(v * 9 + u * 7) * sin(v * 3 - u * 8);
    const cluster = (1 + lock) * 0.5;
    const drift = lock * 0.13;

    if (part === 4) {
      const direction = tailDirection(u);
      direction[0] += drift;

      return {
        direction,
        scale: (0.37 + 0.54 * cluster ** 2) * (0.44 + 0.56 * sin(PI * u)),
        spread: 3.2,
        loft: 0.18 + cluster * 0.16,
        sweep: lock * 0.12 - 0.24,
        depth: 0.42,
      };
    }

    if (part === 11) {
      return {
        direction: [0.85 + drift, -0.35, 0] as const,
        scale: 0.6 + 0.45 * cluster,
        spread: 1.8,
        loft: 0.27,
        sweep: lock * 0.15,
        depth: 0.4,
      };
    }

    const cheek = part === 1 && x < 20 && y < 8;
    const bib = part === 0 && y > 96 && y < 174;
    const tuft = cheek || bib;

    return {
      direction: [
        drift + (cheek ? -0.84 : bib ? 0.04 : -0.38),
        cheek ? -0.18 : part === 2 ? 0.55 : -0.87,
        0,
      ] as const,
      scale: tuft
        ? cheek
          ? 0.46 + 1.18 * cluster ** 3
          : 0.78 + 1.04 * cluster ** 2
        : part === 1
          ? 0.14
          : 0.58,
      spread: bib ? 5.9 : tuft ? 4.1 : 1.6,
      loft: 0.28,
      sweep: lock * 0.15,
      depth: cheek ? 0.87 : bib ? 0.55 : 0.42,
    };
  }

  function surface(
    point: Surface,
    part: number,
    rows: number,
    sides: number,
    fur = 0,
    length = 0,
  ) {
    const start = vertices.length / 10;

    const sample = (u: number, v: number, strand: boolean) => {
      const p = point(u, v);

      const n = normal(
        difference(point(u, v + 0.003), point(u, v - 0.003)),
        difference(
          point(Math.min(1, u + 0.003), v),
          point(Math.max(0, u - 0.003), v),
        ),
      );

      const shade = strand ? random() * 0.19 - 0.1 : 0;

      const add = (position: Point, tip: number) =>
        vertices.push(
          ...position,
          ...n,
          part,
          u,
          part === 2 ? cos(v) : shade,
          tip,
        );

      if (!strand) {
        add(p, 0);

        return;
      }

      const [x, y, z] = p;

      const { scale, spread, direction, loft, sweep, depth } = furProfile(
        part,
        p,
        u,
        v,
      );

      const [flow, drop, curl] = direction;
      const size = length * (0.72 + 0.28 * random()) * scale;
      const width = spread * (0.35 + random());
      const angle = random() * PI;
      const dx = width * cos(angle);
      const dy = width * sin(angle);
      const base = vertices.length / 10;
      add([x - dx, y - dy, z - 0.5], 0);
      add([x + dx, y + dy, z + 0.5], 0);

      add(
        [
          x + size * (flow + n[0] * 0.44),
          y + size * (drop + n[1] * loft + sweep),
          z + size * (curl + n[2] * depth + random() * 0.18 - 0.09),
        ],
        1,
      );
      indices.push(base, base + 1, base + 2);
    };

    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j < sides; j++) {
        sample(i / rows, (j / sides) * 2 * PI, false);

        if (i === rows) continue;
        const a = start + i * sides + j;
        const b = start + i * sides + ((j + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }

    for (let i = 0; i < fur; i++) sample(random(), random() * 2 * PI, true);
  }

  function upright(
    rings: Ring[],
    part: number,
    strands: number,
    length: number,
  ) {
    surface(
      (u, v) => {
        const [x, y, z, rx, rz] = section(rings, u);

        return [x + rx * cos(v), y, z - rz * sin(v)];
      },
      part,
      (rings.length - 1) * 4,
      24,
      strands,
      length,
    );
  }

  function oval(center: Point, radii: Point, part: number) {
    surface(
      (u, v) => {
        const a = (u - 0.5) * PI;
        const x = radii[0] * cos(a) * cos(v);
        const z = -radii[2] * cos(a) * sin(v);

        return [center[0] + x, center[1] + radii[1] * sin(a), center[2] + z];
      },
      part,
      12,
      20,
    );
  }

  upright(
    [
      [231, 15, 0, 27, 24],
      [233, 32, 0, 40, 35],
      [239, 57, 0, 49, 42],
      [257, 84, 0, 58, 42],
      [276, 106, 0, 52, 40],
      [294, 126, 0, 44, 39],
      [300, 146, 0, 39, 36],
      [305, 163, 0, 32, 32],
      [309, 184, 0, 23, 24],
      [310, 196, 0, 1, 1],
    ],
    0,
    5200,
    12,
  );

  for (const side of [-1, 1]) {
    const foot = 304 - side * 6;
    upright(
      [
        [225, 7, side * 27, 11, 9],
        [228, 18, side * 29, 22, 16],
        [237, 34, side * 31, 32, 21],
        [237, 49, side * 30, 36, 22],
        [234, 63, side * 27, 34, 20],
        [230, 76, side * 23, 24, 16],
        [232, 90, side * 16, 11, 7],
        [243, 98, side * 10, 4, 3],
      ],
      3,
      1200,
      10,
    );
    const ankle = side > 0 ? 250 : 260;
    upright(
      [
        [ankle, 0, side * 30, 30, 9],
        [ankle, 6, side * 30, 39, 13],
        [ankle, 12, side * 30, 41, 14],
        [249, 19, side * 30, 37, 13],
        [228, 24, side * 29, 15, 11],
        [224, 29, side * 28, 8, 6],
      ],
      3,
      0,
      0,
    );
    upright(
      [
        [foot, 6, side * 18, 5, 6],
        [foot, 12, side * 18, 7, 7.5],
        [foot - 1, 21, side * 18, 7.4, 7.6],
        [foot - 2, 29, side * 18, 6.7, 7.2],
        [foot - 4, 48, side * 19, 8.3, 9],
        [foot - 7, 65, side * 20, 11.4, 11],
        [foot - 10, 77, side * 21, 14.5, 14],
        [foot - 13, 93, side * 21, 18, 17],
        [foot - 15, 109, side * 16, 16, 14],
        [foot - 15, 122, side * 14, 7, 8],
      ],
      10,
      360,
      5,
    );
    upright(
      [
        [foot + 5, 0, side * 18, 8, 6],
        [foot + 5, 2, side * 18, 11, 9],
        [foot + 3, 6, side * 18, 10.5, 9.5],
        [foot + 1, 10, side * 18, 9, 8],
        [foot, 14, side * 18, 6, 6],
      ],
      7,
      0,
      0,
    );

    for (const toe of [-1, 0, 1]) {
      const offset = Math.abs(toe);
      oval(
        [foot + 14 - 3 * offset, 4.5, side * 18 + toe * 5.8],
        [5.7, 4.5, 3.8],
        7,
      );
    }
  }

  const skull: Ring[] = [
    [-34, 0, 0, 1, 1],
    [-25, 2, 0, 24, 28],
    [-7, 2, 0, 30, 33],
    [8, 2, 0, 29, 34],
    [21, -2, 0, 22, 26],
    [31, -6, 0, 15, 17],
    [43, -8, 0, 10.4, 11.6],
    [54, -6.5, 0, 6, 7],
    [57, -7, 0, 2, 2],
  ];

  surface(
    (u, v) => {
      const [x, y, z, h, w] = section(skull, u);

      return [
        x,
        y + h * cos(v),
        z +
          w *
            sin(v) *
            (1 + 0.21 * Math.max(0, -sin(v * 2) * Math.sign(sin(v)))),
      ];
    },
    1,
    40,
    36,
    3400,
    8,
  );

  for (const side of [-1, 1]) {
    surface(
      (u, v) => {
        const taper = (1 - u) ** 0.77 * (1 + 0.09 * sin(PI * u));
        const inside = Math.max(0, cos(v));
        const x = 13 * taper * cos(v) - 12 * taper * inside ** 4;
        const z = -19 * taper * sin(v);

        return [
          -6 - 6 * u + x * 0.84 - side * z * 0.543,
          13 + 40 * u,
          side * (20 + 13 * u) + z * 0.84 + side * x * 0.543,
        ];
      },
      2,
      18,
      28,
      360,
      5,
    );

    for (const [height, reach, sweep, lift] of [
      [0, 48, 27, 1],
      [-6, 45, 28, -1],
      [-12, 39, 22, -4],
    ] as const) {
      surface(
        (u, v) => {
          const width = (1 - u) ** 0.76;

          return [
            3 - sweep * u + 15 * width * cos(v),
            height + lift * u - 2 * sin(PI * u) + 8 * width * sin(v),
            side * (15 + (reach - 15) * u),
          ];
        },
        6,
        10,
        12,
      );
    }

    const eyeStart = vertices.length / 10;
    const columns = 24;

    for (let i = 0; i <= columns; i++) {
      const t = i / columns;
      const [x, center, , h, w] = section(skull, 0.485 + 0.151 * t);
      const lid = 4.4 - 2.85 * t - 0.55 * sin(PI * t);
      const depth = (y: number) => w * Math.sqrt(1 - ((y - center) / h) ** 2);
      const arch = sin(PI * t) ** 0.84;

      for (const row of [-1, 0, 1]) {
        const rise = arch * (row === 1 ? 5.55 : row * 2.15);
        vertices.push(
          x,
          lid,
          side * (depth(lid) + 0.49 + arch * 0.32),
          0,
          0,
          side,
          5,
          t,
          rise,
          side * (depth(lid + rise) - depth(lid)),
        );

        if (row === 1 || i === columns) continue;
        const k = eyeStart + i * 3 + row + 1;
        indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
      }
    }

    surface(
      (u, v) => {
        const [x, y, , h, w] = section(skull, 0.603 + u * 0.29);
        const dip = 0.34 + 0.045 * sin(PI * u);
        const radius = 0.52 * sin(PI * u);

        return [
          x,
          y - h * dip + radius * cos(v),
          side *
            (w *
              Math.sqrt(1 - dip * dip) *
              (1 + 0.42 * dip * Math.sqrt(1 - dip * dip)) +
              radius * sin(v)),
        ];
      },
      8,
      16,
      6,
    );
  }

  oval([55, -4.5, 0], [4.6, 4.2, 6.4], 8);
  oval([57, -2.8, 1], [1.5, 0.9, 2.6], 9);

  const tail: Ring[] = [
    [208, 43, 9, 12, 13],
    [185, 34, 28, 16, 18],
    [181, 18, 49, 18, 20],
    [199, 11, 64, 21, 23],
    [226, 10, 70, 20, 25],
    [249, 11, 72, 20, 23],
    [265, 8, 69, 15, 17],
    [278, 3, 64, 8, 10],
    [292, -3, 59, 0.3, 0.3],
  ];

  function tailDirection(u: number): Point {
    const [x, y, z] = difference(
      sectionPoint(u + 0.005),
      sectionPoint(u - 0.005),
    );

    const length = Math.hypot(x, y, z) || 1;

    return [x / length, y / length, z / length];
  }

  surface(
    (u, v) => {
      const [x, y, z, h, w] = section(tail, u);
      const [dx, dy] = tailDirection(u);
      const a = Math.atan2(dy, dx);
      const lock = 1 + 0.025 * sin(7 * v + 5 * u) + 0.018 * sin(11 * v - 9 * u);
      const radius = h * cos(v) * lock;

      return [x - radius * sin(a), y + radius * cos(a), z + w * sin(v) * lock];
    },
    4,
    48,
    32,
    3200,
    21,
  );

  function sectionPoint(u: number): Point {
    const [x, y, z] = section(tail, Math.max(0, Math.min(1, u)));

    return [x, y, z];
  }

  upright(
    [
      [325, 0, -33, 17, 7],
      [326, 4, -33, 23, 12],
      [322, 10, -33, 23, 14],
      [318, 17, -33, 17, 11],
      [316, 20, -33, 3, 3],
    ],
    11,
    520,
    6,
  );

  surface(
    (u, v) => {
      const round = Math.sqrt(1 - u ** 7);

      return [u, 1.65 * cos(v) * round, (3.4 + u * 1.2) * sin(v) * round];
    },
    12,
    20,
    14,
  );

  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
  };
}
