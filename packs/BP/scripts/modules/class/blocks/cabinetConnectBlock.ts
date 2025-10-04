import {
  Block,
  BlockComponentOnPlaceEvent,
  BlockComponentPlayerBreakEvent,
  BlockComponentPlayerPlaceBeforeEvent,
  BlockExplodeAfterEvent,
  BlockPermutation,
  BlockStates,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

// DripstoneBlock class to handle custom behavior for placing and destroying dripstone blocks
export class CabinetHorizontalConnectBlock {
  // Method to initialize custom components and event handling for dripstone blocks
  static initialize() {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(
        `${namespace}:cabinet_horizontal_connect`,
        {
          // Handle events before a player places a block
          beforeOnPlayerPlace: (event) => this.handleBeforePlacement(event),
          onPlayerBreak: (event) => this.handleDestroy(event),
        }
      );
    });

    world.afterEvents.blockExplode.subscribe((event) => {
      if (event.explodedBlockPermutation.hasTag(`${namespace}:cabinet_horizontal_connect`)) {
        this.handleDestroy(event);
      }
    });
  }

  // Handle logic before a player places a candle holder block
  static handleBeforePlacement(event: BlockComponentPlayerPlaceBeforeEvent) {
    const block = event.block; // Block the player is interacting with

    const cardinalDirection = event.permutationToPlace.getState(
      "minecraft:cardinal_direction"
    ) as string;

    const leftBlock = this.validDirections(block, cardinalDirection, "left"); // Block above the current one
    const rightBlock = this.validDirections(block, cardinalDirection, "right");

    const typeId = event.permutationToPlace.type.id;
    if (
      leftBlock?.typeId === typeId &&
      leftBlock.permutation.getState("minecraft:cardinal_direction") === cardinalDirection &&
      leftBlock.permutation.getState(`${namespace}:connect`) === "single"
    ) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect`,
        "right"
      );
      system.run(() => {
        leftBlock.setPermutation(leftBlock.permutation.withState(`${namespace}:connect`, "left"));
      });
      return;
    }
    if (
      rightBlock?.typeId === typeId &&
      rightBlock.permutation.getState("minecraft:cardinal_direction") === cardinalDirection &&
      rightBlock.permutation.getState(`${namespace}:connect`) === "single"
    ) {
      event.permutationToPlace = event.permutationToPlace.withState(`${namespace}:connect`, "left");
      system.run(() => {
        rightBlock.setPermutation(
          rightBlock.permutation.withState(`${namespace}:connect`, "right")
        );
      });
    }
  }

  // Handle logic when a player destroys a candle holder block
  static handleDestroy(event: BlockComponentPlayerBreakEvent | BlockExplodeAfterEvent) {
    const block = event.block; // Block the player is interacting with

    let typeId: string;
    let cardinalDirection: string;
    if (event instanceof BlockComponentPlayerBreakEvent) {
      typeId = event.brokenBlockPermutation.type.id;
      cardinalDirection = event.brokenBlockPermutation.getState(
        "minecraft:cardinal_direction"
      ) as string;
    } else {
      typeId = event.explodedBlockPermutation.type.id;
      cardinalDirection = event.explodedBlockPermutation.getState(
        "minecraft:cardinal_direction"
      ) as string;
    }

    const leftBlock = this.validDirections(block, cardinalDirection, "left"); // Block above the current one
    const rightBlock = this.validDirections(block, cardinalDirection, "right");

    if (
      leftBlock?.typeId === typeId &&
      leftBlock.permutation.getState(`${namespace}:connect`) === "left"
    ) {
      leftBlock.setPermutation(leftBlock.permutation.withState(`${namespace}:connect`, "single"));
    }
    if (
      rightBlock?.typeId === typeId &&
      rightBlock.permutation.getState(`${namespace}:connect`) === "right"
    ) {
      rightBlock.setPermutation(rightBlock.permutation.withState(`${namespace}:connect`, "single"));
    }
  }

  static validDirections(block: Block, direction: string, relativeDirection: string) {
    if (direction === "north") {
      if (relativeDirection === "left") {
        return block.east();
      }
      if (relativeDirection === "right") {
        return block.west();
      }
    }
    if (direction === "south") {
      if (relativeDirection === "left") {
        return block.west();
      }
      if (relativeDirection === "right") {
        return block.east();
      }
    }
    if (direction === "east") {
      if (relativeDirection === "left") {
        return block.south();
      }
      if (relativeDirection === "right") {
        return block.north();
      }
    }
    if (direction === "west") {
      if (relativeDirection === "left") {
        return block.north();
      }
      if (relativeDirection === "right") {
        return block.south();
      }
    }
  }
}

export class CabinetVerticalConnectBlock {
  // Method to initialize custom components and event handling for dripstone blocks
  static initialize() {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(
        `${namespace}:cabinet_vertical_connect`,
        {
          // Handle events before a player places a block
          beforeOnPlayerPlace: (event) => this.handleBeforePlacement(event),
          onPlace: (event) => this.handlePlacement(event),
          onPlayerBreak: (event) => this.handleDestroy(event),
        }
      );
    });

    world.afterEvents.blockExplode.subscribe((event) => {
      if (event.explodedBlockPermutation.hasTag(`${namespace}:cabinet_vertical_connect`)) {
        this.handleDestroy(event);
      }
    });
  }

  // Helper method to apply multiple states to a permutation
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
    const belowBlock = block.below();
    const typeId = event.permutationToPlace.type.id;

    if (
      belowBlock?.typeId === typeId &&
      belowBlock.permutation.getState(`${namespace}:connect`) === "single"
    ) {
      // Get all states from the upBlock
      const belowBlockStates = belowBlock.permutation.getAllStates();

      // Apply all states from upBlock to the permutation we're placing
      event.permutationToPlace = this.applyMultipleStates(
        event.permutationToPlace,
        belowBlockStates
      );

      event.permutationToPlace = event.permutationToPlace.withState(`${namespace}:connect`, "top");
      system.run(() => {
        belowBlock.setPermutation(
          belowBlock.permutation.withState(`${namespace}:connect`, "bottom")
        );
      });
      return;
    }

    if (
      upBlock?.typeId === typeId &&
      upBlock.permutation.getState(`${namespace}:connect`) === "single"
    ) {
      // Get all states from the upBlock
      const upBlockStates = upBlock.permutation.getAllStates();

      // Apply all states from upBlock to the permutation we're placing
      event.permutationToPlace = this.applyMultipleStates(event.permutationToPlace, upBlockStates);

      // Override with the specific connect state we need
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect`,
        "bottom"
      );
      system.run(() => {
        upBlock.setPermutation(upBlock.permutation.withState(`${namespace}:connect`, "top"));
      });
    }
  }

  // Handle logic after a player places a block to check mirror state compatibility
  static handlePlacement(event: BlockComponentOnPlaceEvent) {
    const block = event.block;
    const typeId = block.typeId;
    const currentMirrorState = block.permutation.getState(
      `${namespace}:cabinet_mirror` as any
    ) as boolean;
    const connectState = block.permutation.getState(`${namespace}:connect` as any) as string;

    // Only process if this block is connected (top or bottom)
    if (connectState !== "top" && connectState !== "bottom") {
      return;
    }

    const upBlock = block.above();
    const belowBlock = block.below();

    // Check if we're connected to a block above
    if (connectState === "bottom" && upBlock?.typeId === typeId) {
      const upMirrorState = upBlock.permutation.getState(
        `${namespace}:cabinet_mirror` as any
      ) as boolean;
      const upConnectState = upBlock.permutation.getState(`${namespace}:connect` as any) as string;

      // If mirror states don't match, undo the connection
      if (currentMirrorState !== upMirrorState && upConnectState === "top") {
        block.setPermutation(block.permutation.withState(`${namespace}:connect` as any, "single"));
        upBlock.setPermutation(
          upBlock.permutation.withState(`${namespace}:connect` as any, "single")
        );
      }
    }

    // Check if we're connected to a block below
    if (connectState === "top" && belowBlock?.typeId === typeId) {
      const belowMirrorState = belowBlock.permutation.getState(
        `${namespace}:cabinet_mirror` as any
      ) as boolean;
      const belowConnectState = belowBlock.permutation.getState(
        `${namespace}:connect` as any
      ) as string;

      // If mirror states don't match, undo the connection
      if (currentMirrorState !== belowMirrorState && belowConnectState === "bottom") {
        block.setPermutation(block.permutation.withState(`${namespace}:connect` as any, "single"));
        belowBlock.setPermutation(
          belowBlock.permutation.withState(`${namespace}:connect` as any, "single")
        );
      }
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
    const belowBlock = block.below();

    if (
      upBlock &&
      upBlock?.typeId === typeId &&
      upBlock.permutation.getState(`${namespace}:connect` as any) === "top"
    ) {
      upBlock.setPermutation(
        upBlock.permutation.withState(`${namespace}:connect` as any, "single")
      );
    }
    if (
      belowBlock &&
      belowBlock?.typeId === typeId &&
      belowBlock.permutation.getState(`${namespace}:connect` as any) === "bottom"
    ) {
      belowBlock.setPermutation(
        belowBlock.permutation.withState(`${namespace}:connect` as any, "single")
      );
    }
  }
}
