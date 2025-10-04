//@ts-nocheck
ItemBehavior.register({
  id: "[NAMESPACE]:${id}_sword",
  durability: {},
});
ItemBehavior.register({
  id: "[NAMESPACE]:${id}_axe",
  durability: {},
  events: {
    onUseOnBlockBefore: (event) => {
      if (event.block.typeId.includes("stripped_") && event.isFirstEvent) {
        event.player.dimension.playSound("use.wood", event.player.location);
      }
    },
  },
});
ItemBehavior.register({
  id: "[NAMESPACE]:${id}_pickaxe",
  durability: {},
});
ItemBehavior.register({
  id: "[NAMESPACE]:${id}_shovel",
  durability: {},
  events: {
    onUseOnBlockBefore: (event) => {
      if (event.block.typeId === "minecraft:grass_path" && event.isFirstEvent) {
        event.player.dimension.playSound("step.gravel", event.player.location, {
          volume: 1,
          pitch: 0.8,
        });
      }
    },
  },
});
ItemBehavior.register({
  id: "[NAMESPACE]:${id}_hoe",
  durability: {},
  events: {
    onUseOnBlockBefore: (event) => {
      if (event.block.typeId === "minecraft:farmland" && event.isFirstEvent) {
        event.player.dimension.playSound("step.gravel", event.player.location, {
          volume: 1,
          pitch: 0.8,
        });
      }
    },
  },
});
