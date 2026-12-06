import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { resolvePlayerMovement } from '../game/collision';
import { MAPS_DATA } from '../game/mapsData';
import { computeCarrySpeed } from '../game/puzzlesAndEndings';
import type {
  CameraMode,
  CharacterCustomization,
  DoorNode,
  GameSaveState,
  GameSettings,
  GraphicsQuality,
  InteractableProp,
  MapId,
  NpcId,
  NpcRuntimeState,
  RemotePlayerState,
  ThemeMode,
  Vec3,
} from '../game/types';
import {
  createDoorPortal,
  createHumanoidFigure,
  createImpossibleStaircaseRig,
  createMansionProp,
} from './models';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';

export interface NearestTarget {
  kind: 'door' | 'prop' | 'npc';
  id: string;
  label: string;
  door?: DoorNode;
  prop?: InteractableProp;
  npcId?: NpcId;
}

export interface EngineCallbacks {
  onNearestTarget: (target: NearestTarget | null) => void;
  onPlayerMove: (pos: Vec3, yaw: number, stamina: number) => void;
  onFootstep: (heavy: boolean) => void;
  onInteract: (target: NearestTarget) => void;
}

// Module-scoped scratch vectors (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RecyrcleRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private isSoftwareGl: boolean;
  private callbacks: EngineCallbacks;

  private mapGroup = new THREE.Group();
  private npcMeshes = new Map<NpcId, THREE.Group>();
  private remoteMeshes = new Map<string, THREE.Group>();
  private playerMesh: THREE.Group;
  private mirrorDoppelganger: THREE.Group | null = null;
  private clockHandsGroup: THREE.Group | null = null;
  private curtainMeshes: THREE.Mesh[] = [];
  private rainPoints: THREE.Points | null = null;
  private doorMeshes = new Map<string, THREE.Group>();
  private propMeshes = new Map<string, THREE.Group>();

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private torchLight: THREE.SpotLight;
  private torchTarget = new THREE.Object3D();
  private envTex: THREE.Texture;

  private currentMapId: MapId = 'mansion';
  private playerPos: Vec3 = { x: 0, y: 0, z: 7 };
  private playerYaw = 0;
  private playerPitch = 0;
  private stamina = 100;
  private strideAccum = 0;
  private isSitting = false;
  private reflectionSeed = 777;

  private keys = new Set<string>();
  private joyVec = { x: 0, y: 0 };
  private isDraggingLook = false;
  private lastPointer = { x: 0, y: 0 };

  private settings: GameSettings;
  private mode: 'title' | 'playing' | 'paused' = 'title';
  private torchOn = true;
  private blackoutActive = false;
  private flashbackTone: 'none' | 'sepia' | 'crimson' | 'cold' = 'none';
  private disorientationTimer = 0;
  private changerDestination = 13;
  private hiddenRooms: string[] = [];
  private collectedIds: string[] = [];
  private inventoryWeightList: GameSaveState['inventory'] = [];

  private npcsState: Record<NpcId, NpcRuntimeState> | null = null;
  private remotePlayers: RemotePlayerState[] = [];

  private raycaster = new THREE.Raycaster();
  private wallRayTargets: THREE.Object3D[] = [];
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private lastHudSync = 0;
  private tourAngle = 0;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    customization: CharacterCustomization,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.settings = initialSettings;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.applyQuality(initialSettings.graphicsQuality);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0e0d);
    this.scene.fog = new THREE.FogExp2(0x0b0e0d, 0.032);

    // Studio reflection environment so mirrors, brass & glass never render black
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    pmrem.dispose();

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(68, aspect, 0.1, 140);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Warm/cool contrast lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x88a8a3, 0x1a1410, 0.65);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xf6dec0, 1.05);
    this.keyLight.position.set(12, 22, 10);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.keyLight.shadow.camera.left = -28;
    this.keyLight.shadow.camera.right = 28;
    this.keyLight.shadow.camera.top = 28;
    this.keyLight.shadow.camera.bottom = -28;
    this.scene.add(this.keyLight);

    // Handheld torch spotlight
    const torchHex = parseInt(customization.lanternTint.replace('#', ''), 16) || 0xf5d08a;
    this.torchLight = new THREE.SpotLight(torchHex, 32, 34, Math.PI / 4.2, 0.55, 1.4);
    this.scene.add(this.torchLight);
    this.scene.add(this.torchTarget);
    this.torchLight.target = this.torchTarget;

    // Player 3D body (visible in Omniscient POV & mirror rooms)
    const coatHex = parseInt(customization.coatColor.replace('#', ''), 16) || 0x2c302e;
    this.playerMesh = createHumanoidFigure(coatHex, 0x8c1d1d, this.textures, {
      lanternColor: torchHex,
    });
    this.scene.add(this.playerMesh);
    this.scene.add(this.mapGroup);

    this.bindEvents();
    this.buildMapGeometry('mansion');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  private applyQuality(q: GraphicsQuality) {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    if (q === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
    }
  }

  private snapCameraToMode() {
    this.playerMesh.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    this.playerMesh.rotation.y = this.playerYaw;
    if (this.settings.cameraMode === 'omniscient') {
      this.playerMesh.visible = true;
      this.camera.position.set(
        this.playerPos.x + Math.sin(this.playerYaw) * 5.8,
        this.playerPos.y + 6.4,
        this.playerPos.z + Math.cos(this.playerYaw) * 5.8
      );
      this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.1, this.playerPos.z);
    } else {
      this.playerMesh.visible = false;
      this.camera.position.set(this.playerPos.x, this.playerPos.y + 1.62, this.playerPos.z);
      this.camera.lookAt(
        this.playerPos.x - Math.sin(this.playerYaw) * 8,
        this.playerPos.y + 1.62 + Math.sin(this.playerPitch) * 8,
        this.playerPos.z - Math.cos(this.playerYaw) * 8
      );
    }
  }

  public updateSettings(s: GameSettings, customization: CharacterCustomization) {
    const prevCam = this.settings.cameraMode;
    this.settings = s;
    this.applyQuality(s.graphicsQuality);
    const torchHex = parseInt(customization.lanternTint.replace('#', ''), 16) || 0xf5d08a;
    this.torchLight.color.setHex(torchHex);
    if (prevCam !== s.cameraMode && this.mode === 'playing') {
      this.snapCameraToMode();
    }
  }

  public setMode(mode: 'title' | 'playing' | 'paused') {
    const prev = this.mode;
    this.mode = mode;
    if (mode !== 'playing') {
      this.keys.clear();
      this.isDraggingLook = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else if (prev !== 'playing') {
      this.snapCameraToMode();
    }
  }

  public syncState(params: {
    mapId: MapId;
    pos: Vec3;
    yaw: number;
    torchOn: boolean;
    blackout: boolean;
    flashbackTone: 'none' | 'sepia' | 'crimson' | 'cold';
    disorientation: number;
    changerDestination: number;
    hiddenRooms: string[];
    collectedIds: string[];
    inventory: GameSaveState['inventory'];
    npcs: Record<NpcId, NpcRuntimeState>;
    remotePlayers: RemotePlayerState[];
    reflectionSeed?: number;
  }) {
    const mapChanged = params.mapId !== this.currentMapId;
    if (mapChanged) {
      this.buildMapGeometry(params.mapId);
    }
    this.playerPos = { ...params.pos };
    this.playerYaw = params.yaw;
    if (mapChanged && this.mode === 'playing') {
      this.snapCameraToMode();
    }
    this.torchOn = params.torchOn;
    this.blackoutActive = params.blackout;
    this.flashbackTone = params.flashbackTone;
    this.disorientationTimer = Math.max(this.disorientationTimer, params.disorientation);
    this.changerDestination = params.changerDestination;
    this.hiddenRooms = params.hiddenRooms;
    this.collectedIds = params.collectedIds;
    this.inventoryWeightList = params.inventory;
    this.npcsState = params.npcs;
    this.remotePlayers = params.remotePlayers;
    if (params.reflectionSeed !== undefined) {
      this.reflectionSeed = params.reflectionSeed;
    }
    this.syncPropVisibility();
    this.syncNpcsAndRemotes();
  }

  public setVirtualJoystick(x: number, y: number) {
    this.joyVec.x = x;
    this.joyVec.y = y;
  }

  public addLookDelta(dx: number, dy: number) {
    const sens = 0.0028 * this.settings.cameraSensitivity;
    this.playerYaw -= dx * sens;
    this.playerPitch = Math.max(-1.05, Math.min(1.05, this.playerPitch - dy * sens));
  }

  public toggleSit() {
    this.isSitting = !this.isSitting;
  }

  public triggerDisorientation(seconds = 3.5) {
    this.disorientationTimer = seconds;
  }

  private buildMapGeometry(mapId: MapId) {
    this.currentMapId = mapId;
    // Clear previous map group cleanly
    while (this.mapGroup.children.length > 0) {
      const child = this.mapGroup.children[0];
      this.mapGroup.remove(child);
    }
    this.doorMeshes.clear();
    this.propMeshes.clear();
    this.wallRayTargets = [];
    this.mirrorDoppelganger = null;
    this.clockHandsGroup = null;
    this.curtainMeshes = [];
    this.rainPoints = null;

    const mapDef = MAPS_DATA[mapId];
    this.scene.background = new THREE.Color(mapDef.fogColor);
    this.scene.fog = new THREE.FogExp2(mapDef.fogColor, mapDef.fogDensity);

    // Choose floor & wall textures per map identity
    const floorTex =
      mapId === 'maze'
        ? this.textures.mirrorSteel
        : mapId === 'room316' || mapId === 'underground'
          ? this.textures.cellarStone
          : this.textures.oakPlanks;

    const wallTex =
      mapId === 'maze'
        ? this.textures.mirrorSteel
        : mapId === 'room316' || mapId === 'underground'
          ? this.textures.cellarStone
          : this.textures.victorianWall;

    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: floorTex,
      bumpMap: this.textures.bumpGrain,
      bumpScale: 0.025,
      roughness: mapId === 'maze' ? 0.14 : 0.72,
      metalness: mapId === 'maze' ? 0.85 : 0.08,
    });

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wallTex,
      bumpMap: this.textures.bumpGrain,
      bumpScale: 0.03,
      roughness: mapId === 'maze' ? 0.12 : 0.8,
      metalness: mapId === 'maze' ? 0.88 : 0.05,
    });

    // Build ground floor plane
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    this.mapGroup.add(floorMesh);

    // Build walls from collider definitions so visuals & physics match 1:1
    for (const c of mapDef.colliders) {
      if (c.id.startsWith('col_')) continue; // furniture colliders have dedicated 3D models
      const w = c.maxX - c.minX;
      const d = c.maxZ - c.minZ;
      const h = c.maxY ?? 5;
      const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      wallMesh.position.set((c.minX + c.maxX) / 2, h / 2, (c.minZ + c.maxZ) / 2);
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      this.mapGroup.add(wallMesh);
      this.wallRayTargets.push(wallMesh);
    }

    // Ceiling (indoor maps only)
    if (!mapDef.isOutdoorWeather) {
      const ceil = new THREE.Mesh(
        new THREE.PlaneGeometry(66, 66),
        new THREE.MeshStandardMaterial({ color: 0x0e1211, roughness: 0.9 })
      );
      ceil.rotation.x = Math.PI / 2;
      ceil.position.y = mapId === 'mansion' ? 14 : 5.4;
      this.mapGroup.add(ceil);
    }

    // Map-Specific Architectural Signatures!
    if (mapId === 'mansion') {
      // Crimson carpet runner down foyer
      const runner = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.textures.crimsonCarpet, roughness: 0.85 })
      );
      runner.rotation.x = -Math.PI / 2;
      runner.position.set(0, 0.025, 3);
      this.mapGroup.add(runner);

      // Impossible Escher-like Atrium Staircase Rig
      const stairRig = createImpossibleStaircaseRig(this.textures);
      this.mapGroup.add(stairRig);

      // Warm candelabra lights (capped at 4 unshadowed point lights per skill budget)
      const candleSpots: [number, number, number][] = [
        [0, 3.8, 4],
        [-19, 3.2, 0],
        [20, 3.2, 0],
        [0, 5.5, -14],
      ];
      for (const [cx, cy, cz] of candleSpots) {
        const pl = new THREE.PointLight(0xffb86b, 9, 22, 1.6);
        pl.position.set(cx, cy, cz);
        this.mapGroup.add(pl);
      }

      // Rain particles over garden & atrium skylight
      this.buildRainParticles();
    } else if (mapId === 'maze') {
      // Mirror Maze: reflective pedestals & divergent mirror doppelgänger!
      const pedMat = new THREE.MeshStandardMaterial({
        color: 0xbcd3dc,
        roughness: 0.08,
        metalness: 0.94,
      });
      for (const [px, pz] of [[-7, 4], [7, 4], [-7, -6], [7, -6]]) {
        const cube = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), pedMat);
        cube.position.set(px, 0.7, pz);
        this.mapGroup.add(cube);
      }
      this.mirrorDoppelganger = createHumanoidFigure(0x1f2b30, 0x99d9d4, this.textures);
      this.mirrorDoppelganger.position.set(0, 0, -14);
      this.mapGroup.add(this.mirrorDoppelganger);
      const mazeGlow = new THREE.PointLight(0x88d4e8, 12, 30, 1.4);
      mazeGlow.position.set(0, 3.6, 0);
      this.mapGroup.add(mazeGlow);
    } else if (mapId === 'underground') {
      const labLight = new THREE.PointLight(0x69b8a8, 11, 28, 1.4);
      labLight.position.set(0, 3.8, -6);
      this.mapGroup.add(labLight);
      const alertLight = new THREE.PointLight(0xb8372e, 7, 20, 1.5);
      alertLight.position.set(0, 3.2, 6);
      this.mapGroup.add(alertLight);
    } else if (mapId === 'room316') {
      // Crimson/amber floor runner in 316 corridor
      const runner = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 40),
        new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.textures.crimsonCarpet, roughness: 0.85 })
      );
      runner.rotation.x = -Math.PI / 2;
      runner.position.set(0, 0.025, 0);
      this.mapGroup.add(runner);
      const glow = new THREE.PointLight(0xe5963e, 10, 26, 1.4);
      glow.position.set(0, 3.6, -4);
      this.mapGroup.add(glow);
    } else if (mapId === 'changer') {
      // Rooftop Clocktower monolith + rotating clock hands (forward ONLY on Universe 00!)
      const towerMat = new THREE.MeshStandardMaterial({
        color: 0x18191c,
        roughness: 0.6,
        metalness: 0.45,
      });
      const tower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 14, 4.4), towerMat);
      tower.position.set(0, 7, -6);
      this.mapGroup.add(tower);

      const clockFace = new THREE.Mesh(
        new THREE.CircleGeometry(1.3, 24),
        new THREE.MeshBasicMaterial({ color: 0xf4c06d })
      );
      clockFace.position.set(0, 9.8, -3.76);
      this.mapGroup.add(clockFace);

      this.clockHandsGroup = new THREE.Group();
      this.clockHandsGroup.position.set(0, 9.8, -3.72);
      const hand = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.95, 0.05),
        new THREE.MeshBasicMaterial({ color: 0x160909 })
      );
      hand.position.y = 0.38;
      this.clockHandsGroup.add(hand);
      this.mapGroup.add(this.clockHandsGroup);

      const crimsonGlow = new THREE.PointLight(0xd62828, 18, 28, 1.3);
      crimsonGlow.position.set(0, 2.8, -2.5);
      this.mapGroup.add(crimsonGlow);
      this.buildRainParticles();
    } else if (mapId === 'unknown') {
      // Crimson threshold & tattered swaying curtains + floating shadow entity
      const runner = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 36),
        new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.textures.crimsonCarpet, roughness: 0.85 })
      );
      runner.rotation.x = -Math.PI / 2;
      runner.position.set(0, 0.025, 0);
      this.mapGroup.add(runner);

      const curtainMat = new THREE.MeshStandardMaterial({
        color: 0xd6d2c9,
        roughness: 0.9,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      for (const cz of [8, 0, -8]) {
        const curt = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.6, 4, 4), curtainMat);
        curt.position.set(-5.1, 2.4, cz);
        curt.rotation.y = Math.PI / 2;
        this.curtainMeshes.push(curt);
        this.mapGroup.add(curt);
      }

      const redBack = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 4.4),
        new THREE.MeshBasicMaterial({ color: 0x8c1616 })
      );
      redBack.position.set(0, 2.2, -19.2);
      this.mapGroup.add(redBack);

      const shadowEntity = createHumanoidFigure(0x050505, 0x050505, this.textures, {
        isFloatingEntity: true,
      });
      shadowEntity.position.set(0, 0, -17.5);
      this.mapGroup.add(shadowEntity);

      const redGlow = new THREE.PointLight(0xb91c1c, 16, 28, 1.4);
      redGlow.position.set(0, 2.6, -15);
      this.mapGroup.add(redGlow);
    }

    // Build Doors
    for (const d of mapDef.doors) {
      const slitColor = d.isFakeMirrorExit
        ? 0x7dd3fc
        : d.targetMap === 'unknown' || d.targetMap === 'changer'
          ? 0xc82323
          : 0xf5b963;
      const doorGroup = createDoorPortal(d.label, slitColor, this.textures);
      doorGroup.position.set(d.pos.x, d.pos.y, d.pos.z);
      doorGroup.rotation.y = d.yaw;
      this.mapGroup.add(doorGroup);
      this.doorMeshes.set(d.id, doorGroup);
    }

    // Build Interactable 1945 Props
    for (const p of mapDef.interactables) {
      const propGroup = createMansionProp(p.modelType, this.textures);
      propGroup.position.set(p.pos.x, p.pos.y, p.pos.z);
      this.mapGroup.add(propGroup);
      this.propMeshes.set(p.id, propGroup);
    }

    this.syncPropVisibility();
  }

  private buildRainParticles() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x8ea6ad,
      size: 0.08,
      transparent: true,
      opacity: 0.45,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.mapGroup.add(this.rainPoints);
  }

  private syncPropVisibility() {
    const mapDef = MAPS_DATA[this.currentMapId];
    for (const p of mapDef.interactables) {
      const mesh = this.propMeshes.get(p.id);
      if (!mesh) continue;
      if (p.kind === 'pickup' && p.itemId && this.collectedIds.includes(p.itemId)) {
        mesh.visible = false;
      } else {
        mesh.visible = !this.hiddenRooms.includes(p.roomId);
      }
    }
  }

  private syncNpcsAndRemotes() {
    if (this.npcsState) {
      for (const npcId of Object.keys(this.npcsState) as NpcId[]) {
        const npc = this.npcsState[npcId];
        let mesh = this.npcMeshes.get(npcId);
        if (!mesh) {
          mesh = createHumanoidFigure(npc.coatColor, npc.accentColor, this.textures);
          this.scene.add(mesh);
          this.npcMeshes.set(npcId, mesh);
        }
        mesh.visible = npc.currentMap === this.currentMapId && !this.hiddenRooms.includes(npc.currentRoomId);
        mesh.position.set(npc.pos.x, npc.pos.y, npc.pos.z);
        mesh.rotation.y = npc.yaw;
      }
    }

    // Remote Multiplayer Avatars
    const activeIds = new Set<string>();
    for (const rp of this.remotePlayers) {
      activeIds.add(rp.userId);
      let mesh = this.remoteMeshes.get(rp.userId);
      if (!mesh) {
        const coat = parseInt(rp.customization.coatColor.replace('#', ''), 16) || 0x2c302e;
        const lant = parseInt(rp.customization.lanternTint.replace('#', ''), 16) || 0xf5d08a;
        mesh = createHumanoidFigure(coat, 0x9ca3af, this.textures, { lanternColor: lant });
        this.scene.add(mesh);
        this.remoteMeshes.set(rp.userId, mesh);
      }
      mesh.visible = rp.mapId === this.currentMapId;
      mesh.position.lerp(_v1.set(rp.pos.x, rp.pos.y, rp.pos.z), 0.35);
      mesh.rotation.y = rp.yaw;
    }

    for (const [uid, mesh] of this.remoteMeshes.entries()) {
      if (!activeIds.has(uid)) {
        this.scene.remove(mesh);
        this.remoteMeshes.delete(uid);
      }
    }
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.mode !== 'playing') return;
      this.keys.add(e.code);
      if (e.code === 'KeyE') {
        const target = this.findNearestTarget();
        if (target) this.callbacks.onInteract(target);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    const onBlur = () => {
      this.keys.clear();
      this.isDraggingLook = false;
    };
    const onMouseDown = (e: MouseEvent) => {
      if (this.mode !== 'playing') return;
      this.isDraggingLook = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    };
    const onMouseMove = (e: MouseEvent) => {
      if (this.mode !== 'playing') return;
      if (document.pointerLockElement === dom) {
        this.addLookDelta(e.movementX, e.movementY);
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.addLookDelta(dx, dy);
      }
    };
    const onMouseUp = () => {
      this.isDraggingLook = false;
    };
    const onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('resize', onResize);

    // Cleanup hook stored on instance
    this.unbindEvents = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('resize', onResize);
    };
  }
  private unbindEvents: () => void = () => {};

  private findNearestTarget(): NearestTarget | null {
    const mapDef = MAPS_DATA[this.currentMapId];
    let bestDist = 3.1;
    let best: NearestTarget | null = null;

    for (const d of mapDef.doors) {
      if (this.hiddenRooms.includes(d.roomId)) continue;
      const dist = Math.hypot(d.pos.x - this.playerPos.x, d.pos.z - this.playerPos.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = { kind: 'door', id: d.id, label: d.label, door: d };
      }
    }

    for (const p of mapDef.interactables) {
      if (this.hiddenRooms.includes(p.roomId)) continue;
      if (p.kind === 'pickup' && p.itemId && this.collectedIds.includes(p.itemId)) continue;
      const dist = Math.hypot(p.pos.x - this.playerPos.x, p.pos.z - this.playerPos.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = { kind: 'prop', id: p.id, label: p.label, prop: p };
      }
    }

    if (this.npcsState) {
      for (const npcId of Object.keys(this.npcsState) as NpcId[]) {
        const npc = this.npcsState[npcId];
        if (npc.currentMap !== this.currentMapId) continue;
        const dist = Math.hypot(npc.pos.x - this.playerPos.x, npc.pos.z - this.playerPos.z);
        if (dist < 3.3 && dist < bestDist) {
          bestDist = dist;
          best = { kind: 'npc', id: npcId, label: `Speak to ${npc.name}`, npcId };
        }
      }
    }

    return best;
  }

  private startLoop() {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      this.stepSimulation(dt, now);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private stepSimulation(dt: number, nowMs: number) {
    // Animate environment details (curtains, rain, clock hands, mirror doppelganger)
    if (this.rainPoints) {
      const posAttr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - dt * 11;
        if (y < 0) y = 14;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    if (this.clockHandsGroup) {
      const dir = this.changerDestination === 0 ? -1 : 1; // ticks forward ONLY in Original Universe 00!
      this.clockHandsGroup.rotation.z += dir * dt * 0.9;
    }

    for (let i = 0; i < this.curtainMeshes.length; i++) {
      this.curtainMeshes[i].rotation.z = Math.sin(nowMs * 0.0014 + i) * 0.08;
    }

    // Atmospheric theme & blackout lighting
    const theme: ThemeMode = this.settings.theme;
    if (this.flashbackTone === 'sepia') {
      this.hemiLight.color.setHex(0xe8c78e);
      this.hemiLight.intensity = 1.1;
    } else if (this.blackoutActive) {
      this.hemiLight.intensity = 0.04;
      this.keyLight.intensity = 0.05;
    } else if (theme === 'complete-darkness') {
      this.hemiLight.intensity = 0.08;
      this.keyLight.intensity = 0.14;
    } else if (theme === 'red-light') {
      this.hemiLight.color.setHex(0x8c1d1d);
      this.hemiLight.intensity = 0.55;
      this.keyLight.color.setHex(0xb91c1c);
      this.keyLight.intensity = 0.7;
    } else {
      this.hemiLight.color.setHex(0x88a8a3);
      this.hemiLight.intensity = 0.65;
      this.keyLight.color.setHex(0xf6dec0);
      this.keyLight.intensity = 1.05;
    }

    // Title Screen: Smooth Camera Tour around the Impossible Staircase Atrium!
    if (this.mode === 'title') {
      this.tourAngle += dt * 0.12;
      this.playerMesh.visible = false;
      this.camera.position.set(
        Math.sin(this.tourAngle) * 8.5,
        4.2 + Math.sin(this.tourAngle * 0.7) * 1.1,
        Math.cos(this.tourAngle) * 6.5 - 5.5
      );
      this.camera.lookAt(0, 3.6, -13.5);
      this.torchLight.intensity = 0;
      return;
    }

    if (this.mode === 'paused') {
      return;
    }

    // Active Gameplay Movement & Collision
    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;

    // Combine with mobile virtual joystick
    moveF -= this.joyVec.y;
    moveR += this.joyVec.x;

    // Arrow/Q/E keyboard look fallback when mouse not dragged
    if (this.keys.has('KeyQ')) this.playerYaw += dt * 1.8;

    const moving = Math.abs(moveF) > 0.05 || Math.abs(moveR) > 0.05;
    if (moving && this.isSitting) {
      this.isSitting = false;
    }

    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && moving;
    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - dt * 22);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * 15);
    }

    const speed = computeCarrySpeed(4.4, sprinting, this.stamina, this.inventoryWeightList);
    if (moving) {
      const mag = Math.hypot(moveF, moveR);
      const nf = moveF / Math.max(1, mag);
      const nr = moveR / Math.max(1, mag);

      const sinY = Math.sin(this.playerYaw);
      const cosY = Math.cos(this.playerYaw);
      // Forward vector in Three.js is (-sin(yaw), -cos(yaw))
      const dx = (-sinY * nf + cosY * nr) * speed * dt;
      const dz = (-cosY * nf - sinY * nr) * speed * dt;

      const mapDef = MAPS_DATA[this.currentMapId];
      const nextPos = resolvePlayerMovement(
        this.playerPos,
        dx,
        dz,
        0.42,
        mapDef.colliders,
        mapDef.stairs
      );

      const distMoved = Math.hypot(nextPos.x - this.playerPos.x, nextPos.z - this.playerPos.z);
      this.playerPos = nextPos;
      this.strideAccum += distMoved;
      if (this.strideAccum >= 1.65) {
        this.strideAccum = 0;
        this.callbacks.onFootstep(this.inventoryWeightList.length >= 4);
      }
    }

    // Update Player Avatar Mesh
    this.playerMesh.visible = this.settings.cameraMode === 'omniscient';
    this.playerMesh.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    this.playerMesh.rotation.y = this.playerYaw;

    // Divergent Mirror Reflection in THE MAZE
    if (this.mirrorDoppelganger) {
      const lag = Math.sin(nowMs * 0.001 + this.reflectionSeed) * 0.85;
      this.mirrorDoppelganger.position.set(
        -this.playerPos.x * 0.8 + lag,
        0,
        -this.playerPos.z
      );
      this.mirrorDoppelganger.rotation.y = Math.PI - this.playerYaw + 0.35;
    }

    // Camera Rig: First-Person vs Omniscient POV with exponential damping
    const camMode: CameraMode = this.settings.cameraMode;
    const eyeY = this.isSitting ? 1.05 : 1.62;
    const walkBob = moving ? Math.sin(this.strideAccum * 3.8) * 0.038 : 0;

    if (this.disorientationTimer > 0) {
      this.disorientationTimer = Math.max(0, this.disorientationTimer - dt);
    }
    const sway = this.disorientationTimer > 0 ? Math.sin(nowMs * 0.008) * 0.09 : 0;

    if (camMode === 'first-person') {
      _v1.set(this.playerPos.x, this.playerPos.y + eyeY + walkBob, this.playerPos.z);
      this.camera.position.lerp(_v1, 1 - Math.exp(-18 * dt));
      const lookDist = 8;
      _v2.set(
        this.camera.position.x - Math.sin(this.playerYaw) * lookDist,
        this.camera.position.y + Math.sin(this.playerPitch) * lookDist + sway,
        this.camera.position.z - Math.cos(this.playerYaw) * lookDist
      );
      this.camera.lookAt(_v2);
    } else {
      // Omniscient elevated perspective with wall pull-in raycast
      const desiredX = this.playerPos.x + Math.sin(this.playerYaw) * 5.8;
      const desiredY = this.playerPos.y + 6.4;
      const desiredZ = this.playerPos.z + Math.cos(this.playerYaw) * 5.8;
      _v1.set(this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z);
      _v2.set(desiredX, desiredY, desiredZ);
      _rayDir.copy(_v2).sub(_v1);
      const fullDist = _rayDir.length();
      _rayDir.normalize();
      this.raycaster.set(_v1, _rayDir);
      this.raycaster.far = fullDist;
      const hits = this.raycaster.intersectObjects(this.wallRayTargets, false);
      if (hits.length > 0 && hits[0].distance < fullDist) {
        _v2.copy(_v1).addScaledVector(_rayDir, Math.max(1.5, hits[0].distance - 0.5));
      }
      this.camera.position.lerp(_v2, 1 - Math.exp(-10 * dt));
      this.camera.lookAt(this.playerPos.x, this.playerPos.y + 1.1, this.playerPos.z);
    }

    // Torch positioning
    this.torchLight.intensity = this.torchOn ? (this.blackoutActive ? 42 : 30) : 0;
    this.torchLight.position.set(this.playerPos.x, this.playerPos.y + 1.48, this.playerPos.z);
    this.torchTarget.position.set(
      this.playerPos.x - Math.sin(this.playerYaw) * 10,
      this.playerPos.y + 1.35 + Math.sin(this.playerPitch) * 6,
      this.playerPos.z - Math.cos(this.playerYaw) * 10
    );

    // Throttled HUD sync (<= 10 Hz)
    if (nowMs - this.lastHudSync > 120) {
      this.lastHudSync = nowMs;
      this.callbacks.onPlayerMove(this.playerPos, this.playerYaw, this.stamina);
      this.callbacks.onNearestTarget(this.findNearestTarget());
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.textures.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
