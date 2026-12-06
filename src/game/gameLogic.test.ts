import test from 'node:test';
import assert from 'node:assert/strict';
import { isPositionWalkable, resolvePlayerMovement, groundHeightAt } from './collision';
import { MAPS_DATA } from './mapsData';
import { createInitialSaveState, ITEMS_CATALOG } from './itemsAndLore';
import { advanceLivingMansion, ensureProgressionReachable, resolveDoorDestination } from './mansionEngine';
import { buildNpcDialogue, createInitialNpcs, tickNpcs } from './npcSystem';
import { computeCarrySpeed, evaluateChemicalMix, grantAchievements, resolveEnding } from './puzzlesAndEndings';

test('all map spawn points sit on clear walkable paths without wall collisions', () => {
  for (const [mapId, mapDef] of Object.entries(MAPS_DATA)) {
    const ok = isPositionWalkable(mapDef.spawn.x, mapDef.spawn.z, 0.42, mapDef.colliders);
    assert.equal(ok, true, `Spawn on map ${mapId} must be unobstructed`);
  }
});

test('collision prevents player from walking through solid walls or furniture', () => {
  const mansion = MAPS_DATA.mansion;
  // Dining table collider sits at (20, 0) with half-width 2.0, half-depth 4.0
  const start = { x: 16.5, y: 0, z: 0 };
  const moved = resolvePlayerMovement(start, 4.0, 0, 0.42, mansion.colliders, mansion.stairs);
  assert.ok(moved.x < 18.0, `Expected player X (${moved.x}) to stop before dining table at X=18`);
});

test('grand staircase smoothly interpolates vertical elevation', () => {
  const stairs = MAPS_DATA.mansion.stairs;
  const bottomY = groundHeightAt(0, -4, stairs);
  const midY = groundHeightAt(0, -9, stairs);
  const topY = groundHeightAt(0, -14, stairs);
  assert.equal(bottomY, 0);
  assert.ok(midY > 1.5 && midY < 2.1, `Mid-stair elevation should be ~1.8, got ${midY}`);
  assert.equal(topY, 3.6);
});

test('Living Mansion shifts doors dynamically without breaking essential progression', () => {
  let state = createInitialSaveState();
  state.moodIntensity = 55;
  const result = advanceLivingMansion(state, 'dining', 35); // divisible by 5 and 7
  assert.equal(result.doorShifted, true);
  assert.equal(resolveDoorDestination(result.nextState, 'door_to_maze', 'maze'), 'room316');
  assert.equal(ensureProgressionReachable(result.nextState), true);
});

test('NPC schedules run independently and Emily remembers stolen vs helpful actions', () => {
  const npcs = createInitialNpcs();
  const updated = tickNpcs(npcs, 30, 1.0, 'dormant', 'mansion');
  assert.equal(updated.emily.currentRoomId, 'dining');

  const save = createInitialSaveState();
  save.consequenceFlags.helpedEmilyCook = true;
  save.consequenceFlags.helpedEmilyClean = true;
  const dialogue = buildNpcDialogue('emily', save, 'Michelle');
  assert.ok(dialogue.greeting.includes('Michelle'));
  assert.ok(dialogue.greeting.includes('locket'));
});

test('chemical puzzle rejects Phosphor Ash and grants Token 316 on correct 1945 formula', () => {
  const bad = evaluateChemicalMix(['reagent_aether', 'reagent_cinnabar', 'reagent_phosphor']);
  assert.equal(bad.success, false);
  assert.equal(bad.effect, 'containment_blast');

  const good = evaluateChemicalMix(['reagent_aether', 'reagent_rain', 'reagent_cinnabar']);
  assert.equal(good.success, true);
  assert.equal(good.grantedItem?.id, 'elevator_token_316');
});

test('inventory weight penalizes carry speed and endings resolve from consequences', () => {
  const lightSpeed = computeCarrySpeed(4.5, false, 100, [ITEMS_CATALOG.brass_foyer_key]);
  const heavySpeed = computeCarrySpeed(4.5, false, 100, [
    ITEMS_CATALOG.heavy_iron_candelabra,
    ITEMS_CATALOG.reagent_rain,
    ITEMS_CATALOG.reagent_cinnabar,
    ITEMS_CATALOG.reagent_aether,
  ]);
  assert.ok(heavySpeed < lightSpeed);

  const save = createInitialSaveState();
  save.consequenceFlags.promisedMaryReturn = true;
  save.consequenceFlags.changerOriginalFound = true;
  save.inventory.push(ITEMS_CATALOG.mary_silver_locket);
  save.npcMemories.emily.trust = 3;
  const ending = resolveEnding(save.consequenceFlags, save.inventory, save.npcMemories);
  assert.equal(ending.id, 'true_awakening');

  save.consequenceFlags.mazeEscaped = true;
  const ach = grantAchievements(save);
  assert.ok(ach.includes('mirror_breaker'));
  assert.ok(ach.includes('reunited_mary'));
});
