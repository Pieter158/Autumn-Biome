import { BlockBehavior } from "../../modules/blockModule";

export function registerSaplingBlocks() {
  // Pine Sapling
  BlockBehavior.register({
    id: "sb_ab:pine_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/pine_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/pine_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/pine_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/pine_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/pine_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/pine_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Frozen Pine Sapling
  BlockBehavior.register({
    id: "sb_ab:frozen_pine_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/frozen_pine_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/frozen_pine_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/frozen_pine_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/frozen_pine_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/frozen_pine_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/frozen_pine_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Yellow Birch Sapling
  BlockBehavior.register({
    id: "sb_ab:yellow_birch_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/yellow_birch_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/yellow_birch_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/yellow_birch_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/yellow_birch_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/yellow_birch_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/yellow_birch_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Autumn Oak Sapling
  BlockBehavior.register({
    id: "sb_ab:autumn_oak_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/autumn_oak_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/autumn_oak_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/autumn_oak_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/autumn_oak_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/autumn_oak_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/autumn_oak_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Maple Sapling
  BlockBehavior.register({
    id: "sb_ab:maple_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/maple_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/maple_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/maple_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/maple_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/maple_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/maple_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Willow Sapling (larger tree)
  BlockBehavior.register({
    id: "sb_ab:willow_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.03,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/willow_tree.1",
          centerOffset: { x: 3, y: 0, z: 4 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/willow_tree.2",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/willow_tree.3",
          centerOffset: { x: 4, y: 0, z: 4 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/willow_tree.4",
          centerOffset: { x: 4, y: 0, z: 4 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/willow_tree.5",
          centerOffset: { x: 3, y: 0, z: 4 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/willow_tree.6",
          centerOffset: { x: 4, y: 0, z: 5 },
          size: "2x2",
        },
      ],
    },
  });

  // Baobab Sapling (very large tree)
  BlockBehavior.register({
    id: "sb_ab:baobab_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.02,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/baobab_tree.1",
          centerOffset: { x: 5, y: 0, z: 5 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/baobab_tree.2",
          centerOffset: { x: 4, y: 0, z: 5 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/baobab_tree.3",
          centerOffset: { x: 4, y: 0, z: 6 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/baobab_tree.4",
          centerOffset: { x: 5, y: 0, z: 6 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/baobab_tree.5",
          centerOffset: { x: 4, y: 0, z: 6 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/baobab_tree.6",
          centerOffset: { x: 5, y: 0, z: 5 },
          size: "2x2",
        },
      ],
    },
  });

  // Redwood Sapling
  BlockBehavior.register({
    id: "sb_ab:redwood_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.015,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/redwood_tree.1",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/redwood_tree.2",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/redwood_tree.3",
          centerOffset: { x: 4, y: 0, z: 4 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/redwood_tree.4",
          centerOffset: { x: 4, y: 0, z: 4 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/redwood_tree.5",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/redwood_tree.6",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "sb_ab:tree/redwood_pine_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/redwood_pine_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/redwood_pine_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/redwood_pine_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/redwood_pine_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/redwood_pine_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Palm Sapling
  BlockBehavior.register({
    id: "sb_ab:palm_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/palm_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/palm_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/palm_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/palm_tree.4",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/palm_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/palm_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Rain Forest Sapling
  BlockBehavior.register({
    id: "sb_ab:rain_forest_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.035,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "sb_ab:tree/rain_forest_tree.1",
          centerOffset: { x: 3, y: 0, z: 6 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/rain_forest_tree.2",
          centerOffset: { x: 3, y: 0, z: 5 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/rain_forest_tree.3",
          centerOffset: { x: 4, y: 0, z: 3 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/rain_forest_tree.4",
          centerOffset: { x: 5, y: 0, z: 3 },
          size: "1x1",
        },
        {
          name: "sb_ab:tree/rain_forest_tree.5",
          centerOffset: { x: 3, y: 0, z: 6 },
          size: "1x1",
        },
      ],
    },
  });
}
