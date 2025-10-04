import {
  Block,
  BlockComponentPlayerBreakEvent,
  BlockComponentPlayerPlaceBeforeEvent,
  BlockExplodeAfterEvent,
  BlockPermutation,
  system,
  world,
  Vector3,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

/**
 * CrystalBlock class to handle custom behavior for crystal blocks that can connect
 * and grow in different orientations based on their placement face
 */
export class CrystalBlock {
  // Method to initialize custom components and event handling for crystal blocks
  static initialize() {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:crystal_connect`, {
        // Handle events before a player places a block
        beforeOnPlayerPlace: (event) => this.handleBeforePlacement(event),
        onPlayerBreak: (event) => this.handleDestroy(event),
      });
    });

    world.afterEvents.blockExplode.subscribe((event) => {
      if (event.explodedBlockPermutation.hasTag(`${namespace}:crystal_connect`)) {
        this.handleDestroy(event);
      }
    });
  }

  /**
   * Apply multiple states to a block permutation
   */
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

  /**
   * Get the growth direction based on block face
   */
  static getGrowthDirection(blockFace: string): Vector3 {
    switch (blockFace.toLowerCase()) {
      case "down":
        return { x: 0, y: -1, z: 0 }; // Grows downward
      case "up":
        return { x: 0, y: 1, z: 0 }; // Grows upward
      case "north":
        return { x: 0, y: 0, z: -1 }; // Grows northward
      case "south":
        return { x: 0, y: 0, z: 1 }; // Grows southward
      case "east":
        return { x: 1, y: 0, z: 0 }; // Grows eastward
      case "west":
        return { x: -1, y: 0, z: 0 }; // Grows westward
      default:
        return { x: 0, y: -1, z: 0 }; // Default to downward
    }
  }

  /**
   * Get the opposite direction for checking connections
   */
  static getOppositeDirection(direction: Vector3): Vector3 {
    return { x: -direction.x, y: -direction.y, z: -direction.z };
  }

  /**
   * Get the block in a specific direction from the given block
   */
  static getBlockInDirection(block: Block, direction: Vector3): Block | undefined {
    const location = {
      x: block.location.x + direction.x,
      y: block.location.y + direction.y,
      z: block.location.z + direction.z,
    };

    try {
      return block.dimension.getBlock(location);
    } catch {
      return undefined;
    }
  }

  /**
   * Check if two crystals can connect based on their orientations
   */
  static canCrystalsConnect(
    crystal1Face: string,
    crystal2Face: string,
    direction: Vector3
  ): boolean {
    const growth1 = this.getGrowthDirection(crystal1Face);
    const growth2 = this.getGrowthDirection(crystal2Face);

    // Crystals can connect if they're growing toward each other
    // or if they're growing in the same direction (parallel growth)
    const growingTowardEachOther =
      (growth1.x === -direction.x && growth1.y === -direction.y && growth1.z === -direction.z) ||
      (growth2.x === direction.x && growth2.y === direction.y && growth2.z === direction.z);

    const parallelGrowth =
      growth1.x === growth2.x && growth1.y === growth2.y && growth1.z === growth2.z;

    return growingTowardEachOther || parallelGrowth;
  }

  /**
   * Update crystal states based on connections
   */
  static updateCrystalState(
    block: Block,
    permutation: BlockPermutation,
    blockFace: string,
    typeId: string
  ): BlockPermutation {
    const growthDirection = this.getGrowthDirection(blockFace);
    const oppositeDirection = this.getOppositeDirection(growthDirection);

    // Check for connection in growth direction (tip/end)
    const growthBlock = this.getBlockInDirection(block, growthDirection);
    const hasGrowthConnection = growthBlock?.typeId === typeId;

    // Check for connection in opposite direction (base/root)
    const baseBlock = this.getBlockInDirection(block, oppositeDirection);
    const hasBaseConnection = baseBlock?.typeId === typeId;

    // Determine crystal state based on connections
    let crystalState = "default";

    if (!hasBaseConnection && !hasGrowthConnection) {
      // Single crystal
      crystalState = "default";
    } else if (hasBaseConnection && !hasGrowthConnection) {
      // End of crystal cluster (tip)
      crystalState = "top";
    } else if (!hasBaseConnection && hasGrowthConnection) {
      // Start of crystal cluster (base)
      crystalState = "bottom";
    } else if (hasBaseConnection && hasGrowthConnection) {
      // Middle of crystal cluster
      crystalState = "merge";
    }

    // Apply the crystal state
    return permutation.withState(`${namespace}:state`, crystalState);
  }

  /**
   * Handle logic before a player places a crystal block
   */
  static handleBeforePlacement(event: BlockComponentPlayerPlaceBeforeEvent) {
    const block = event.block;
    const typeId = event.permutationToPlace.type.id;

    // Get the block face from the permutation (should be set by placement_position trait)
    const blockFace =
      (event.permutationToPlace.getState("minecraft:block_face") as string) || "down";

    // Copy all existing states
    const existingStates = event.permutationToPlace.getAllStates();
    let newPermutation = this.applyMultipleStates(event.permutationToPlace, existingStates);

    // Update crystal state based on connections
    newPermutation = this.updateCrystalState(block, newPermutation, blockFace, typeId);

    event.permutationToPlace = newPermutation;

    // Update neighboring crystals
    system.run(() => {
      this.updateNeighboringCrystals(block, typeId, blockFace);
    });
  }

  /**
   * Update neighboring crystals when a new crystal is placed
   */
  static updateNeighboringCrystals(block: Block, typeId: string, blockFace: string) {
    const growthDirection = this.getGrowthDirection(blockFace);
    const oppositeDirection = this.getOppositeDirection(growthDirection);

    // Update crystal in growth direction
    const growthBlock = this.getBlockInDirection(block, growthDirection);
    if (growthBlock?.typeId === typeId) {
      const growthBlockFace =
        (growthBlock.permutation.getState("minecraft:block_face") as string) || "down";
      const updatedPermutation = this.updateCrystalState(
        growthBlock,
        growthBlock.permutation,
        growthBlockFace,
        typeId
      );
      growthBlock.setPermutation(updatedPermutation);
    }

    // Update crystal in opposite direction
    const baseBlock = this.getBlockInDirection(block, oppositeDirection);
    if (baseBlock?.typeId === typeId) {
      const baseBlockFace =
        (baseBlock.permutation.getState("minecraft:block_face") as string) || "down";
      const updatedPermutation = this.updateCrystalState(
        baseBlock,
        baseBlock.permutation,
        baseBlockFace,
        typeId
      );
      baseBlock.setPermutation(updatedPermutation);
    }
  }

  /**
   * Handle logic when a player destroys a crystal block
   */
  static handleDestroy(event: BlockComponentPlayerBreakEvent | BlockExplodeAfterEvent) {
    const block = event.block;

    let typeId: string;
    let blockFace: string;

    if (event instanceof BlockComponentPlayerBreakEvent) {
      typeId = event.brokenBlockPermutation.type.id;
      blockFace =
        (event.brokenBlockPermutation.getState("minecraft:block_face") as string) || "down";
    } else {
      typeId = event.explodedBlockPermutation.type.id;
      blockFace =
        (event.explodedBlockPermutation.getState("minecraft:block_face") as string) || "down";
    }

    // Update neighboring crystals when a crystal is destroyed
    this.updateNeighboringCrystals(block, typeId, blockFace);
  }
}
