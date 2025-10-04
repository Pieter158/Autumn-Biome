import {
  Block,
  BlockComponentPlayerPlaceBeforeEvent,
  BlockComponentTickEvent,
  BlockExplodeAfterEvent,
  BlockPermutation,
  PlayerBreakBlockBeforeEvent,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

// TallBlock class handles the behavior of tall blocks that occupy two block spaces, such as large plants or structures.
export class TallBlock {
  // Initialization method to register the custom tall block component and related events
  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:tall_block`, {
        // Should be this
        beforeOnPlayerPlace: this.placeBlock, // Remove arrow function
        // Handle the tick event to generate the second block when appropriate
        onTick: this.generateBlock, // Remove arrow function
      });
    });

    // Subscribe to the block destruction event to handle breaking tall blocks
    world.beforeEvents.playerBreakBlock.subscribe(this.destroyBlock);
    world.afterEvents.blockExplode.subscribe(this.destroyBlock);

    // Handle piston events to destroy tall blocks
    world.afterEvents.pistonActivate.subscribe((event) => {
      const direction = event.block.permutation.getState("facing_direction") as number;

      let top: Block;
      let bottom: Block;
      let delay: number = 0;
      let half: string = "bottom";

      if (direction == 0) {
        delay = 5;
        half = "top";
        system.runTimeout(() => {
          bottom = event.block.below()!.below()!;
          top = event.block.below()!.below()!.below()!;
        }, 5);
      }

      if (direction == 1) {
        delay = 5;
        system.runTimeout(() => {
          bottom = event.block.above()!.above()!;
          top = event.block.above()!.above()!.above()!;
        }, 5);
      }

      if (direction == 2) {
        bottom = event.block.south()!.below()!;
        top = event.block.south()!.south()!;
      }
      if (direction == 3) {
        bottom = event.block.north()!.below()!;
        top = event.block.north()!.north()!;
      }
      if (direction == 4) {
        bottom = event.block.east()!.below()!;
        top = event.block.east()!.east()!;
      }
      if (direction == 5) {
        bottom = event.block.west()!.below()!;
        top = event.block.west()!.west()!;
      }

      system.runTimeout(() => {
        if (bottom?.permutation.getState(`${namespace}:half`) === half) {
          this.destroyBlock(bottom);
        }
        top!.dimension.runCommand(
          `/setblock ${top!.location.x} ${top!.location.y} ${top!.location.z} air destroy`
        );
      }, delay);
    });
  }

  // Method to handle placing a tall block that spans two blocks (e.g., one block below, one above)
  static placeBlock(event: BlockComponentPlayerPlaceBeforeEvent) {
    const blockName = event.permutationToPlace.type.id; // Get the name of the block being placed
    const states = event.permutationToPlace.getAllStates(); // Get all the current states of the block

    const face = event.face; // Get the face of the block being placed against

    const cardinalDirection = event.permutationToPlace.getState(
      "minecraft:cardinal_direction"
    ) as string;

    const faceDirection = event.permutationToPlace.getState("minecraft:block_face") as string;

    if (face !== "Down") {
      // If there is no air block above the current block, cancel the placement
      if (event.block.above()?.typeId !== "minecraft:air") {
        event.cancel = true; // Prevent the block from being placed
        return;
      }
      // Set the block above with the same block type, but mark it as the "top" half of the tall block
      system.run(() => {
        event.block
          .above()
          ?.setPermutation(
            BlockPermutation.resolve(`${blockName}`, states).withState(`${namespace}:half`, "top")
          );
      });
      return;
    }
    if (face === "Down") {
      if (event.block.below()?.typeId !== "minecraft:air") {
        event.cancel = true; // Prevent the block from being placed
        return;
      }
      event.permutationToPlace = event.permutationToPlace.withState(`${namespace}:half`, "top");
      system.run(() => {
        event.block
          .below()
          ?.setPermutation(
            BlockPermutation.resolve(`${blockName}`, states).withState(
              `${namespace}:half`,
              "bottom"
            )
          );
      });
    }
  }

  // Method to automatically generate the second (top) part of the tall block during the tick event
  static generateBlock(event: BlockComponentTickEvent) {
    const blockName = event.block.typeId; // Get the type ID of the current block
    const states = event.block.permutation.getAllStates(); // Get the block's current states
    const blockAbove = event.block.above(); // Get the block directly above the current block
    const blockBelow = event.block.below(); // Get the block directly below the current block

    if (event.block.permutation.getState(`${namespace}:half`) === "bottom") {
      // If the block above is not air or is of a different type, do nothing
      if (blockAbove?.typeId !== "minecraft:air" && blockAbove?.typeId !== blockName) {
        return;
      }

      // Place the same block above, marking it as the "top" part of the tall block
      blockAbove?.setPermutation(
        BlockPermutation.resolve(`${blockName}`, states).withState(`${namespace}:half`, "top")
      );
    }

    if (event.block.permutation.getState(`${namespace}:half`) === "top") {
      // If the block above is not air or is of a different type, do nothing
      if (blockBelow?.typeId !== "minecraft:air" && blockBelow?.typeId !== blockName) {
        return;
      }

      // Place the same block above, marking it as the "top" part of the tall block
      blockBelow?.setPermutation(
        BlockPermutation.resolve(`${blockName}`, states).withState(`${namespace}:half`, "bottom")
      );
    }
  }

  // Method to handle breaking a tall block, ensuring both the top and bottom parts are destroyed
  static destroyBlock(event: PlayerBreakBlockBeforeEvent | BlockExplodeAfterEvent | Block) {
    let block: Block;
    if (event instanceof Block) {
      block = event;
    } else {
      block = event.block;
    }
    const half = block.permutation.getState(`${namespace}:half`);

    if (!half) return;

    const blockName = block.typeId;
    const otherBlock = half === "top" ? block.below() : block.above();

    if (otherBlock?.typeId === blockName) {
      if (otherBlock.isWaterlogged) {
        system.run(() => {
          otherBlock.dimension.runCommand(
            `/setblock ${otherBlock.x} ${otherBlock.y} ${otherBlock.z} water destroy`
          );
        });
      } else {
        system.run(() => {
          otherBlock.dimension.runCommand(
            `/setblock ${otherBlock.x} ${otherBlock.y} ${otherBlock.z} air destroy`
          );
        });
      }
    }

    if (block.isWaterlogged) {
      system.run(() => {
        block.dimension.runCommand(`/setblock ${block.x} ${block.y} ${block.z} water destroy`);
      });
    } else {
      system.run(() => {
        block.dimension.runCommand(`/setblock ${block.x} ${block.y} ${block.z} air destroy`);
      });
    }
  }
}
