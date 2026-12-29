/** Textures painted on canvases, and the materials of the 3D scene. Needs a browser. */
import {
  CanvasTexture, Color, DoubleSide, MeshStandardMaterial, RepeatWrapping, ShaderChunk, SRGBColorSpace
} from 'three';
import type { Material, Texture } from 'three';
import { pick, randomFrom } from './random';
import type { Random } from './random';
import type { FullSpot } from './plants';

export interface VillageMaterials {
  leaf: Material;
  shrubLeaf: Material;
  bambooLeaf: Material;
  blossom: Material;
  bark: Material;
  solid: Material;
  grass: Material;
  dirt: Material;
  paddy: Material;
  stone: Material;
  brick: Material;
  water: MeshStandardMaterial;
  dispose(): void;
}

/** The heart of a leaf cluster (`#ececec`) and the twig of a bamboo spray (`#cfcfcf`), as light rather than as screen colour. */
export const CLUSTER_SPOT: FullSpot = { u: 0.5, v: 0.5, grey: 0.838 };
export const SPRAY_SPOT: FullSpot = { u: 0.5, v: 0.7, grey: 0.624 };

const FACE_SIGN = 'gl_FrontFacing ? 1.0 : - 1.0';
const NORMAL_INCLUDE = '#include <normal_fragment_begin>';

/**
 * Keeps the normal on the back of a leaf card, so that every card is lit like the crown it belongs to. Throws when an
 * upgrade of Three.js changes the shader, instead of silently drawing dark crowns.
 */
function leafy(material: MeshStandardMaterial): MeshStandardMaterial {
  const chunk = ShaderChunk.normal_fragment_begin;
  if (!chunk.includes(FACE_SIGN)) throw new Error('Three.js changed normal_fragment_begin: leaves would be lit wrongly');
  const fixed = chunk.replace(FACE_SIGN, '1.0');
  material.onBeforeCompile = (shader) => {
    if (!shader.fragmentShader.includes(NORMAL_INCLUDE)) throw new Error('Three.js changed the standard material shader');
    shader.fragmentShader = shader.fragmentShader.replace(NORMAL_INCLUDE, fixed);
  };
  material.customProgramCacheKey = () => 'leafy';
  return material;
}

type Draw = (g: CanvasRenderingContext2D, size: number) => void;

function canvasTexture(size: number, draw: Draw): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('Cannot create a canvas for textures');
  draw(g, size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function tiling(size: number, draw: Draw, repeat = 1): CanvasTexture {
  const texture = canvasTexture(size, draw);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  return texture;
}

const grey = (value: number) => `rgb(${Math.round(value)},${Math.round(value)},${Math.round(value)})`;

/** One leaf growing from the origin along the x axis. */
function drawLeaf(g: CanvasRenderingContext2D, length: number, width: number, shade: number): void {
  g.fillStyle = grey(shade);
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(length * 0.3, -width, length * 0.75, -width, length, 0);
  g.bezierCurveTo(length * 0.75, width, length * 0.3, width, 0, 0);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(length * 0.06, 0);
  g.lineTo(length * 0.92, 0);
  g.stroke();
}

/** Leaves fanning out from the middle; sizes are shares of the picture. */
function leafCluster(rand: Random, length: number, width: number, leaves: number): CanvasTexture {
  return canvasTexture(256, (g, s) => {
    g.translate(s / 2, s / 2);
    for (let i = 0; i < leaves; i++) {
      g.save();
      g.rotate((i / leaves) * Math.PI * 2 + rand(-0.25, 0.25));
      drawLeaf(g, s * length * rand(0.85, 1.05), s * width * rand(0.85, 1.1), rand(205, 255));
      g.restore();
    }
    g.fillStyle = '#ececec';
    g.beginPath();
    g.arc(0, 0, s * 0.03, 0, Math.PI * 2);
    g.fill();
  });
}

/** Narrow leaves hanging from a twig. */
function bambooSpray(rand: Random): CanvasTexture {
  return canvasTexture(256, (g, s) => {
    g.lineCap = 'round';
    g.strokeStyle = '#cfcfcf';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(s * 0.5, 4);
    g.lineTo(s * 0.5, s * 0.6);
    g.stroke();
    for (let i = 0; i < 11; i++) {
      const side = i === 10 ? 0 : i % 2 ? 1 : -1;
      const length = s * rand(0.36, 0.46);
      const width = s * 0.034 * 1.7;
      g.save();
      g.translate(s * 0.5, s * (0.06 + 0.052 * i));
      g.rotate(Math.PI / 2 + side * rand(0.45, 0.95));
      g.fillStyle = grey(rand(195, 255));
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(length * 0.3, -width, length, 0);
      g.quadraticCurveTo(length * 0.3, width, 0, 0);
      g.fill();
      g.restore();
    }
  });
}

/** Speckled earth or grass; spots crossing an edge are repeated on the other side. */
function speckles(rand: Random, base: string, spots: readonly string[], count: number, repeat: number): CanvasTexture {
  const draw: Draw = (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < count; i++) {
      g.globalAlpha = rand(0.08, 0.4);
      g.fillStyle = pick(rand, spots);
      const radius = rand(1, i < count * 0.04 ? 46 : 6);
      const flat = radius * rand(0.5, 1);
      const x = rand(0, s);
      const y = rand(0, s);
      const angle = rand(0, 3);
      for (const dx of [-s, 0, s]) {
        for (const dy of [-s, 0, s]) {
          g.beginPath();
          g.ellipse(x + dx, y + dy, radius, flat, angle, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  };
  return tiling(512, draw, repeat);
}

/** Staggered bricks or slabs with worn faces. */
function paving(rand: Random, colors: readonly string[], rows: number, joint: string): CanvasTexture {
  return tiling(512, (g, s) => {
    const q = s / rows;
    g.fillStyle = joint;
    g.fillRect(0, 0, s, s);
    for (let row = 0; row < rows; row++) {
      const rowColors = Array.from({ length: rows }, () => pick(rand, colors));
      const shift = row % 2 ? q / 2 : 0;
      for (let column = -1; column < rows; column++) {
        const left = column * q + shift;
        g.fillStyle = rowColors[(column + rows) % rows];
        g.beginPath();
        g.roundRect(left + 2, row * q + 2, q - 4, q - 4, 5);
        g.fill();
        for (let spot = 0; spot < 7; spot++) {
          g.fillStyle = rand(0, 1) > 0.5 ? 'rgba(255,240,210,.1)' : 'rgba(60,30,10,.1)';
          g.beginPath();
          g.ellipse(left + rand(9, q - 9), row * q + rand(8, q - 8), rand(1, 7), rand(1, 5), 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  });
}

function ripples(rand: Random): CanvasTexture {
  return tiling(512, (g, s) => {
    g.fillStyle = '#7fb0a4';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 500; i++) {
      const color = rand(0, 1) > 0.5 ? '225,245,235' : '50,105,105';
      g.strokeStyle = `rgba(${color},${rand(0.05, 0.25)})`;
      g.lineWidth = rand(1, 3);
      const x = rand(0, s);
      const y = rand(0, s);
      const length = rand(8, 40);
      for (const dx of [-s, 0]) {
        g.beginPath();
        g.moveTo(x + dx, y);
        g.quadraticCurveTo(x + dx + length / 2, y - 5, x + dx + length, y);
        g.stroke();
      }
    }
  });
}

export function createMaterials(): VillageMaterials {
  const rand = randomFrom(23);
  const leaves = (map: Texture, roughness: number, emissive = '#000000') =>
    leafy(
      new MeshStandardMaterial({
        map, roughness, emissive: new Color(emissive), alphaTest: 0.45, side: DoubleSide, vertexColors: true
      })
    );
  const ground = (map: Texture, roughness = 1) => new MeshStandardMaterial({ map, roughness });
  const materials = {
    leaf: leaves(leafCluster(rand, 0.46, 0.13, 8), 0.62),
    shrubLeaf: leaves(leafCluster(rand, 0.47, 0.105, 9), 0.45),
    bambooLeaf: leaves(bambooSpray(rand), 0.75),
    blossom: leaves(leafCluster(rand, 0.44, 0.1, 6), 0.8, '#8a8272'),
    bark: new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    solid: new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    grass: ground(speckles(rand, '#7da24a', ['#6a9340', '#93b557', '#5d8638', '#a6bf66'], 2600, 60)),
    dirt: ground(speckles(rand, '#c98f5c', ['#d9a36e', '#b87c4b', '#e0b382'], 1500, 0.25)),
    paddy: ground(speckles(rand, '#7d4a33', ['#8c563c', '#683a28', '#9a664a', '#553022'], 2600, 0.3)),
    stone: ground(paving(rand, ['#a9a297', '#b8b1a5', '#9b948a', '#aea58f'], 5, '#77705f'), 0.92),
    brick: ground(paving(rand, ['#b9654a', '#c47256', '#ad5a41', '#a9604a'], 8, '#7d5a48'), 0.92),
    water: new MeshStandardMaterial({ map: ripples(rand), roughness: 0.12, metalness: 0.1 })
  };
  return {
    ...materials,
    dispose() {
      for (const material of Object.values(materials)) {
        material.map?.dispose();
        material.dispose();
      }
    }
  };
}
