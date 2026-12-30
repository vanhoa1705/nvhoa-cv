/** Vietnamese village dog, modelled after photos: lean, short-haired, with upright ears, a wedge-shaped head and a curled tail. */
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

/** Yellow with white socks, black with tan marks, or striped. */
export type DogCoat = 'yellow' | 'black' | 'brindle';

interface Look {
  fur: string;
  back: string;
  pale: string;
  ear: string;
}
const LOOKS: Record<DogCoat, Look> = {
  yellow: { fur: '#c98444', back: '#b06a31', pale: '#f3e6d0', ear: '#a9622d' },
  black: { fur: '#2e2927', back: '#211d1c', pale: '#b97a42', ear: '#231f1e' },
  brindle: { fur: '#a06a3a', back: '#8a5730', pale: '#efe1ca', ear: '#5a3a24' }
};

const BUILD: Build = {
  shoulder: [0.062, 0.36, 0.17],
  elbow: [0.064, 0.25, 0.145],
  wrist: [0.06, 0.1, 0.162],
  frontPaw: [0.06, 0.024, 0.172],
  hip: [0.06, 0.385, -0.2],
  knee: [0.07, 0.27, -0.15],
  hock: [0.063, 0.135, -0.285],
  hindPaw: [0.063, 0.024, -0.255],
  front: [0.054, 0.036, 0.022],
  hind: [0.074, 0.046, 0.022],
  paw: [0.028, 0.024, 0.04],
  neck: [[0, 0.435, 0.19], [0, 0.555, 0.265]],
  tail: [[0, 0.455, -0.275], [0, 0.55, -0.32], [0.01, 0.6, -0.25]],
  frontFade: [0.24, 0.39],
  hindFade: [0.31, 0.45],
  lean: 0.82
};

function body(fur: string): Clay {
  const clay = new Clay()
    // Deep chest, tucked-up belly, level back and rounded rump.
    .egg([0, 0.375, 0.11], [0.094, 0.126, 0.16], fur, 0.05, 0.1)
    .bone([0, 0.4, 0.06], [0, 0.42, -0.17], 0.088, 0.07, fur, 0.07)
    .egg([0, 0.415, -0.2], [0.078, 0.082, 0.095], fur, 0.05)
    .egg([0, 0.375, 0.22], [0.05, 0.07, 0.05], fur, 0.05)
    // Arched neck and wedge-shaped head.
    .bone([0, 0.425, 0.17], [0, 0.56, 0.255], 0.088, 0.06, fur, 0.05)
    .egg([0, 0.602, 0.293], [0.067, 0.059, 0.071], fur, 0.03, 0.12)
    .bone([0, 0.585, 0.335], [0, 0.572, 0.418], 0.043, 0.031, fur, 0.024)
    .bone([0, 0.56, 0.32], [0, 0.552, 0.402], 0.032, 0.021, fur, 0.015);
  for (const side of SIDES) clay.egg([side * 0.04, 0.578, 0.306], [0.031, 0.034, 0.04], fur, 0.025);
  addLegs(clay, BUILD, fur);
  return clay;
}

/** Colours of the coat: darker back, pale breast, belly, muzzle and socks. */
function coat(kind: DogCoat): Tint {
  const { smoothstep } = MathUtils;
  const { fur, back, pale } = LOOKS[kind];
  const [backTone, paleTone, stripeTone] = [back, pale, '#33231a'].map((c) => new Color(c));
  const dye = dyer(fur);
  return (color, { x, y, z }, normal) => {
    dye(color, backTone, 0.8 * smoothstep(normal.y, 0.3, 0.95) * smoothstep(y, 0.36, 0.44));
    if (kind === 'brindle') {
      const stripe = Math.sin(z * 105 + Math.sin(y * 30) * 1.1 + y * 14);
      dye(color, stripeTone, 0.85 * smoothstep(stripe, 0.1, 0.6) * smoothstep(y, 0.16, 0.26) * (1 - smoothstep(z, 0.25, 0.3)));
    }
    const jagged = 0.012 * Math.sin(x * 90 + z * 70);
    const sock = 1 - smoothstep(y + jagged, z < 0 ? 0.075 : 0.1, z < 0 ? 0.1 : 0.125);
    const breast = smoothstep(z, 0.2, 0.245) * (1 - smoothstep(Math.abs(x), 0.024, 0.046)) * (1 - smoothstep(y, 0.47, 0.53));
    const belly = 0.8 * smoothstep(-normal.y, 0.55, 0.9) * smoothstep(y, 0.24, 0.28) * (1 - smoothstep(y, 0.4, 0.46));
    const muzzle = smoothstep(z, 0.335, 0.365) * (1 - smoothstep(y + (z - 0.38) * 0.2, 0.566, 0.582));
    const blaze =
      kind === 'yellow' ? smoothstep(z, 0.31, 0.35) * (1 - smoothstep(Math.abs(x), 0.004, 0.012)) * smoothstep(normal.y, 0.2, 0.5) : 0;
    const brow = kind === 'black' ? 1 - smoothstep(Math.hypot(Math.abs(x) - 0.027, y - 0.642, z - 0.336), 0.008, 0.015) : 0;
    dye(color, paleTone, Math.max(sock, breast, belly, muzzle, blaze, brow));
  };
}

/** Curled over the back. */
function tail({ fur, pale }: Look): BufferGeometry {
  const [tone, light] = [new Color(fur), new Color(pale)];
  return tailThrough(
    [
      [0, 0.445, -0.25], [0, 0.5, -0.305], [0.002, 0.565, -0.32], [0.008, 0.612, -0.275], [0.018, 0.602, -0.218], [0.028, 0.553, -0.208],
      [0.034, 0.532, -0.243]
    ],
    0.031, 0.015, (t) => tone.clone().lerp(light, MathUtils.smoothstep(t, 0.74, 0.84))
  );
}

const upright = (side: number, look: Look): BufferGeometry =>
  ear({
    side,
    root: new Vector3(side * 0.042, 0.636, 0.276),
    along: new Vector3(side * 0.24, 1, 0.02),
    front: new Vector3(side * 0.42, 0, 1),
    length: 0.082,
    half: (t) => 0.031 * Math.pow(1 - t, 0.72) * (1 + 0.5 * t) + 0.0015,
    bend: 0,
    hollow: 0.016,
    thick: 0.007,
    inner: '#c99a86',
    outer: look.ear,
    rim: look.ear
  });

function makeDog(kind: DogCoat): BufferGeometry {
  const look = LOOKS[kind];
  const clay = body(look.fur);
  const tint = coat(kind);
  // A coarse net for trunk and legs, a fine one for the head; they overlap a little at the neck.
  const trunk = [
    lines([-0.16, 0.02], [0.16, 0]), lines([-0.01, 0.017], [0.13, 0.024], [0.56, 0]), lines([-0.34, 0.0215], [0.36, 0])
  ] as const;
  const head = [lines([-0.1, 0.0125], [0.1, 0]), lines([0.475, 0.0125], [0.69, 0]), lines([0.13, 0.0135], [0.47, 0])] as const;
  const pull = pullOf(BUILD);
  const snout = clay.cast([0, 0.575, 0.4], [0, 0.25, 1]);
  const mouth = Array.from({ length: 9 }, (_, i): Point => {
    const angle = -0.55 + (i / 8) * (Math.PI + 1.1);
    const { x, y, z } = clay.cast([0, 0.561, 0.37], [Math.cos(angle), 0.16 * Math.abs(Math.cos(angle)) - 0.12, Math.sin(angle) * 1.2]);
    return [x, y, z];
  });
  const face = [
    egg(0.0155, 0.012, 0.011, '#171313', 10, 7).translate(0, snout.y + 0.002, snout.z - 0.002),
    sweep(mouth, 0.0016, 0.0016, 4, '#2a1a16'),
    ...SIDES.flatMap((side) => [
      upright(side, look),
      ...eye(clay, side, {
        from: [0.012, 0.604, 0.318], towards: [0.6, 0.26, 0.9], size: 0.0112, iris: '#4a2a14', rim: '#17100e', pupil: 0.75, slant: 0.25
      })
    ])
  ];
  return joined([
    pin(clay.skin(trunk, tint, 0.02), pull),
    pin(clay.skin(head, tint, 0.01), pull),
    ...face.map((part) => pin(part, SKULL)),
    pin(tail(look), tailPull(BUILD))
  ]);
}

const pose = poser(BUILD, ([root], { time, gait, eat }) => {
  // Wags in bouts, and always a little while it walks.
  const bout = MathUtils.smoothstep(Math.sin(time * 0.6), 0.1, 0.5);
  root.rotation.z = (0.12 + 0.3 * bout) * Math.sin(time * 9) * (1 - 0.4 * gait);
  root.rotation.x = 0.3 * eat;
});

export const dogModel = (kind: DogCoat): AnimalModel => ({ shape: makeDog(kind), joints: jointsOf(BUILD), pose, steps: 11 });
