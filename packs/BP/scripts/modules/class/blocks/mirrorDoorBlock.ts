import {
  Block,
  BlockComponentPlayerPlaceBeforeEvent,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { doorBlocks } from "../../helper/blockTypes";

export class MirrorDoorBlock {
  // Initialization method to register the custom tall block component and related events
  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:mirror_door`, {
        // Should be this
        beforeOnPlayerPlace: this.placeBlock, // Remove arrow function
      });
    });
  }

  static placeBlock(event: BlockComponentPlayerPlaceBeforeEvent) {
    const matchingBlocks = doorBlocks;
    const block = event.block;
    const direction = event.permutationToPlace.getState("minecraft:cardinal_direction") as string;
    

    // Helper function to check if a block is a door (either by ID or tag)
    const isDoorBlock = (blockObj: Block) => {
      return (
        matchingBlocks.includes(blockObj.typeId) || blockObj.hasTag(`door_mirror`)
      );
    };

    const westBlock =
      block.west() &&
      isDoorBlock(block.west()!) &&
      block.west()!.permutation.getState("minecraft:cardinal_direction") === direction;
    const eastBlock =
      block.east() &&
      isDoorBlock(block.east()!) &&
      block.east()!.permutation.getState("minecraft:cardinal_direction") === direction;
    const northBlock =
      block.north() &&
      isDoorBlock(block.north()!) &&
      block.north()!.permutation.getState("minecraft:cardinal_direction") === direction;
    const southBlock =
      block.south() &&
      isDoorBlock(block.south()!) &&
      block.south()!.permutation.getState("minecraft:cardinal_direction") === direction;

    // Check if the block below is a matching block and is mirrored
    const belowBlock = block.below();
    if (belowBlock) {
      const isBelowMirrored = belowBlock.permutation.getState(`${namespace}:door_mirror`) === true;

      // If block below is mirrored, mirror this block too
      if (isBelowMirrored) {
        event.permutationToPlace = event.permutationToPlace.withState(
          `${namespace}:door_mirror`,
          true
        );
        return; // Skip other checks if we already know it should be mirrored
      }
    } // Ensure the block below exists

    if (direction === "north" && westBlock && !eastBlock) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:door_mirror`,
        true
      );
    }
    if (direction === "south" && eastBlock && !westBlock) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:door_mirror`,
        true
      );
    }
    if (direction === "west" && !northBlock && southBlock) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:door_mirror`,
        true
      );
    }
    if (direction === "east" && !southBlock && northBlock) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:door_mirror`,
        true
      );
    }
  }
}
