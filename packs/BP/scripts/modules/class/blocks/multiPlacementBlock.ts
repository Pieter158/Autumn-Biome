import {
  BlockComponentOnPlaceEvent,
  BlockComponentPlayerInteractEvent,
  BlockComponentPlayerPlaceBeforeEvent,
  BlockPermutation,
  EquipmentSlot,
  GameMode,
  ItemStack,
  Player,
  PlayerInteractWithBlockBeforeEvent,
  system,
  world,
  Block,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { getItemInSlot, removeItemFromInventory } from "../../helper/utils";
import { BlockBehavior } from "../../blockModule";

// MultiPlacementBlock class defines blocks that can be interacted with multiple times to change their state.

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    multiPlacement?: {
      sound: string;
      states: number;
    };
  }
}

export interface MultiPlacementBlockOptions {
  id: string;
  sound: string;
  states: number;
}

export class MultiPlacementBlock {
  private static readonly blocks: MultiPlacementBlock[] = [];

  constructor(public readonly config: MultiPlacementBlockOptions) {}

  static registerBehavior(config: { id: string; sound: string; states: number }): void {
    const block = new MultiPlacementBlock(config);
    MultiPlacementBlock.blocks.push(block);
  }

  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:multi_placement`, {
        beforeOnPlayerPlace: (event) => {
          this.placeBlock(event);
        },
      });
    });
  }

  // Method that handles the logic when a player interacts with a block to place or update its state
  static placeBlock(event: BlockComponentPlayerPlaceBeforeEvent) {
    const targetBlock = event.block; // The block where placement would occur
    let placeBlock = getItemInSlot(event.player!, EquipmentSlot.Mainhand); // Get the block/item in the player's main hand

    // Exit early if there's no player, no block, or no item in hand
    if (!event.player || !targetBlock || !placeBlock) return;

    const blockData = MultiPlacementBlock.getBlockByIdentifier(placeBlock.typeId);
    if (!blockData) return; // Exit if this isn't a multi-placement block

    const placeFace = event.face;
    const placeLocation = event.block.location;

    // Get the block that was actually clicked (opposite direction from placement)
    const clickedLocation = { ...placeLocation };
    switch (placeFace) {
      case "Up":
        clickedLocation.y -= 1; // If placing up, the clicked block is below
        break;
      case "Down":
        clickedLocation.y += 1; // If placing down, the clicked block is above
        break;
      case "North":
        clickedLocation.z += 1; // If placing north, the clicked block is south
        break;
      case "South":
        clickedLocation.z -= 1; // If placing south, the clicked block is north
        break;
      case "East":
        clickedLocation.x -= 1; // If placing east, the clicked block is west
        break;
      case "West":
        clickedLocation.x += 1; // If placing west, the clicked block is east
        break;
    }

    // Get the actual clicked block
    let clickedBlock: Block;
    try {
      clickedBlock = event.player.dimension.getBlock(clickedLocation)!;
    } catch (error) {
      return;
    }

    // Check if the clicked block is the same type as what we're trying to place
    if (clickedBlock && clickedBlock.typeId === placeBlock.typeId) {
      const currentState = parseInt(
        (clickedBlock.permutation.getState(`${namespace}:count`) as string) || "1"
      );
      const maxState = blockData.config.states;
      let nextState = currentState + 1;

      // If the next state exceeds the maximum, allow normal placement
      if (nextState > maxState) {
        return;
      }

      event.cancel = true;
      system.run(() => {
        this.incrementBlockState(clickedBlock!, nextState!, blockData!, event.player!, placeBlock!);
      });

      return;
    }

    // Fallback: Check if we're placing directly on a block of the same type (original logic)
    if (targetBlock.typeId === placeBlock.typeId) {
      const currentState = parseInt(
        (targetBlock.permutation.getState(`${namespace}:count`) as string) || "1"
      );
      const maxState = blockData.config.states;
      let nextState = currentState + 1;

      // If the next state exceeds the maximum, allow normal placement
      if (nextState > maxState) {
        return;
      }

      event.cancel = true;
      system.run(() => {
        this.incrementBlockState(targetBlock!, nextState!, blockData!, event.player!, placeBlock!);
      });
      return;
    }

    // Check if there's already a block of the same type at the placement location
    // This handles cases like clicking the "Up" face and having the same block type above
    try {
      const blockAtPlacement = event.player.dimension.getBlock(placeLocation);
      if (blockAtPlacement && blockAtPlacement.typeId === placeBlock.typeId) {
        const currentState = parseInt(
          (blockAtPlacement.permutation.getState(`${namespace}:count`) as string) || "1"
        );
        const maxState = blockData.config.states;
        let nextState = currentState + 1;

        // If we can increment the existing block, do so instead of placing new
        if (nextState <= maxState) {
          event.cancel = true;
          system.run(() => {
            this.incrementBlockState(
              blockAtPlacement!,
              nextState!,
              blockData!,
              event.player!,
              placeBlock!
            );
          });
          return;
        } else {
        }
      }
    } catch (error) {
      // If we can't get the block at placement location, allow normal placement
      return;
    }
  }

  // Helper method to increment block state and handle inventory/sound
  private static incrementBlockState(
    block: Block,
    nextState: number,
    blockData: MultiPlacementBlock,
    player: Player,
    placeBlock: ItemStack
  ) {
    // Get all current states of the block and copy them into a new object
    const allStates = block.permutation.getAllStates();
    const direction = block.permutation.getState("minecraft:cardinal_direction") as string;

    // Prepare the new state data, keeping all existing states and only modifying the count state
    const newStateData = {
      ...allStates, // Copy all current states
      [`${namespace}:count`]: nextState, // Only update the block's "count" state
      ...(direction && { ["minecraft:cardinal_direction"]: direction }), // Preserve direction if present
    };

    // Apply the new state to the block
    block.setPermutation(BlockPermutation.resolve(`${placeBlock.type.id!}`, newStateData));

    // Play a sound when the block's state is updated
    if (blockData.config.sound) {
      player.dimension.playSound(blockData.config.sound, player.location);
    }

    // If the player is not in creative mode, remove one item from their inventory
    if (player.getGameMode() !== GameMode.Creative) {
      removeItemFromInventory(player, placeBlock.typeId);
    }
  }

  // Method to retrieve block data by its identifier
  static getBlockByIdentifier(identifier: string): MultiPlacementBlock | undefined {
    return MultiPlacementBlock.blocks.find((block) => block.config.id === identifier); // Return block data if found
  }
}
