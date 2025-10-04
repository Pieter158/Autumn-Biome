import {
  Block,
  BlockComponentPlayerPlaceBeforeEvent,
  BlockPermutation,
  EquipmentSlot,
  system,
  Vector2,
  Vector3,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { decreaseItemAmountInHand, getItemInSlot, SoundOptions } from "../../helper/utils";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    multiblock?: Omit<MultiblockBlockOptions, "id">;
  }
}

export interface MultiblockBlockOptions {
  id: string;
  /**
   * A paramater for the state id. There needs to be 3 integer states on the block named `${state_id}_x` for each x y and z.
   * @example
   * ```ts
   * state_id: 'example:my_state'
   * ```
   *
   * block JSON
   * ```json
   * states: {
   *    "example:my_state_x": [1, 2, 3],
   *    "example:my_state_y": [1, 2, 3],
   *    "example:my_state_z": [1, 2, 3]
   * },
   * "components": {
   *    "minecraft:custom_components": [`${namespace}:multiblock`]
   * }
   * ```
   *
   */
  stateId: string;
  size: Vector3;
  placementOffset?: Vector3;
  placeSound?: Omit<SoundOptions, "range">;
  replaceBlocks?: string[];
  excludeAir?: boolean;
  excludeLiquid?: boolean;
  placeParticles?: string[];
  errorMessage?: string;
  blockFace?: boolean;
  excludeFaces?: ("west" | "east" | "north" | "south" | "up" | "down")[];
}

export class MultiblockBlock {
  private static readonly blocks: MultiblockBlock[] = [];

  constructor(public readonly config: MultiblockBlockOptions) {}

  static registerBehavior(config: MultiblockBlockOptions): void {
    const block = new MultiblockBlock(config);
    this.blocks.push(block);
  }

  static initialize() {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:multiblock`, {
        beforeOnPlayerPlace: (data) => {
          const blockData = this.blocks.find(
            (f) => f.config.id === data.permutationToPlace.type.id
          );
          if (!blockData) return;

          // Check if this face is excluded
          if (blockData.config.excludeFaces?.includes(data.face.toLowerCase() as any)) {
            data.cancel = true;
            return;
          }

          // Check if we should use block face direction instead of cardinal direction
          if (blockData.config.blockFace) {
            // Use face direction for placement
            const { xDirection, zDirection } = this.getDirectionFromFace(data.face);

            // Map face to appropriate cardinal direction for block state
            let cardinalFacing: "north" | "south" | "east" | "west" | undefined;

            switch (data.face) {
              case "North":
                cardinalFacing = "south";
                break;
              case "South":
                cardinalFacing = "north";
                break;
              case "East":
                cardinalFacing = "west";
                break;
              case "West":
                cardinalFacing = "east";
                break;
              case "Up":
              case "Down":
                // For up/down, use player's cardinal direction
                cardinalFacing = data.permutationToPlace.getState(
                  "minecraft:cardinal_direction"
                ) as "north" | "south" | "east" | "west" | undefined;
                break;
            }

            this.tryPlaceBlock(data, blockData, xDirection, zDirection, cardinalFacing);
          } else {
            // Use cardinal direction as before
            const facing = data.permutationToPlace.getState("minecraft:cardinal_direction") as
              | "north"
              | "south"
              | "east"
              | "west"
              | undefined;
            const { xDirection, zDirection } = this.getDirection(facing);
            this.tryPlaceBlock(data, blockData, xDirection, zDirection, facing);
          }
        },
      });
    });
    world.beforeEvents.playerBreakBlock.subscribe((data) => {
      const blockData = this.blocks.find((f) => f.config.id === data.block.typeId);
      if (!blockData) return;
      data.cancel = true;
      system.run(() => this.destroy(data.block));
    });
    world.afterEvents.pistonActivate.subscribe((data) => {
      const locations = data.piston.getAttachedBlocksLocations();
      system.runTimeout(() => {
        for (const loc of locations) {
          const newLocs = [
            { x: loc.x + 1, y: loc.y, z: loc.z },
            { x: loc.x - 1, y: loc.y, z: loc.z },
            { x: loc.x, y: loc.y, z: loc.z + 1 },
            { x: loc.x, y: loc.y, z: loc.z - 1 },
            { x: loc.x, y: loc.y + 1, z: loc.z },
            { x: loc.x, y: loc.y - 1, z: loc.z },
          ];
          for (const loc of newLocs) {
            let block: Block | undefined = undefined;
            try {
              block = data.dimension.getBlock(loc);
            } catch {}
            if (!block) continue;
            const blockData = this.blocks.find((f) => f.config.id === block!.typeId);
            if (!blockData) continue;
            this.destroy(block);
          }
        }
      }, 5);
    });
    world.beforeEvents.explosion.subscribe((data) => {
      for (const block of data.getImpactedBlocks()) {
        if (!block) continue;
        const blockData = this.blocks.find((f) => f.config.id === block.typeId);
        if (!blockData) continue;
        const typeId = block.typeId;
        const loc = block.location;
        const newLocs = [
          { x: loc.x + 1, y: loc.y, z: loc.z },
          { x: loc.x - 1, y: loc.y, z: loc.z },
          { x: loc.x, y: loc.y, z: loc.z + 1 },
          { x: loc.x, y: loc.y, z: loc.z - 1 },
          { x: loc.x, y: loc.y + 1, z: loc.z },
          { x: loc.x, y: loc.y - 1, z: loc.z },
        ];
        system.run(() => {
          for (const loc of newLocs) {
            let block: Block | undefined = undefined;
            try {
              block = data.dimension.getBlock(loc);
            } catch {}
            if (!block || block.typeId !== typeId) continue;
            this.destroy(block);
          }
        });
      }
    });
  }

  static getDirection(facing?: "north" | "south" | "east" | "west"): {
    xDirection: { x: number; z: number };
    zDirection: { x: number; z: number };
  } {
    let xDirection: { x: number; z: number } = { x: 1, z: 0 };
    let zDirection: { x: number; z: number } = { x: 0, z: 1 };
    if (facing)
      switch (facing) {
        case "north":
          xDirection = { x: 0, z: -1 };
          zDirection = { x: 1, z: 0 };
          break;
        case "west":
          xDirection = { x: -1, z: 0 };
          zDirection = { x: -0, z: -1 };
          break;
        case "south":
          xDirection = { x: 0, z: 1 };
          zDirection = { x: -1, z: 0 };
          break;
      }
    return { xDirection: xDirection, zDirection: zDirection };
  }

  /**
   * Gets direction vectors based on block face
   * @param face The face where the block is being placed
   */
  static getDirectionFromFace(face: string): {
    xDirection: { x: number; z: number };
    zDirection: { x: number; z: number };
  } {
    let xDirection: { x: number; z: number } = { x: 1, z: 0 };
    let zDirection: { x: number; z: number } = { x: 0, z: 1 };

    switch (face) {
      case "North":
        xDirection = { x: 0, z: 1 };
        zDirection = { x: -1, z: 0 };
        break;
      case "South":
        xDirection = { x: 0, z: -1 };
        zDirection = { x: 1, z: 0 };
        break;
      case "East":
        xDirection = { x: -1, z: 0 };
        zDirection = { x: 0, z: -1 };
        break;
      case "West":
        xDirection = { x: 1, z: 0 };
        zDirection = { x: 0, z: 1 };
        break;
      case "Up":
      case "Down":
        // For up/down faces, use player's cardinal direction
        // Default is already set to east-facing coordinates
        break;
    }

    return { xDirection, zDirection };
  }

  static tryPlaceBlock(
    data: BlockComponentPlayerPlaceBeforeEvent,
    blockData: MultiblockBlock,
    xDirection: { x: number; z: number },
    zDirection: { x: number; z: number },
    facing?: "north" | "south" | "east" | "west"
  ) {
    data.cancel = true;
    const dimension = data.dimension;
    const placementOffset = blockData.config.placementOffset;
    const loc = this.getLoc(data.block.location, xDirection, zDirection, placementOffset);
    const map: Map<string, Block> = new Map();
    for (let x = 1; x <= blockData.config.size.x; x++) {
      for (let y = 1; y <= blockData.config.size.y; y++) {
        for (let z = 1; z <= blockData.config.size.z; z++) {
          let block: Block | undefined = undefined;
          const offset = this.getOffset(xDirection, zDirection, { x: x, y: y, z: z });
          const blockLoc = { x: loc.x + offset.x, y: loc.y + offset.y, z: loc.z + offset.z };
          try {
            block = dimension.getBlock(blockLoc);
          } catch {}

          // Check if block can be placed
          if (!block || !block.isValid) {
            this.showErrorMessage(data, blockData.config.errorMessage);
            return;
          }

          // Check for entities at the location
          if (
            dimension.getEntities({
              location: block.location,
              volume: { x: 0, y: 0, z: 0 },
              excludeTypes: [
                "minecraft:item",
                "minecraft:arrow",
                "minecraft:thrown_trident",
                "minecraft:xp_orb",
              ],
            })[0]
          ) {
            this.showErrorMessage(data, blockData.config.errorMessage);
            return;
          }

          // Check if the block can be replaced
          const isInReplaceList = blockData.config.replaceBlocks?.includes(block.typeId);
          const canReplaceAir = !blockData.config.excludeAir && block.isAir;
          const canReplaceLiquid = !blockData.config.excludeLiquid && block.isLiquid;

          if (!isInReplaceList && !canReplaceAir && !canReplaceLiquid) {
            this.showErrorMessage(data, blockData.config.errorMessage);
            return;
          }

          // Check if placement is excluded on this face
          if (blockData.config.excludeFaces?.includes(data.face as any)) {
            this.showErrorMessage(data, blockData.config.errorMessage);
            return;
          }

          map.set(JSON.stringify(offset), block);
        }
      }
    }
    for (let x = 1; x <= blockData.config.size.x; x++) {
      for (let y = 1; y <= blockData.config.size.y; y++) {
        for (let z = 1; z <= blockData.config.size.z; z++) {
          const offset = this.getOffset(xDirection, zDirection, { x: x, y: y, z: z });
          const block = map.get(JSON.stringify(offset));
          if (!block) continue;
          system.run(() => {
            block.setType(blockData.config.id);

            const particles = blockData.config.placeParticles;

            // Create a permutation that will be built up based on size
            let permutation = block.permutation;

            // Conditionally set each dimension's state only if it's needed (dimension > 1)
            // This works for any combination of dimensions (x only, y only, z only, x+y, y+z, x+z, or all three)
            if (blockData.config.size.x > 1) {
              permutation = permutation.withState(`${blockData.config.stateId}_x`, x);
            }

            if (blockData.config.size.y > 1) {
              permutation = permutation.withState(`${blockData.config.stateId}_y`, y);
            }

            if (blockData.config.size.z > 1) {
              permutation = permutation.withState(`${blockData.config.stateId}_z`, z);
            }

            // Add facing if needed
            if (facing) {
              permutation = permutation.withState("minecraft:cardinal_direction", facing);
            }

            if (particles) {
              particles.forEach((particle) => {
                dimension.spawnParticle(particle, block.center());
              });
            }

            block.setPermutation(permutation);
          });
        }
      }
    }
    system.run(() => {
      if (data.player) decreaseItemAmountInHand(data.player, 1, true);
    });
    system.runTimeout(() => {
      if (blockData.config.placeSound)
        dimension.playSound(blockData.config.placeSound.id, data.block.location, {
          volume: blockData.config.placeSound.volume,
          pitch: blockData.config.placeSound.pitch,
        });
    });
  }

  /**
   * Shows an error message to the player if one is provided in the config
   */
  private static showErrorMessage(
    data: BlockComponentPlayerPlaceBeforeEvent,
    errorMessage?: string
  ) {
    if (!errorMessage || !data.player) return;

    system.run(() => {
      data.player?.sendMessage({
        rawtext: [{ text: errorMessage }],
      });
    });
  }

  static getOffset(
    xDirection: { x: number; z: number },
    zDirection: { x: number; z: number },
    loc: Vector3
  ): Vector3 {
    const { x, y, z } = loc;
    return {
      x: xDirection.x !== 0 ? (x - 1) * xDirection.x : (z - 1) * zDirection.x,
      y: y - 1,
      z: zDirection.z !== 0 ? (z - 1) * zDirection.z : (x - 1) * xDirection.z,
    };
  }

  static getLoc(
    blockLoc: Vector3,
    xDirection: { x: number; z: number },
    zDirection: { x: number; z: number },
    placementOffset?: Vector3
  ): Vector3 {
    const { x, y, z } = blockLoc;
    return {
      x:
        x +
        (placementOffset !== undefined
          ? xDirection.x !== 0
            ? placementOffset.x * xDirection.x
            : placementOffset.z * zDirection.x
          : 0),
      y: y + (placementOffset !== undefined ? placementOffset.y : 0),
      z:
        z +
        (placementOffset !== undefined
          ? zDirection.z !== 0
            ? placementOffset.z * zDirection.z
            : placementOffset.x * xDirection.z
          : 0),
    };
  }

  static destroy(block: Block) {
    const blockData = this.blocks.find((f) => f.config.id === block.typeId);
    if (!blockData) return;
    const dimension = block.dimension;
    const typeId = block.typeId;
    const facing = block.permutation.getState("minecraft:cardinal_direction") as
      | "north"
      | "south"
      | "east"
      | "west"
      | undefined;
    const { xDirection, zDirection } = this.getDirection(facing);
    const states = this.getBlockStates(block.permutation, blockData);
    const loc = this.getLoc(block.location, xDirection, zDirection, {
      x: -(states.x - 1),
      y: -(states.y - 1),
      z: -(states.z - 1),
    });
    for (let x = 1; x <= blockData.config.size.x; x++) {
      for (let y = 1; y <= blockData.config.size.y; y++) {
        for (let z = 1; z <= blockData.config.size.z; z++) {
          let block: Block | undefined = undefined;
          const offset = this.getOffset(xDirection, zDirection, { x: x, y: y, z: z });
          const blockLoc = { x: loc.x + offset.x, y: loc.y + offset.y, z: loc.z + offset.z };
          try {
            block = dimension.getBlock(blockLoc);
          } catch {}
          if (!block || !block.isValid) continue;
          if (
            typeId !== block?.typeId ||
            facing !== block.permutation.getState("minecraft:cardinal_direction")
          )
            continue;

          // Check only states that are needed based on size
          // For each dimension, we only check the state if that dimension is > 1
          // This supports any combination of multiple dimensions
          const otherStates = this.getBlockStates(block.permutation, blockData);
          let matches = true;

          if (blockData.config.size.x > 1 && x !== otherStates.x) matches = false;
          if (blockData.config.size.y > 1 && y !== otherStates.y) matches = false;
          if (blockData.config.size.z > 1 && z !== otherStates.z) matches = false;

          if (!matches) continue;

          block.dimension.runCommand(
            `setblock ${blockLoc.x} ${blockLoc.y} ${blockLoc.z} air destroy`
          );
        }
      }
    }
  }

  static getBlockStates(permutation: BlockPermutation, blockData: MultiblockBlock): Vector3 {
    // Get the states safely with fallbacks to 1 if not defined
    const getStateOrDefault = (stateName: string, defaultVal: number = 1) => {
      try {
        const val = permutation.getState(stateName);
        return val !== undefined ? (val as number) : defaultVal;
      } catch {
        return defaultVal;
      }
    };

    return {
      x: getStateOrDefault(`${blockData.config.stateId}_x`),
      y: getStateOrDefault(`${blockData.config.stateId}_y`),
      z: getStateOrDefault(`${blockData.config.stateId}_z`),
    };
  }
}
