import {
  Block,
  BlockPermutation,
  PlayerPlaceBlockAfterEvent,
  PlayerBreakBlockAfterEvent,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    leavierLeaf?: Omit<LeavierLeafBlockOptions, "id">;
  }
}

export interface LeavierLeafBlockOptions {
  id: string;
  parentLeafType: string; // The leaf block type that should have leavier leaves attached (e.g., "minecraft:oak_leaves")
  leavierLeafType: string; // The leavier leaf block type to place (e.g., "[NAMESPACE]:leavier_leaves")
}

export class LeavierLeafBlock {
  private static readonly blocks: LeavierLeafBlock[] = [];

  constructor(public readonly config: LeavierLeafBlockOptions) {}

  static registerBehavior(config: LeavierLeafBlockOptions): void {
    const block = new LeavierLeafBlock(config);
    LeavierLeafBlock.blocks.push(block);
  }

  static initialize(): void {
    // Handle block placement
    world.afterEvents.playerPlaceBlock.subscribe((event) => {
      LeavierLeafBlock.handleBlockPlacement(event);
    });

    // Handle block breaking
    world.afterEvents.playerBreakBlock.subscribe((event) => {
      LeavierLeafBlock.handleBlockBreaking(event);
    });
  }

  private static handleBlockPlacement(event: PlayerPlaceBlockAfterEvent): void {
    const placedBlock = event.block;

    // Check if the placed block is a parent leaf type
    for (const leavierLeafBlock of LeavierLeafBlock.blocks) {
      if (placedBlock.typeId === leavierLeafBlock.config.parentLeafType) {
        LeavierLeafBlock.tryPlaceLeavierLeaf(
          placedBlock,
          leavierLeafBlock.config
        );
      }
    }

    // Check neighboring blocks for parent leaf types that might need leavier leaves
    LeavierLeafBlock.checkNeighboringLeaves(placedBlock);
  }

  private static handleBlockBreaking(event: PlayerBreakBlockAfterEvent): void {
    // Check neighboring blocks for parent leaf types that might need leavier leaves now that space is available
    LeavierLeafBlock.checkNeighboringLeaves(event.block);
  }

  /**
   * Try to place a leavier leaf on any available face of a parent leaf block
   */
  private static tryPlaceLeavierLeaf(
    parentLeafBlock: Block,
    config: LeavierLeafBlockOptions
  ): void {
    const directions = [
      { block: parentLeafBlock.below(), face: "down" }, // Leavier leaf below is attached via its down face
      { block: parentLeafBlock.above(), face: "up" }, // Leavier leaf above is attached via its up face
      { block: parentLeafBlock.east(), face: "east" }, // Leavier leaf to the east is attached via its east face
      { block: parentLeafBlock.west(), face: "west" }, // Leavier leaf to the west is attached via its west face
      { block: parentLeafBlock.north(), face: "north" }, // Leavier leaf to the north is attached via its north face
      { block: parentLeafBlock.south(), face: "south" }, // Leavier leaf to the south is attached via its south face
    ];

    for (const direction of directions) {
      if (direction.block?.isAir) {
        try {
          direction.block.setPermutation(
            BlockPermutation.resolve(config.leavierLeafType, {
              "minecraft:block_face": direction.face,
              "[NAMESPACE]:feature": false,
            })
          );
          return; // Only place one leavier leaf per parent leaf block
        } catch (error) {
          // If placement fails, continue to next direction
          continue;
        }
      }
    }
  }

  /**
   * Check all neighboring blocks to see if they are parent leaf types that need leavier leaves
   */
  private static checkNeighboringLeaves(centerBlock: Block): void {
    const neighbors = [
      centerBlock.below(),
      centerBlock.above(),
      centerBlock.east(),
      centerBlock.west(),
      centerBlock.north(),
      centerBlock.south(),
    ];

    for (const neighbor of neighbors) {
      if (neighbor) {
        // Find the appropriate config for this leaf type
        const config = LeavierLeafBlock.blocks.find(
          (block) => block.config.parentLeafType === neighbor.typeId
        );

        if (config) {
          // Check if this parent leaf block already has a leavier leaf attached
          if (
            !LeavierLeafBlock.hasLeavierLeafAttached(neighbor, config.config)
          ) {
            // Try to place a leavier leaf on this parent leaf block
            LeavierLeafBlock.tryPlaceLeavierLeaf(neighbor, config.config);
          }
        }
      }
    }
  }

  /**
   * Check if a parent leaf block already has a leavier leaf attached to any of its faces
   */
  private static hasLeavierLeafAttached(
    parentLeafBlock: Block,
    config: LeavierLeafBlockOptions
  ): boolean {
    const attachments = [
      { block: parentLeafBlock.below(), expectedFace: "down" }, // Leavier leaf below should have face "down"
      { block: parentLeafBlock.above(), expectedFace: "up" }, // Leavier leaf above should have face "up"
      { block: parentLeafBlock.east(), expectedFace: "east" }, // Leavier leaf to east should have face "east"
      { block: parentLeafBlock.west(), expectedFace: "west" }, // Leavier leaf to west should have face "west"
      { block: parentLeafBlock.north(), expectedFace: "north" }, // Leavier leaf to north should have face "north"
      { block: parentLeafBlock.south(), expectedFace: "south" }, // Leavier leaf to south should have face "south"
    ];

    return attachments.some((attachment) => {
      if (
        attachment.block &&
        attachment.block.typeId === config.leavierLeafType
      ) {
        const blockFace = attachment.block.permutation.getState(
          "minecraft:block_face"
        );
        return blockFace === attachment.expectedFace;
      }
      return false;
    });
  }

  /**
   * Get a leavier leaf block configuration by parent leaf type
   */
  static getConfigByParentType(
    parentLeafType: string
  ): LeavierLeafBlockOptions | undefined {
    const block = LeavierLeafBlock.blocks.find(
      (block) => block.config.parentLeafType === parentLeafType
    );
    return block?.config;
  }

  /**
   * Get a leavier leaf block configuration by leavier leaf type
   */
  static getConfigByLeavierType(
    leavierLeafType: string
  ): LeavierLeafBlockOptions | undefined {
    const block = LeavierLeafBlock.blocks.find(
      (block) => block.config.leavierLeafType === leavierLeafType
    );
    return block?.config;
  }
}
