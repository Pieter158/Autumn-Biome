import {
  BlockComponentPlayerBreakEvent,
  BlockComponentPlayerPlaceBeforeEvent,
  BlockExplodeAfterEvent,
  BlockPermutation,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

// DripstoneBlock class to handle custom behavior for placing and destroying dripstone blocks
export class VerticalConnectBlock {
  // Method to initialize custom components and event handling for dripstone blocks
  static initialize() {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:vertical_connect`, {
        // Handle events before a player places a block
        beforeOnPlayerPlace: (event) => this.handleBeforePlacement(event),
        onPlayerBreak: (event) => this.handleDestroy(event),
      });
    });

    world.afterEvents.blockExplode.subscribe((event) => {
      if (event.explodedBlockPermutation.hasTag(`${namespace}:vertical_connect`)) {
        this.handleDestroy(event);
      }
    });
  }

  static applyMultipleStates(
    permutation: BlockPermutation,
    states: Record<string, boolean | number | string>
  ): BlockPermutation {
    let result = permutation;
    for (const [key, value] of Object.entries(states)) {
      result = result.withState(key, value);
    }
    return result;
  }

  // Handle logic before a player places a candle holder block
  static handleBeforePlacement(event: BlockComponentPlayerPlaceBeforeEvent) {
    const block = event.block; // Block the player is interacting with

    const upBlock = block.above(); // Block above the current one
    const downBlock = block.below(); // Block below the current one

    const typeId = event.permutationToPlace.type.id;

    if (downBlock?.typeId === typeId) {
      // Get all states from the upBlock
      const belowBlockStates = downBlock.permutation.getAllStates();

      // Apply all states from upBlock to the permutation we're placing
      event.permutationToPlace = this.applyMultipleStates(
        event.permutationToPlace,
        belowBlockStates
      );
      event.permutationToPlace = event.permutationToPlace.withState(`${namespace}:base`, false);
      system.run(() => {
        downBlock.setPermutation(downBlock.permutation.withState(`${namespace}:top`, false));
      });
    }
    if (upBlock?.typeId === typeId) {
      const upBlockStates = upBlock.permutation.getAllStates();
      event.permutationToPlace = this.applyMultipleStates(event.permutationToPlace, upBlockStates);

      event.permutationToPlace = event.permutationToPlace.withState(`${namespace}:top`, false);
      system.run(() => {
        upBlock.setPermutation(upBlock.permutation.withState(`${namespace}:base`, false));
      });
    }
  }

  // Handle logic when a player destroys a candle holder block
  static handleDestroy(event: BlockComponentPlayerBreakEvent | BlockExplodeAfterEvent) {
    const block = event.block; // Block the player is interacting with

    let typeId: string;
    if (event instanceof BlockComponentPlayerBreakEvent) {
      typeId = event.brokenBlockPermutation.type.id;
    } else {
      typeId = event.explodedBlockPermutation.type.id;
    }

    const upBlock = block.above(); // Block above the current one
    const downBlock = block.below(); // Block below the current one

    if (downBlock?.typeId === typeId) {
      downBlock.setPermutation(downBlock.permutation.withState(`${namespace}:top`, true));
    }
    if (upBlock?.typeId === typeId) {
      upBlock.setPermutation(upBlock.permutation.withState(`${namespace}:base`, true));
    }
  }
}
