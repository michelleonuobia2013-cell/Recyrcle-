import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

/**
 * Composite 8-part humanoid figure with bottom-center ground pivot,
 * distinct roughness/material contrast, and radial contact shadow.
 */
export function createHumanoidFigure(
  coatHex: number,
  accentHex: number,
  textures: ProceduralTextureSet,
  options: { isFloatingEntity?: boolean; lanternColor?: number } = {}
): THREE.Group {
  const group = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({
    color: coatHex,
    roughness: 0.78,
    metalness: 0.06,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.45,
    metalness: 0.18,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: options.isFloatingEntity ? 0x0b0a0a : 0xd3c4b4,
    roughness: 0.62,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.35,
    metalness: 0.2,
  });

  // Contact shadow disc
  const shadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 16),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  group.add(shadowPlane);

  const bodyRoot = new THREE.Group();
  bodyRoot.name = 'bodyRoot';
  if (options.isFloatingEntity) {
    bodyRoot.position.y = 0.65;
  }
  group.add(bodyRoot);

  // Legs
  const legGeo = new THREE.CylinderGeometry(0.08, 0.065, 0.74, 10);
  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.name = 'leftLeg';
  leftLeg.position.set(-0.13, 0.37, 0);
  leftLeg.castShadow = true;
  bodyRoot.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, bootMat);
  rightLeg.name = 'rightLeg';
  rightLeg.position.set(0.13, 0.37, 0);
  rightLeg.castShadow = true;
  bodyRoot.add(rightLeg);

  // Tapered Coat Skirt + Torso
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.31, 0.58, 12), coatMat);
  skirt.position.y = 0.72;
  skirt.castShadow = true;
  bodyRoot.add(skirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.52, 12), coatMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Collar / Apron Accent
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.21, 0.16, 10), accentMat);
  collar.position.set(0, 1.42, 0.02);
  bodyRoot.add(collar);

  // Arms
  const armGeo = new THREE.CylinderGeometry(0.06, 0.05, 0.62, 10);
  const leftArm = new THREE.Mesh(armGeo, coatMat);
  leftArm.name = 'leftArm';
  leftArm.position.set(-0.27, 1.12, 0);
  leftArm.castShadow = true;
  bodyRoot.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, coatMat);
  rightArm.name = 'rightArm';
  rightArm.position.set(0.27, 1.12, 0);
  rightArm.castShadow = true;
  bodyRoot.add(rightArm);

  // Head & Realistic Hair Silhouette (dimmer natural tone so figures blend into shadows)
  const mutedSkinMat = new THREE.MeshStandardMaterial({
    color: options.isFloatingEntity ? 0x050505 : 0x9b8a7a,
    roughness: 0.72,
    metalness: 0.02,
  });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), mutedSkinMat);
  head.position.y = 1.62;
  head.castShadow = true;
  bodyRoot.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.146, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.68),
    new THREE.MeshStandardMaterial({ color: 0x111010, roughness: 0.9 })
  );
  hair.position.set(0, 1.64, -0.02);
  hair.rotation.x = -0.28;
  bodyRoot.add(hair);

  // Optional Handheld Lantern
  if (options.lanternColor !== undefined) {
    const lanternFrame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 0.16, 6),
      new THREE.MeshStandardMaterial({
        color: options.lanternColor,
        emissive: options.lanternColor,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );
    lanternFrame.position.set(0.32, 0.86, 0.18);
    bodyRoot.add(lanternFrame);
  }

  return group;
}

/**
 * Builds the signature Impossible Escher-inspired Atrium Staircases with glowing
 * teal/amber portals, tall Gothic enclosure towers, balustrades & silhouetted figures.
 */
export function createImpossibleStaircaseRig(textures: ProceduralTextureSet): THREE.Group {
  const rig = new THREE.Group();
  const treadMat = new THREE.MeshStandardMaterial({
    map: textures.slateStair,
    bumpMap: textures.bumpGrain,
    bumpScale: 0.03,
    roughness: 0.72,
    metalness: 0.18,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x141719,
    roughness: 0.42,
    metalness: 0.52,
  });
  const towerWallMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.victorianWall,
    roughness: 0.85,
    metalness: 0.06,
  });

  // Towering Gothic Atrium Upper Enclosure (eliminates black void above y=9)
  const northTower = new THREE.Mesh(new THREE.BoxGeometry(26, 18, 1.2), towerWallMat);
  northTower.position.set(0, 9, -24.5);
  rig.add(northTower);

  const westTower = new THREE.Mesh(new THREE.BoxGeometry(1.2, 18, 22), towerWallMat);
  westTower.position.set(-12.2, 9, -14);
  rig.add(westTower);

  const eastTower = new THREE.Mesh(new THREE.BoxGeometry(1.2, 18, 22), towerWallMat);
  eastTower.position.set(12.2, 9, -14);
  rig.add(eastTower);

  // Tall Gothic Pilasters & Arched Moonlit Windows
  for (const px of [-9.5, -4.5, 4.5, 9.5]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.9, 17, 1.6), railMat);
    pilaster.position.set(px, 8.5, -23.8);
    rig.add(pilaster);
  }

  // Grand Walkable Central Staircase (z = -4 to -14, y = 0 to 3.6) + Balustrades
  const stepCount = 16;
  const treadGeo = new THREE.BoxGeometry(4.6, 0.22, 0.68);
  const postGeo = new THREE.CylinderGeometry(0.05, 0.07, 0.95, 8);
  for (let i = 0; i < stepCount; i++) {
    const t = i / (stepCount - 1);
    const sy = t * 3.6 + 0.11;
    const sz = -4.3 - t * 9.7;
    const step = new THREE.Mesh(treadGeo, treadMat);
    step.position.set(0, sy, sz);
    step.castShadow = true;
    step.receiveShadow = true;
    rig.add(step);

    if (i % 3 === 0) {
      for (const side of [-2.15, 2.15]) {
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(side, sy + 0.5, sz);
        rig.add(post);
      }
    }
  }

  // Sloped Handrails along grand staircase
  for (const side of [-2.15, 2.15]) {
    const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 10.8), railMat);
    handrail.position.set(side, 2.78, -9.15);
    handrail.rotation.x = Math.atan2(3.6, 9.7);
    rig.add(handrail);
  }

  // Upper landing deck at z = -14..-18, y = 3.6
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 4.2), treadMat);
  deck.position.set(0, 3.45, -16);
  deck.receiveShadow = true;
  rig.add(deck);

  // Ornate Iron Chandelier suspended high above Foyer
  const chandelier = new THREE.Group();
  chandelier.position.set(0, 9.2, -5.5);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.8, 6), railMat);
  chain.position.y = 2.4;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.06, 8, 24), railMat);
  ring.rotation.x = Math.PI / 2;
  chandelier.add(chain, ring);
  for (let a = 0; a < 6; a++) {
    const ang = (a / 6) * Math.PI * 2;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd28a })
    );
    bulb.position.set(Math.cos(ang) * 1.4, 0.14, Math.sin(ang) * 1.4);
    chandelier.add(bulb);
  }
  rig.add(chandelier);

  // Diagonal & Inverted Impossible Staircases high in the Atrium
  const flightConfigs = [
    { pos: [-7.2, 4.8, -12], rotY: 0.45, rotZ: 0.22, count: 14 },
    { pos: [7.4, 5.4, -14], rotY: -0.55, rotZ: -0.25, count: 14 },
    { pos: [-5.5, 8.6, -17], rotY: 1.4, rotZ: 0.18, count: 12 },
    { pos: [5.5, 9.2, -19], rotY: -1.35, rotZ: -0.18, count: 12 },
    { pos: [0, 11.4, -16], rotY: Math.PI / 2, rotZ: 0.2, count: 16 },
  ];

  const floatTreadGeo = new THREE.BoxGeometry(2.2, 0.18, 0.55);
  for (const cfg of flightConfigs) {
    const flight = new THREE.Group();
    flight.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    flight.rotation.set(0, cfg.rotY, cfg.rotZ);
    for (let s = 0; s < cfg.count; s++) {
      const m = new THREE.Mesh(floatTreadGeo, treadMat);
      m.position.set(0, s * 0.26, -s * 0.52);
      flight.add(m);
    }
    const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.25, cfg.count * 0.6), railMat);
    stringer.position.set(1.05, (cfg.count * 0.26) / 2, -(cfg.count * 0.52) / 2);
    stringer.rotation.x = -0.45;
    flight.add(stringer);
    rig.add(flight);
  }

  // Glowing Upper Portal Doorways (Cyan-Teal & Warm Amber slits + soft volumetric light cones)
  const portalConfigs = [
    { x: -8.6, y: 6.4, z: -23.6, color: 0x5eead4 },
    { x: 8.2, y: 7.4, z: -23.6, color: 0xf5b963 },
    { x: -5.8, y: 11.2, z: -23.6, color: 0x67e8f9 },
    { x: 5.8, y: 11.8, z: -23.6, color: 0xfbbf24 },
  ];
  for (const p of portalConfigs) {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 3.2, 0.24),
      new THREE.MeshBasicMaterial({ color: p.color })
    );
    frame.position.set(p.x, p.y, p.z);
    rig.add(frame);

    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 5.2),
      new THREE.MeshBasicMaterial({
        color: p.color,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.set(p.x, p.y - 1.2, p.z + 2.1);
    beam.rotation.x = -0.42;
    rig.add(beam);
  }

  // Distant silhouettes standing on upper impossible landings
  const fig1 = createHumanoidFigure(0x14191b, 0x3b4448, textures);
  fig1.position.set(7.4, 5.4, -14);
  fig1.rotation.y = -0.8;
  rig.add(fig1);

  const fig2 = createHumanoidFigure(0x1b1918, 0x625a4f, textures);
  fig2.position.set(-7.2, 4.8, -12);
  fig2.rotation.y = 0.6;
  rig.add(fig2);

  return rig;
}

/**
 * Framed Doorway with solid jambs on both sides and glowing threshold slit.
 */
export function createDoorPortal(
  label: string,
  slitColor: number,
  textures: ProceduralTextureSet
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x261a12,
    roughness: 0.72,
    metalness: 0.1,
    bumpMap: textures.bumpGrain,
    bumpScale: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb8964c,
    roughness: 0.25,
    metalness: 0.88,
  });

  const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.1, 0.42), woodMat);
  leftJamb.position.set(-1.02, 1.55, 0);
  group.add(leftJamb);

  const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.1, 0.42), woodMat);
  rightJamb.position.set(1.02, 1.55, 0);
  group.add(rightJamb);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.28, 0.44), woodMat);
  lintel.position.set(0, 3.12, 0);
  group.add(lintel);

  // Slightly ajar wooden door leaf + glowing light slit (matching Map 3: 316 reference)
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.74, 2.95, 0.14), woodMat);
  leaf.position.set(-0.08, 1.48, 0.08);
  leaf.rotation.y = 0.22;
  group.add(leaf);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), brassMat);
  knob.position.set(0.64, 1.35, 0.22);
  group.add(knob);

  const slit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 2.9),
    new THREE.MeshBasicMaterial({ color: slitColor, side: THREE.DoubleSide })
  );
  slit.position.set(0.74, 1.46, -0.08);
  group.add(slit);

  group.userData.doorLabel = label;
  return group;
}

/**
 * Multi-part 1945 Mansion & Lab props (3-8 parts each, bottom-center pivot).
 */
export function createMansionProp(
  modelType: string,
  textures: ProceduralTextureSet
): THREE.Group {
  const g = new THREE.Group();
  const darkWood = new THREE.MeshStandardMaterial({
    color: 0x2a1d14,
    roughness: 0.65,
    metalness: 0.08,
    bumpMap: textures.bumpGrain,
    bumpScale: 0.02,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc29e54,
    roughness: 0.22,
    metalness: 0.9,
  });
  const castIron = new THREE.MeshStandardMaterial({
    color: 0x1b1e1f,
    roughness: 0.52,
    metalness: 0.72,
  });

  switch (modelType) {
    case 'grandfather_clock': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.65), darkWood);
      base.position.y = 0.225;
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.55, 0.52), darkWood);
      trunk.position.y = 1.2;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.65, 0.62), darkWood);
      hood.position.y = 2.25;
      const dial = new THREE.Mesh(
        new THREE.CircleGeometry(0.24, 20),
        new THREE.MeshStandardMaterial({ color: 0xe6dec8, roughness: 0.4 })
      );
      dial.position.set(0, 2.25, 0.32);
      const pendulum = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), brass);
      pendulum.rotation.x = Math.PI / 2;
      pendulum.position.set(0, 1.15, 0.28);
      g.add(base, trunk, hood, dial, pendulum);
      break;
    }
    case 'velvet_sofa': {
      const velvet = new THREE.MeshStandardMaterial({ color: 0x1f2f2b, roughness: 0.88 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.42, 1.1), velvet);
      seat.position.y = 0.35;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.75, 0.25), velvet);
      back.position.set(0, 0.75, -0.45);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.6, 1.1), velvet);
      armL.position.set(-1.32, 0.5, 0);
      const armR = armL.clone();
      armR.position.x = 1.32;
      g.add(seat, back, armL, armR);
      break;
    }
    case 'iron_stove': {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 1.3), castIron);
      body.position.y = 0.58;
      const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 10), castIron);
      flue.position.set(-0.6, 2.1, -0.35);
      const embers = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 0.24, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xe85d22 })
      );
      embers.position.set(0.2, 0.45, 0.65);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.34, 14), brass);
      pot.position.set(0.3, 1.32, 0);
      g.add(body, flue, embers, pot);
      break;
    }
    case 'copper_washtub': {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.1), darkWood);
      stand.position.y = 0.28;
      const basin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.52, 0.48, 16),
        new THREE.MeshStandardMaterial({ color: 0x9b5a34, roughness: 0.28, metalness: 0.85 })
      );
      basin.position.y = 0.75;
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(0.6, 16),
        new THREE.MeshStandardMaterial({ color: 0x3b585c, roughness: 0.12, metalness: 0.3 })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.94;
      g.add(stand, basin, water);
      break;
    }
    case 'dining_table': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 6.2), darkWood);
      top.position.y = 0.92;
      const legGeo = new THREE.CylinderGeometry(0.1, 0.08, 0.9, 8);
      for (const lx of [-1.1, 1.1]) {
        for (const lz of [-2.6, 2.6]) {
          const leg = new THREE.Mesh(legGeo, darkWood);
          leg.position.set(lx, 0.45, lz);
          g.add(leg);
        }
      }
      const candBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.35, 10), brass);
      candBase.position.set(0, 1.16, 0);
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffc66b })
      );
      flame.position.set(0, 1.38, 0);
      g.add(top, candBase, flame);
      break;
    }
    case 'wooden_cupboard': {
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 1.8), darkWood);
      cabinet.position.y = 1.1;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.15, 1.88), darkWood);
      trim.position.y = 2.22;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.08), brass);
      handle.position.set(0.68, 1.15, 0.2);
      g.add(cabinet, trim, handle);
      break;
    }
    case 'chem_bench': {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 1.4), darkWood);
      bench.position.y = 0.48;
      const rack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.4), castIron);
      rack.position.set(0, 1.02, -0.2);
      const colors = [0x8bd8d2, 0xd4403a, 0xa8c9d4];
      for (let i = 0; i < 3; i++) {
        const flask = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.42, 12),
          new THREE.MeshStandardMaterial({
            color: colors[i],
            emissive: colors[i],
            emissiveIntensity: 0.45,
            roughness: 0.15,
            transparent: true,
            opacity: 0.82,
          })
        );
        flask.position.set(-0.7 + i * 0.7, 1.24, 0.1);
        g.add(flask);
      }
      g.add(bench, rack);
      break;
    }
    case 'elevator_dial': {
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.25, 12), castIron);
      pedestal.position.y = 0.625;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 24), brass);
      ring.position.set(0, 1.32, 0);
      const core = new THREE.Mesh(
        new THREE.CircleGeometry(0.26, 20),
        new THREE.MeshBasicMaterial({ color: 0xb91c1c })
      );
      core.position.set(0, 1.32, 0.04);
      g.add(pedestal, ring, core);
      break;
    }
    default: {
      // Side table + antique item (radio, phone, typewriter, photo, reagent, locket, switch)
      const table = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 0.75), darkWood);
      table.position.y = 0.39;
      const artifact = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.28, 0.3),
        modelType === 'reagent_vial' || modelType === 'silver_locket'
          ? new THREE.MeshStandardMaterial({
              color: 0x99d9d4,
              emissive: 0x3b8a84,
              emissiveIntensity: 0.7,
              roughness: 0.15,
              metalness: 0.6,
            })
          : brass
      );
      artifact.position.y = 0.92;
      g.add(table, artifact);
      break;
    }
  }

  return g;
}
