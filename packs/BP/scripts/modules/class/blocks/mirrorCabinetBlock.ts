import { BlockComponentPlayerPlaceBeforeEvent, system, world } from "@minecraft/server";
import { namespace } from "../../../config/_config";

export class MirrorCabinetBlock {
  // Initialization method to register the custom tall block component and related events
  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:mirror_cabinet`, {
        // Should be this
        beforeOnPlayerPlace: this.placeBlock, // Remove arrow function
      });
    });
  }

  static placeBlock(event: BlockComponentPlayerPlaceBeforeEvent) {
    const block = event.block;
    const direction = event.permutationToPlace.getState("minecraft:cardinal_direction") as string;

    const westBlock =
      block.west()!.permutation.getState("minecraft:cardinal_direction") === direction &&
      block.west()!.permutation.getState(`${namespace}:cabinet_mirror`) === false;
    const eastBlock =
      block.east()!.permutation.getState("minecraft:cardinal_direction") === direction &&
      block.east()!.permutation.getState(`${namespace}:cabinet_mirror`) === false;

    const northBlock =
      block.north()!.permutation.getState("minecraft:cardinal_direction") === direction &&
      block.north()!.permutation.getState(`${namespace}:cabinet_mirror`) === false;
    const southBlock =
      block.south()!.permutation.getState("minecraft:cardinal_direction") === direction &&
      block.south()!.permutation.getState(`${namespace}:cabinet_mirror`) === false;

    if (direction === "north" && !westBlock && eastBlock) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:cabinet_mirror`,
        true
      );
    }
    if (direction === "south" && !eastBlock && westBlock) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:cabinet_mirror`,
        true
      );
    }
    if (direction === "west" && northBlock && !southBlock) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:cabinet_mirror`,
        true
      );
    }
    if (direction === "east" && southBlock && !northBlock) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:cabinet_mirror`,
        true
      );
    }
  }
}
