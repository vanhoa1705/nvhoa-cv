/** Village cats, modelled after photos: a round head with a short nose, wide ears, soft body, and the tail held high. */
import { Color, MathUtils, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { pin } from './animal-rig';
import type { AnimalModel } from './animal-rig';
import { egg, SIDES } from './character-shapes';
import { Clay, joined, lines } from './clay';
import type { Tint } from './clay';
import { ear } from './ear';
import { sweep } from './geometry';
import type { Point } from './geometry';
import { SKULL, addLegs, dyer, eye, jointsOf, poser, pullOf, tailPull, tailThrough } from './pet';
import type { Build } from './pet';

/** Grey tabby, ginger tabby, or white with ginger and black patches. */
export type CatCoat = 'tabby' | 'ginger' | 'calico';

interface Look {
  fur: string;
  mark: string;
  pale: string;
  iris: string;
}
const LOOKS: Record<CatCoat, Look> = {
  tabby: { fur: '#9b8c78', mark: '#3b322b', pale: '#e6dccb', iris: '#a9b84a' },
  ginger: { fur: '#dd9a52', mark: '#b0622a', pale: '#f8ead4', iris: '#c9973a' },
  calico: { fur: '#f5eee2', mark: '#2f2825', pale: '#fbf6ec', iris: '#8fae52' }
};
const GINGER = '#d5863c';

const BUILD: Build = {
  shoulder: [0.036, 0.195, 0.098],
  elbow: [0.037, 0.135, 0.08],
  wrist: [0.034, 0.06, 0.098],
  frontPaw: [0.034, 0.016, 0.103],
  hip: [0.036, 0.205, -0.125],
  knee: [0.043, 0.14, -0.09],
  hock: [0.036, 0.072, -0.17],
  hindPaw: [0.036, 0.016, -0.15],
  front: [0.031, 0.024, 0.0165],
  hind: [0.044, 0.03, 0.0165],
  paw: [0.02, 0.0165, 0.026],
  neck: [[0, 0.235, 0.11], [0, 0.275, 0.155]],
  tail: [[0, 0.235, -0.175], [0, 0.315, -0.245], [0, 0.405, -0.255]],
  frontFade: [0.13, 0.21],
  hindFade: [0.165, 0.245],
  lean: 0.8
};
/** Middle of the head. */
const HEAD: Point = [0, 0.298, 0.178];

function body(fur: string, pale: string): Clay {
  const [, y, z] = HEAD;
  const clay = new Clay()
    .egg([0, 0.2, 0.065], [0.052, 0.066, 0.088], fur, 0.03, 0.1)
    .bone([0, 0.203, 0.04], [0, 0.208, -0.105], 0.055, 0.052, fur, 0.04)
    .egg([0, 0.205, -0.13], [0.051, 0.056, 0.056], fur, 0.03)
    .bone([0, 0.22, 0.095], [0, 0.275, 0.152], 0.05, 0.043, fur, 0.03)
    // Round skull, full cheeks, short muzzle with two pads, small chin.
    .egg(HEAD, [0.047, 0.043, 0.046], fur, 0.018)
    .egg([0, y - 0.013, z + 0.034], [0.022, 0.0165, 0.02], pale, 0.014)
    .egg([0, y + 0.004, z + 0.034], [0.012, 0.012, 0.02], fur, 0.014)
    .egg([0, y - 0.027, z + 0.034], [0.012, 0.009, 0.013], pale, 0.008);
  for (const side of SIDES) {
    clay
      .egg([side * 0.026, y - 0.013, z + 0.012], [0.024, 0.024, 0.027], fur, 0.018)
      .egg([side * 0.0095, y - 0.0145, z + 0.048], [0.0115, 0.0095, 0.0095], pale, 0.004);
  }
  addLegs(clay, BUILD, fur);
  return clay;
}

/** Stripes across the flanks, rings on the legs and the M on the forehead; or patches. */
function coat(kind: CatCoat): Tint {
  const { smoothstep } = MathUtils;
  const { fur, mark, pale } = LOOKS[kind];
  const [markTone, paleTone, gingerTone] = [mark, pale, GINGER].map((c) => new Color(c));
  const dye = dyer(fur);
  return (color, { x, y, z }, normal) => {
    const [hy, hz] = [y - HEAD[1], z - HEAD[2]];
    const head = smoothstep(z + (y - 0.27) * 0.5, 0.13, 0.15) * smoothstep(y, 0.235, 0.26);
    if (kind === 'calico') {
      const patch = (cx: number, cy: number, cz: number, r: number) => {
        const wave = 0.008 * Math.sin(x * 130 + z * 90) + 0.006 * Math.sin(y * 170);
        return 1 - smoothstep(Math.hypot(x - cx, y - cy, z - cz) + wave, r - 0.005, r + 0.005);
      };
      dye(color, gingerTone, Math.max(patch(0.05, 0.24, 0.02, 0.055), patch(-0.045, 0.22, -0.13, 0.055), patch(0.035, 0.335, 0.175, 0.036)));
      dye(color, markTone, Math.max(patch(-0.05, 0.25, 0.045, 0.045), patch(0.045, 0.23, -0.125, 0.048), patch(-0.036, 0.335, 0.17, 0.035)));
      return;
    }
    const flank = Math.sin(z * 185 + Math.sin(y * 38) * 0.9 - Math.abs(x) * 25) * smoothstep(y, 0.12, 0.16);
    const rings = Math.sin(y * 260 + z * 40) * (1 - smoothstep(y, 0.12, 0.16)) * smoothstep(y, 0.03, 0.05);
    const spine = (1 - smoothstep(Math.abs(x), 0.006, 0.014)) * smoothstep(normal.y, 0.5, 0.8);
    const trunk = Math.max(smoothstep(flank, 0.15, 0.65), smoothstep(rings, 0.2, 0.7), spine) * (1 - head);
    // Forehead lines, and a stroke from the eye across the cheek.
    const crown = smoothstep(hy, 0.017, 0.026) * smoothstep(hz, -0.045, -0.02) * smoothstep(Math.cos(x * 330), 0, 0.5);
    const cheek = smoothstep(Math.abs(x), 0.032, 0.038) * smoothstep(Math.sin(hy * 330 + hz * 60 + 0.8), 0.3, 0.8) * (1 - smoothstep(hy, 0.005, 0.015));
    dye(color, markTone, 0.82 * Math.max(trunk, crown * head, cheek * head));
    const belly = smoothstep(-normal.y, 0.45, 0.85) * smoothstep(y, 0.12, 0.15) * (1 - head);
    const breast = smoothstep(normal.z, 0.45, 0.8) * smoothstep(z, 0.11, 0.135) * (1 - smoothstep(y, 0.245, 0.265)) * smoothstep(y, 0.13, 0.16);
    const paws = 1 - smoothstep(y, 0.026, 0.036);
    dye(color, paleTone, Math.max(0.75 * belly, 0.8 * breast, (kind === 'ginger' ? 1 : 0.5) * paws));
  };
}

/** Raised, with the tip leaning back; ringed on tabbies. */
function tail(kind: CatCoat): BufferGeometry {
  const [tone, dark] = [LOOKS[kind].fur, kind === 'calico' ? GINGER : LOOKS[kind].mark].map((c) => new Color(c));
  const isDark = (t: number) => (kind === 'calico' ? t > 0.4 : t > 0.86 || (t * 5.4) % 1 < 0.4);
  return tailThrough(
    [[0, 0.225, -0.155], [0, 0.262, -0.205], [0, 0.325, -0.245], [0, 0.4, -0.25], [0, 0.46, -0.262], [0, 0.49, -0.292]],
    0.0185, 0.0125, (t) => tone.clone().lerp(dark, isDark(t) ? 0.85 : 0)
  );
}

const pointed = (side: number, kind: CatCoat): BufferGeometry => {
  const { fur, mark } = LOOKS[kind];
  const outer = kind === 'calico' ? (side > 0 ? GINGER : mark) : fur;
  return ear({
    side,
    root: new Vector3(side * 0.0265, HEAD[1] + 0.029, HEAD[2] - 0.006),
    along: new Vector3(side * 0.36, 1, -0.02),
    front: new Vector3(side * 0.45, 0.05, 1),
    length: 0.049,
    half: (t) => 0.0225 * Math.pow(1 - t, 0.8) * (1 + 0.25 * t) + 0.001,
    bend: 0,
    hollow: 0.011,
    thick: 0.005,
    inner: '#e0a99a',
    outer,
    rim: outer
  });
};

function makeCat(kind: CatCoat): BufferGeometry {
  const { fur, pale, iris } = LOOKS[kind];
  const clay = body(fur, pale);
  const tint = coat(kind);
  const trunk = [
    lines([-0.098, 0.0122], [0.098, 0]), lines([-0.01, 0.0118], [0.29, 0]), lines([-0.21, 0.0112], [0.19, 0])
  ] as const;
  const head = [lines([-0.075, 0.0083], [0.075, 0]), lines([0.232, 0.0083], [0.36, 0]), lines([0.085, 0.0088], [0.255, 0])] as const;
  const pull = pullOf(BUILD);
  const [, y, z] = HEAD;
  const nose = clay.cast([0, y - 0.006, z + 0.03], [0, 0.05, 1]);
  const lip = (side: number) =>
    Array.from({ length: 5 }, (_, i): Point => {
      const at = clay.cast([side * i * 0.0036, y - 0.02, z + 0.03], [side * i * 0.13, -0.12 - 0.1 * Math.sin((i / 4) * Math.PI), 1]);
      return [at.x, at.y, at.z];
    });
  const face = [
    egg(0.0058, 0.0042, 0.004, '#c9736b', 8, 6).translate(0, nose.y, nose.z),
    ...SIDES.flatMap((side) => [
      sweep(lip(side), 0.0009, 0.0009, 4, '#5a3a33'),
      pointed(side, kind),
      ...eye(clay, side, {
        from: [0.006, y + 0.002, z + 0.012], towards: [0.52, 0.17, 1], size: 0.0098, iris, rim: '#241a16', pupil: 0.34, slant: 0.22
      })
    ])
  ];
  return joined([
    pin(clay.skin(trunk, tint, 0.012), pull),
    pin(clay.skin(head, tint, 0.006), pull),
    ...face.map((part) => pin(part, SKULL)),
    pin(tail(kind), tailPull(BUILD))
  ]);
}

const pose = poser(BUILD, (joints, { time, eat }) => {
  // The tip follows the root like a slow whip. Sitting, the tail lies behind the cat.
  joints.forEach(({ rotation }, i) => {
    rotation.z = (0.1 + 0.08 * i) * Math.sin(time * 1.4 - i * 0.9);
    rotation.x = -[0.15, 0.4, 0.1][i] * eat;
  });
});

export const catModel = (kind: CatCoat): AnimalModel => ({ shape: makeCat(kind), joints: jointsOf(BUILD), pose, steps: 20 });
