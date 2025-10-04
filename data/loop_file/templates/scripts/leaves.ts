//@ts-nocheck
BlockBehavior.register({
  id: "[NAMESPACE]:${id}_leaves",
  decay: {
    lootTable: `sb/ob/blocks/leaves/${id}_leaves.decay.loot`,
    validBlocks: `${valid_blocks}`,
  },
  loot: {
    lootTable: [
      {
        dropItemId: "[NAMESPACE]:${id}_leaves",
        items: {
          include: {
            tags: ["minecraft:is_shears"],
          },
        },
        count: 1,
      },
      {
        items: {
          exclude: {
            tags: ["minecraft:is_shears"],
          },
        },
        dropItemId: [
          {
            id: "[NAMESPACE]:${id}_sapling",
            weight: 1,
            count: 1,
          },
          {
            id: "minecraft:air",
            weight: 20,
            count: 1,
          },
        ],
        count: 1,
      },
    ],
  },
  //   randomVisualEffects: {
  //     particles: [
  //       {
  //         id: `${id}_fallen`,
  //         chance: 1,
  //         interval: 1,
  //       },
  //     ],
  //   },
});
