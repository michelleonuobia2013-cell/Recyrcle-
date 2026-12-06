import * as THREE from 'three';

export interface ProceduralTextureSet {
  oakPlanks: THREE.CanvasTexture;
  victorianWall: THREE.CanvasTexture;
  cellarStone: THREE.CanvasTexture;
  mirrorSteel: THREE.CanvasTexture;
  crimsonCarpet: THREE.CanvasTexture;
  slateStair: THREE.CanvasTexture;
  bumpGrain: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Aged dark oak floorboards
  const [oakC, oakCtx] = makeCanvas(256);
  oakCtx.fillStyle = '#241b14';
  oakCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    oakCtx.fillStyle = row % 2 === 0 ? '#2a1f17' : '#201711';
    oakCtx.fillRect(0, y + 1, 256, 30);
    // Wood grain streaks
    for (let g = 0; g < 16; g++) {
      oakCtx.fillStyle = g % 2 === 0 ? 'rgba(10,7,5,0.22)' : 'rgba(72,52,38,0.14)';
      oakCtx.fillRect(0, y + 2 + g * 1.8, 256, 1);
    }
    // Plank joint
    const seamX = (row * 79 + 40) % 256;
    oakCtx.fillStyle = '#0d0907';
    oakCtx.fillRect(seamX, y, 2, 32);
    oakCtx.fillRect(0, y, 256, 1.5);
  }
  const oakPlanks = finalizeTexture(oakC, true, 6, 6, aniso);

  // 2. Peeling 1945 Victorian wallpaper & dark wood wainscoting
  const [wallC, wallCtx] = makeCanvas(256);
  wallCtx.fillStyle = '#18201e';
  wallCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    wallCtx.fillStyle = 'rgba(10, 14, 13, 0.55)';
    wallCtx.fillRect(x, 0, 3, 188);
    wallCtx.fillStyle = 'rgba(46, 58, 54, 0.24)';
    wallCtx.fillRect(x + 15, 0, 2, 188);
  }
  // Subtle vertical plaster aging streaks (no repeating dots)
  for (let i = 0; i < 24; i++) {
    const px = (i * 43 + 7) % 256;
    const h = 40 + ((i * 29) % 110);
    wallCtx.fillStyle = 'rgba(8, 10, 9, 0.28)';
    wallCtx.fillRect(px, 10 + ((i * 19) % 60), 2, h);
  }
  // Lower dark oak wainscoting & chair rail
  wallCtx.fillStyle = '#120d0a';
  wallCtx.fillRect(0, 192, 256, 64);
  wallCtx.fillStyle = '#2a1e15';
  wallCtx.fillRect(0, 188, 256, 6);
  for (let p = 0; p < 256; p += 64) {
    wallCtx.strokeStyle = '#1e150f';
    wallCtx.lineWidth = 2;
    wallCtx.strokeRect(p + 8, 200, 48, 46);
  }
  const victorianWall = finalizeTexture(wallC, true, 4, 1, aniso);

  // 3. Damp cellar stone tiles (316 & Underground)
  const [stoneC, stoneCtx] = makeCanvas(256);
  stoneCtx.fillStyle = '#181918';
  stoneCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const shade = 24 + ((r * 7 + c * 11) % 14);
      stoneCtx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade - 1})`;
      stoneCtx.fillRect(c * 64 + 2, r * 64 + 2, 60, 60);
    }
  }
  const cellarStone = finalizeTexture(stoneC, true, 5, 5, aniso);

  // 4. Mirror steel grid (Map 1: THE MAZE)
  const [mirC, mirCtx] = makeCanvas(256);
  mirCtx.fillStyle = '#334148';
  mirCtx.fillRect(0, 0, 256, 256);
  mirCtx.strokeStyle = '#6b8591';
  mirCtx.lineWidth = 3;
  mirCtx.strokeRect(4, 4, 248, 248);
  mirCtx.strokeStyle = 'rgba(180, 215, 228, 0.25)';
  mirCtx.lineWidth = 1;
  mirCtx.strokeRect(20, 20, 216, 216);
  const mirrorSteel = finalizeTexture(mirC, true, 4, 2, aniso);

  // 5. Crimson runner carpet
  const [carpC, carpCtx] = makeCanvas(256);
  carpCtx.fillStyle = '#380f12';
  carpCtx.fillRect(0, 0, 256, 256);
  carpCtx.strokeStyle = '#6e4e2a';
  carpCtx.lineWidth = 6;
  carpCtx.strokeRect(10, 0, 236, 256);
  carpCtx.fillStyle = 'rgba(130, 25, 29, 0.35)';
  for (let y = 16; y < 256; y += 32) {
    carpCtx.fillRect(48, y, 160, 12);
  }
  const crimsonCarpet = finalizeTexture(carpC, true, 1, 6, aniso);

  // 6. Dark obsidian slate for impossible staircases
  const [slateC, slateCtx] = makeCanvas(256);
  slateCtx.fillStyle = '#1b2024';
  slateCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    slateCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.2)';
    slateCtx.fillRect((i * 37) % 256, (i * 61) % 256, 28, 3);
  }
  const slateStair = finalizeTexture(slateC, true, 3, 3, aniso);

  // 7. Linear grayscale bump micro-relief map
  const [bumpC, bumpCtx] = makeCanvas(128);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = 110 + ((x * 17 + y * 31) % 36);
      bumpCtx.fillStyle = `rgb(${v},${v},${v})`;
      bumpCtx.fillRect(x, y, 2, 2);
    }
  }
  const bumpGrain = finalizeTexture(bumpC, false, 6, 6, aniso);

  // 8. Soft radial contact shadow disc
  const [shadC, shadCtx] = makeCanvas(128);
  const grad = shadCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    oakPlanks,
    victorianWall,
    cellarStone,
    mirrorSteel,
    crimsonCarpet,
    slateStair,
    bumpGrain,
    contactShadow,
    dispose: () => {
      oakPlanks.dispose();
      victorianWall.dispose();
      cellarStone.dispose();
      mirrorSteel.dispose();
      crimsonCarpet.dispose();
      slateStair.dispose();
      bumpGrain.dispose();
      contactShadow.dispose();
    },
  };
}
