import { ItemBehavior } from "../../modules/itemModule";

export function registerShovelItems() {
  const shovels = ["[NAMESPACE]:deepshard_shovel"];

  shovels.forEach((shovel) => {
    ItemBehavior.register({
      id: shovel,
      events: {
        onUseOnBlockBefore: (event) => {
          if (event.block.typeId === "minecraft:grass") {
            event.player.dimension.playSound(
              "step.gravel",
              event.player.location,
              {
                volume: 1,
                pitch: 0.8,
              }
            );
          }
        },
      },
    });
  });
}
