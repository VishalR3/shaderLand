// Each model faces +Z. The walkable back planes share heights with events.js.
const { sin, cos, PI, max } = Math;
const sides = [-1, 1];

export function grove(b, y, r, t, ruins) {
  for (let i = 0; i < 8; i++) {
    const x = r * 0.8 * sin(2.4 * i),
      z = r * 0.8 * cos(2.4 * i);
    if (ruins && i % 3 === 0) {
      b.box("#beb9a3", x, y + 1.4, z, 0.48, 1.5, 0.48, 0, 0, 0.06);
      b.box("#eee7d5", x, y + 2.94, z, 0.66, 0.18, 0.66);
      b.star("#5bffcf", x, y + 3.6 + 0.18 * sin(t + i), z, 0.28, 0.65, 0.28);
    } else {
      b.log("#725034", x, y + 0.86, z, 0.24, 1, 0.24);
      b.gem(
        i % 2 ? "#6cc460" : "#3f9555",
        x,
        y + 2.1,
        z,
        1.12,
        1.8,
        1.1,
        0,
        i,
        0.08 * sin(t),
      );
      b.gem("#bada4d", x, y + 2.98, z, 0.76, 1.2, 0.74);
    }
  }
}

function titan(b, t, elder) {
  const base = elder ? "#654835" : "#697267";
  const y = elder ? 7 : 4.5;
  const r = elder ? 4.3 : 4.8;
  b.ball(base, 0, y * 0.54, 0, r * 1.03, y * 0.48, r * 1.18);
  b.log("#50734d", 0, y - 0.36, 0, r, 0.36, r);
  b.ball(base, 0, y * 0.53, r + 0.95, 1.86, 1.45, 1.78);
  b.ball(
    elder ? "#447a40" : "#adc183",
    0,
    y * 0.49,
    r + 2.04,
    1.52,
    0.72,
    0.92,
  );
  for (const s of sides) {
    b.star(
      "#ffef8d",
      1.14 * s,
      y * 0.58,
      r + 2.18,
      0.34,
      0.17,
      0.28,
      0,
      0,
      -s * 0.21,
    );
    if (elder) {
      b.log(base, s * 1.8, y * 0.93, r + 1, 0.22, 1.55, 0.22, 0, 0, -s * 0.62);
      b.ball("#7daf55", s * 2.7, y + 1, r + 1, 1.62, 0.87, 1.54);
    }
    for (const end of sides) {
      const step = t * 1.65 + (s === end ? PI : 0);
      b.log(
        base,
        s * 2.88,
        y * 0.22 - 1 + max(0, sin(step)) * 0.52,
        end * 2.95 + 0.61 * cos(step),
        1.02,
        y * 0.28 + 1.1,
        1.07,
        0.12 * cos(step),
      );
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = (2 * PI * i) / 14;
    b.gem(
      elder ? "#608443" : "#93a18a",
      sin(a) * r,
      y * 0.71,
      cos(a) * r,
      1.21,
      1.09,
      1.34,
      0,
      a,
    );
    b.star(
      "#afe583",
      sin(a) * r * 1.22,
      y * 0.74,
      cos(a) * r * 1.22,
      0.16,
      0.4,
      0.16,
    );
  }
  grove(b, y, r, t, elder);
}

function whale(b, t) {
  b.ball("#4c85bb", 0, 0, 0, 3.34, 2.65, 6.6);
  b.ball("#c5eef9", 0, -1.17, 0.46, 3.12, 1.62, 6.05);
  const lift = sin(t * 0.83);
  b.ball("#467fa2", 0, lift, -6.2, 1.7, 1.4, 3.45, lift * 0.4);
  for (const s of sides) {
    b.gem(
      "#78bfd5",
      s * 1.66,
      lift * 2,
      -9,
      3,
      0.56,
      1.64,
      lift * 0.45,
      s * 0.46,
    );
    b.ball(
      "#66a6d1",
      s * 3.4,
      -0.8 - lift * 0.5,
      -0.51,
      1.18,
      0.48,
      3.44,
      0,
      -s * 0.76,
      s * 0.22,
    );
    b.star("#ecffff", s * 2.29, 0.29, 4.74, 0.31, 0.27, 0.37);
    for (let i = 0; i < 8; i++)
      b.star(
        "#8afff5",
        s * 3.25,
        0.2 + 0.55 * sin(i * 0.8 + t),
        2.7 - i * 0.81,
        0.16,
        0.16,
        0.16,
      );
    for (let i = 0; i < 6; i++)
      b.ball("#e3eff9", s * (2.8 + i * 0.19), -0.13, -3 - i, 0.94, 0.66, 0.98);
  }
  b.log("#6ca3c5", 0, 2.42, 0, 3.2, 0.18, 3.2);
}

function stag(b, t) {
  b.ball("#aae4e7", 0, 3.1, 0, 1.22, 1.2, 2.33);
  b.ball("#b9fbfa", 0, 4.15, 1.74, 0.82, 1.69, 0.94, 0.35);
  b.ball("#d9f3fb", 0, 5.63, 2.6, 0.87, 0.91, 1.36, 0.34);
  for (const s of sides) {
    b.star("#3269d5", s * 0.63, 5.76, 3.24, 0.23, 0.23, 0.24);
    b.gem("#55eada", s * 1.36, 6.92, 2.1, 0.35, 2.13, 0.34, -0.2, 0, -s * 0.75);
    for (let i = 0; i < 4; i++) {
      b.star(
        i % 2 ? "#b38aff" : "#6ffff6",
        s * (0.92 + i * 0.59),
        7.41 + i * 0.37,
        2,
        0.23,
        1.26,
        0.22,
        -0.28,
        0,
        s * (0.19 - 0.18 * i),
      );
    }
    for (const end of sides) {
      const wave = sin(t * 3) * s * end;
      b.gem(
        "#82d1f5",
        s * 0.76,
        1.38,
        end * 1.34,
        0.34,
        1.83,
        0.44,
        wave * 0.22,
      );
      b.star(
        "#88faff",
        s * 0.76,
        0.06,
        end * 1.34 - wave * 0.33,
        0.23,
        0.34,
        0.23,
      );
    }
  }
}

function leviathan(b, t) {
  for (let i = 0; i < 22; i++) {
    const x = 1.51 * sin(i * 0.63 + t),
      z = 4 - i * 1.14;
    const y = 2.3 * cos(i * 0.65 - t * 1.3) + max(0, 3 - i * 0.61);
    const r = (1 - i / 25) * 1.75;
    b.ball("#2b586f", x, y, z, r, r, 1.51);
    b.gem("#51cbaa", x, y + r, z, 0.38, r, 0.73, -0.54);
    for (const s of sides) b.star("#73ffed", x + s * r, y, z, 0.19, 0.18, 0.38);
    if (!i) {
      b.ball("#417995", x, y, z + 1, 2, 1.47, 2.08);
      for (const s of sides) {
        b.star("#ffe468", x + s * 1.3, y + 0.44, z + 2.37, 0.32, 0.24, 0.42);
        b.gem(
          "#95d8c8",
          x + s * 1.74,
          y + 1,
          z,
          0.58,
          2.32,
          0.6,
          -0.65,
          0,
          -s * 0.45,
        );
      }
    }
  }
}

function phoenix(b, t) {
  b.ball("#ba3934", 0, 0, 0, 1.27, 1.32, 2.42);
  b.ball("#ef7731", 0, 0.8, 2, 1, 1.1, 1);
  b.gem("#ffc242", 0, 0.61, 3.03, 0.61, 0.52, 0.92);
  for (const s of sides) {
    b.star("#fff3b0", s * 0.58, 1.01, 2.75, 0.16, 0.18, 0.24);
    const angle = 0.52 * sin(t * 2.31);
    for (let i = 0; i < 11; i++) {
      const d = 1 + i * 0.64;
      b.gem(
        i % 2 ? "#ff8734" : "#f34732",
        s * d * cos(angle),
        d * sin(angle),
        1 - i * 0.3,
        0.82,
        0.37,
        2.85 - i * 0.087,
        0.21,
        s * -0.58,
        s * angle,
      );
      b.star(
        "#ffe476",
        s * (d + 0.64) * cos(angle),
        (d + 0.64) * sin(angle) - 0.28,
        -1.03 - i * 0.21,
        0.31,
        0.16,
        0.91,
        0.21,
        s * -0.58,
        s * angle,
      );
    }
  }
  for (let j = -3; j <= 3; j++)
    b.gem(
      "#f56032",
      j * 0.58,
      0.46 * sin(t * 2 + j),
      -3.67,
      0.62,
      0.44,
      4.54,
      0.14,
      -j * 0.11,
    );
}

function dream(b, t) {
  b.ball("#302355", 0, 1.3, 0, 2.55, 2.82, 2.45);
  b.star("#bf7cfc", 0, 1.42, 2.09, 1.47, 0.68, 0.48);
  b.ball("#371e58", 0, 1.42, 2.46, 0.29, 0.63, 0.18);
  b.ring("#f1acff", 0, 2.38, -0.71, 3.56, 3.56, 3.56, 0, 0, t);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6 + t * 0.29;
    b.star(
      "#6fdbfa",
      cos(a) * 3.6,
      2.38 + sin(a) * 3.6,
      -0.71,
      0.23,
      0.48,
      0.22,
      0,
      0,
      a,
    );
    for (let k = 0; k < 6; k++) {
      const d = 1.91 + 0.69 * sin(t * 2 + k * 0.76);
      b.gem(
        k === 5 ? "#c798ff" : "#59398b",
        cos(a) * d,
        -k * 0.71,
        sin(a) * d,
        0.36,
        0.76,
        0.34,
        0,
        a,
      );
    }
  }
}

export function drawGiant(b, g, t) {
  switch (g.name) {
    case "Elderwood":
      return titan(b, t, true);
    case "Stoneback":
      return titan(b, t, false);
    case "Cloud Whale":
      return whale(b, t);
    case "Leviathan":
      return leviathan(b, t);
    case "Crystal Stag":
      return stag(b, t);
    case "Storm Phoenix":
      return phoenix(b, t);
    case "Dreamwalker":
      return dream(b, t);
  }
}
