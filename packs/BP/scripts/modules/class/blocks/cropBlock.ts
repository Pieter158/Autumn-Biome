import {
  Block,
  BlockComponentPlayerInteractEvent,
  BlockComponentRandomTickEvent,
  EquipmentSlot,
  GameMode,
  ItemStack,
  Player,
  PlayerInteractWithBlockAfterEvent,
  PlayerInteractWithBlockBeforeEvent,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";
import {
  addItemToInventory,
  getItemInSlot,
  removeItemFromInventory,
  setItemInSlot,
} from "../../helper/utils";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    crop?: Omit<CropBlockOptions, "id">;
  }
}

export interface CropBlockOptions {
  id: string; // The block's unique identifier
  states: number; // The total number of growth states in ([NAMESPACE]:grow_state)
  growthRateMultiplier: number; // The rate at which the crop grows
  fertilizer: string | string[]; // The item(s) that can fertilize the crop
  interact?: InteractOption[]; // Interaction options for harvesting or progressing crop states
  syncWithAdjacent?: boolean; // If a block is a double block: Whether adjacent blocks' growth states should sync with this block
  growEffects?: {
    sounds?: string[]; // Sound effects to play on growth
    particles?: string[]; // Particle effects to spawn on growth
  };
}

interface InteractOption {
  triggerState: number; // The growth state at which the interaction is triggered
  item?: "hand" | "all" | string | ("hand" | "all" | string)[]; // The item required to trigger the interaction
  lootTable?: string; // Loot table used to spawn drops during interaction
  nextState?: number; // The next growth state after interaction
  syncWithAdjacent?: boolean; // Whether to sync growth states with adjacent blocks
  transformItem?: string; // Transform the held item to this item
  effects?: {
    sound?: string; // Sound effect to play on interaction
    particle?: string; // Particle effect to spawn on interaction
  };
}

// Crop class defines crop blocks that have multiple growth states and can be interacted with using specific items or fertilizers.
export class CropBlock {
  private static readonly blocks: CropBlock[] = [];

  // Constructor to initialize a Crop with its properties
  constructor(public readonly config: CropBlockOptions) {}

  static registerBehavior(config: {
    id: string;
    states: number;
    growthRateMultiplier: number;
    fertilizer: string | string[];
    interact?: InteractOption[];
    syncWithAdjacent?: boolean;
  }): void {
    const crop = new CropBlock(config);
    CropBlock.blocks.push(crop);
  }

  // Method to initialize the crop system and register the custom block component
  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(
        `${namespace}:crop_grow`,
        {
          onRandomTick: CropBlock.handleRandomTick, // Handles random growth ticks
          //onPlayerInteract: Crop.handlePlayerInteract, // Handles player interactions (fertilization, harvesting)
        }
      );
    });

    world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
      if (event.isFirstEvent) {
        CropBlock.handlePlayerInteract(event);
      }
    });
  }

  // Method to find a crop by its identifier (block ID)
  static getCropByIdentifier(identifier: string): CropBlock | undefined {
    return CropBlock.blocks.find((crop) => crop.config.id === identifier);
  }

  // Handle crop growth on random tick
  private static handleRandomTick(event: BlockComponentRandomTickEvent) {
    const crop = CropBlock.getCropByIdentifier(event.block.typeId);
    if (crop) {
      CropBlock.growCrop(event, crop); // Apply growth logic for the crop
    }
  }

  // Handle player interaction (e.g., fertilizer use or harvesting)
  private static handlePlayerInteract(
    event: PlayerInteractWithBlockBeforeEvent
  ) {
    const crop = CropBlock.getCropByIdentifier(event.block.typeId);
    if (crop) {
      const wasInteracted = CropBlock.interactWithCrop(event, crop); // Check if the player interacted with the crop
      if (!wasInteracted) {
        CropBlock.fertilizeCrop(event, crop); // If no interaction occurred, try to fertilize the crop
      }
    }
  }

  // Method to grow the crop by incrementing its growth state
  private static growCrop(
    event: BlockComponentRandomTickEvent,
    crop: CropBlock
  ) {
    const block = event.block;
    const state = block.permutation.getState(`${namespace}:grow_state`); // Get the current growth state
    if (
      state === undefined ||
      typeof state !== "number" ||
      state >= crop.config.states
    )
      return;

    // Increase the growth state based on the growth rate multiplier
    if (Math.random() < crop.config.growthRateMultiplier) {
      CropBlock.updateGrowState(
        block,
        state + 1,
        crop.config.syncWithAdjacent,
        crop.config.growEffects
      );
    }
  }

  // Method to fertilize the crop using specific items
  private static fertilizeCrop(
    event: PlayerInteractWithBlockBeforeEvent,
    crop: CropBlock
  ) {
    const block = event.block;
    const player = event.player;
    if (!player) return;

    const item = getItemInSlot(player, EquipmentSlot.Mainhand); // Get the item in the player's hand
    const state = block.permutation.getState(`${namespace}:grow_state`); // Get the current growth state

    const isValidFertilizer = Array.isArray(crop.config.fertilizer)
      ? crop.config.fertilizer.includes(item?.typeId ?? "")
      : crop.config.fertilizer === item?.typeId;

    if (!isValidFertilizer || state === undefined || typeof state !== "number")
      return;

    if (player.getGameMode() === GameMode.Creative) {
      CropBlock.instantGrow(block, crop); // Instantly grow the crop in creative mode
    } else {
      CropBlock.advanceGrowth(block, state, crop, player, item); // Otherwise, advance growth normally
    }
  }

  // Instantly grow the crop to its final state
  private static instantGrow(block: Block, crop: CropBlock) {
    CropBlock.updateGrowState(
      block,
      crop.config.states,
      crop.config.syncWithAdjacent,
      crop.config.growEffects
    );
    system.runTimeout(() => {
      block.dimension.spawnParticle(
        "minecraft:crop_growth_emitter",
        block.center()
      );
      block.dimension.playSound("item.bone_meal.use", block.center());
    }, 1);
  }

  // Advance the crop's growth state and remove the fertilizer item from the player's inventory
  private static advanceGrowth(
    block: Block,
    state: number,
    crop: CropBlock,
    player: Player,
    item: any
  ) {
    if (state < crop.config.states) {
      system.runTimeout(() => {
        block.dimension.spawnParticle(
          "minecraft:crop_growth_emitter",
          block.center()
        );
        block.dimension.playSound("item.bone_meal.use", block.center());
        CropBlock.updateGrowState(
          block,
          state + 1,
          crop.config.syncWithAdjacent,
          crop.config.growEffects
        ); // Update the growth state
      }, 1);

      if (player.getGameMode() !== GameMode.Creative) {
        system.runTimeout(() => {
          removeItemFromInventory(player, item!.typeId); // Remove the item if not in creative mode
        }, 1);
      }
    }
  }

  // Handle interaction with the crop (harvesting or other interactions)
  private static interactWithCrop(
    event: PlayerInteractWithBlockBeforeEvent,
    crop: CropBlock
  ): boolean {
    const block = event.block;
    const state = block.permutation.getState(`${namespace}:grow_state`);

    if (
      !crop.config.interact ||
      state === undefined ||
      typeof state !== "number"
    )
      return false;

    const interactOption = crop.config.interact.find(
      (option) => option.triggerState === state
    ); // Find matching interaction
    if (!interactOption || !event.player) return false;

    const playerItem = getItemInSlot(event.player, EquipmentSlot.Mainhand); // Get player's held item
    const items = Array.isArray(interactOption.item)
      ? interactOption.item
      : [interactOption.item];
    const correctItem =
      items.includes("all") ||
      (items.includes("hand") && !playerItem) ||
      items.includes(playerItem?.typeId ?? "");

    if (!correctItem) return false; // Exit if the player isn't using the correct item

    // Perform the interaction (e.g., harvesting)
    CropBlock.performInteraction(block, interactOption, event.player);
    CropBlock.interactWithAdjacentBlocks(event, crop, interactOption);

    return true;
  }

  // Method to perform the interaction, such as changing the growth state or spawning loot
  private static performInteraction(
    block: Block,
    interactOption: InteractOption,
    player?: Player
  ) {
    const nextState = interactOption.nextState ?? 0; // Default to state 0 if nextState is not defined
    CropBlock.updateGrowState(
      block,
      nextState,
      interactOption.syncWithAdjacent && nextState < 5
    );

    system.runTimeout(() => {
      if (interactOption.lootTable) {
        block.dimension.runCommand(
          `loot spawn ${block.center().x} ${block.center().y} ${
            block.center().z
          } loot "${interactOption.lootTable}"`
        );
      }

      if (interactOption.transformItem && player) {
        const item = getItemInSlot(player, EquipmentSlot.Mainhand);

        if (player.getGameMode() !== GameMode.Creative) {
          if (item) {
            // If player has exactly 1 item, replace it in the same slot
            if (item.amount === 1) {
              setItemInSlot(
                player,
                EquipmentSlot.Mainhand,
                new ItemStack(interactOption.transformItem)
              );
            } else {
              // If player has more than 1 item, decrease amount and add transform item to inventory
              removeItemFromInventory(player, item.typeId);
              addItemToInventory(
                player,
                new ItemStack(interactOption.transformItem)
              );
            }
          } else {
            // If no item in hand, just add the transform item to the main hand
            setItemInSlot(
              player,
              EquipmentSlot.Mainhand,
              new ItemStack(interactOption.transformItem)
            );
          }
        } else {
          // In creative mode, just add the transform item to inventory (don't consume original)
          if (!item) {
            setItemInSlot(
              player,
              EquipmentSlot.Mainhand,
              new ItemStack(interactOption.transformItem)
            );
          } else {
            addItemToInventory(
              player,
              new ItemStack(interactOption.transformItem)
            );
          }
        }
      }

      if (interactOption.effects?.sound) {
        block.dimension.playSound(interactOption.effects.sound, block.center());
      }
      if (interactOption.effects?.particle) {
        block.dimension.spawnParticle(
          interactOption.effects.particle,
          block.center()
        );
      }
    }, 1);
  }

  // Update the crop's growth state and sync with adjacent blocks if required
  private static updateGrowState(
    block: Block,
    newState: number,
    syncWithAdjacent: boolean = false,
    effects?: { sounds?: string[]; particles?: string[] }
  ) {
    system.runTimeout(() => {
      block.setPermutation(
        block.permutation.withState(`${namespace}:grow_state`, newState)
      );
      if (effects) {
        if (effects.sounds) {
          effects.sounds.forEach((sound) => {
            block.dimension.playSound(sound, block.center());
          });
        }
        if (effects.particles) {
          effects.particles.forEach((particle) => {
            block.dimension.spawnParticle(particle, block.center());
          });
        }
      }
    }, 1);

    if (syncWithAdjacent) {
      CropBlock.syncWithAdjacentBlocks(block, newState); // Sync growth state with adjacent blocks
    }
  }

  // Sync the crop's growth state with adjacent blocks (above and below)
  private static syncWithAdjacentBlocks(block: Block, newState: number) {
    const adjacentBlocks = [block.below(), block.above()]; // Check blocks above and below

    adjacentBlocks.forEach((adjacentBlock) => {
      if (adjacentBlock) {
        const adjacentState = adjacentBlock.permutation.getState(
          `${namespace}:grow_state`
        );
        if (
          adjacentState !== undefined &&
          typeof adjacentState === "number" &&
          adjacentState < newState
        ) {
          system.runTimeout(() => {
            adjacentBlock.setPermutation(
              adjacentBlock.permutation.withState(
                `${namespace}:grow_state`,
                newState
              )
            );
          }, 1);
        }
      }
    });
  }

  // Sync interaction behavior with adjacent blocks
  private static interactWithAdjacentBlocks(
    event: PlayerInteractWithBlockBeforeEvent,
    crop: CropBlock,
    interactOption: InteractOption
  ) {
    if (!interactOption.syncWithAdjacent) return;

    const adjacentBlocks = [event.block.below(), event.block.above()]; // Check adjacent blocks

    adjacentBlocks.forEach((adjacentBlock) => {
      if (adjacentBlock && adjacentBlock.typeId === crop.config.id) {
        const adjacentState = adjacentBlock.permutation.getState(
          `${namespace}:grow_state`
        );
        if (adjacentState === interactOption.triggerState) {
          CropBlock.performInteraction(
            adjacentBlock,
            interactOption,
            event.player
          ); // Perform the same interaction on adjacent block
        }
      }
    });
  }
}
