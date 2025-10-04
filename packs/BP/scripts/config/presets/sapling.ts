import { BlockBehavior } from "../../modules/blockModule";

export function registerSaplingBlocks() {
  // Pine Sapling
  BlockBehavior.register({
    id: "[NAMESPACE]:pine_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/pine_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/pine_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/pine_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/pine_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/pine_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/pine_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Frozen Pine Sapling
  BlockBehavior.register({
    id: "[NAMESPACE]:frozen_pine_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/frozen_pine_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/frozen_pine_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/frozen_pine_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/frozen_pine_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/frozen_pine_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/frozen_pine_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Yellow Birch Sapling
  BlockBehavior.register({
    id: "[NAMESPACE]:yellow_birch_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/yellow_birch_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/yellow_birch_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/yellow_birch_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/yellow_birch_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/yellow_birch_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/yellow_birch_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Autumn Oak Sapling
  BlockBehavior.register({
    id: "[NAMESPACE]:autumn_oak_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/autumn_oak_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/autumn_oak_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/autumn_oak_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/autumn_oak_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/autumn_oak_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/autumn_oak_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Maple Sapling
  BlockBehavior.register({
    id: "[NAMESPACE]:maple_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/maple_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/maple_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/maple_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/maple_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/maple_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/maple_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Willow Sapling (larger tree)
  BlockBehavior.register({
    id: "[NAMESPACE]:willow_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.03,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/willow_tree.1",
          centerOffset: { x: 3, y: 0, z: 4 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/willow_tree.2",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/willow_tree.3",
          centerOffset: { x: 4, y: 0, z: 4 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/willow_tree.4",
          centerOffset: { x: 4, y: 0, z: 4 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/willow_tree.5",
          centerOffset: { x: 3, y: 0, z: 4 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/willow_tree.6",
          centerOffset: { x: 4, y: 0, z: 5 },
          size: "2x2",
        },
      ],
    },
  });

  // Baobab Sapling (very large tree)
  BlockBehavior.register({
    id: "[NAMESPACE]:baobab_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.02,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/baobab_tree.1",
          centerOffset: { x: 5, y: 0, z: 5 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/baobab_tree.2",
          centerOffset: { x: 4, y: 0, z: 5 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/baobab_tree.3",
          centerOffset: { x: 4, y: 0, z: 6 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/baobab_tree.4",
          centerOffset: { x: 5, y: 0, z: 6 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/baobab_tree.5",
          centerOffset: { x: 4, y: 0, z: 6 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/baobab_tree.6",
          centerOffset: { x: 5, y: 0, z: 5 },
          size: "2x2",
        },
      ],
    },
  });

  // Redwood Sapling
  BlockBehavior.register({
    id: "[NAMESPACE]:redwood_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.015,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/redwood_tree.1",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/redwood_tree.2",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/redwood_tree.3",
          centerOffset: { x: 4, y: 0, z: 4 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/redwood_tree.4",
          centerOffset: { x: 4, y: 0, z: 4 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/redwood_tree.5",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/redwood_tree.6",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "2x2",
        },
        {
          name: "[NAMESPACE]:tree/redwood_pine_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/redwood_pine_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/redwood_pine_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/redwood_pine_tree.4",
          centerOffset: { x: 3, y: 0, z: 3 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/redwood_pine_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/redwood_pine_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Palm Sapling
  BlockBehavior.register({
    id: "[NAMESPACE]:palm_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/palm_tree.1",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/palm_tree.2",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/palm_tree.3",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/palm_tree.4",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/palm_tree.5",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/palm_tree.6",
          centerOffset: { x: 2, y: 0, z: 2 },
          size: "1x1",
        },
      ],
    },
  });

  // Rain Forest Sapling
  BlockBehavior.register({
    id: "[NAMESPACE]:rain_forest_sapling",
    crop: {
      states: 4,
      growthRateMultiplier: 0.035,
      fertilizer: "minecraft:bone_meal",
    },
    sapling: {
      structures: [
        {
          name: "[NAMESPACE]:tree/rain_forest_tree.1",
          centerOffset: { x: 3, y: 0, z: 6 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/rain_forest_tree.2",
          centerOffset: { x: 3, y: 0, z: 5 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/rain_forest_tree.3",
          centerOffset: { x: 4, y: 0, z: 3 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/rain_forest_tree.4",
          centerOffset: { x: 5, y: 0, z: 3 },
          size: "1x1",
        },
        {
          name: "[NAMESPACE]:tree/rain_forest_tree.5",
          centerOffset: { x: 3, y: 0, z: 6 },
          size: "1x1",
        },
      ],
    },
  });
}
