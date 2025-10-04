import {
  Block,
  BlockComponentPlayerInteractEvent,
  BlockPermutation,
  EquipmentSlot,
  ItemStack,
  Player,
  PlayerInteractWithBlockBeforeEvent,
  system,
  world,
} from "@minecraft/server";
import {
  addItemToInventory,
  decreaseItemAmountInHand,
  filterItem,
  getItemInSlot,
  isSneaking,
  ItemFilter,
  setItemInSlot,
} from "../../helper/utils";
import { BlockState } from "../../blockModule";
import { namespace } from "../../../config/_config";
import { excludeEntities } from "../../helper/entityTypes";

// Warning, this code is not suitable for touch controls

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    transform?: Omit<TransformBlockOptions, "id">;
  }
}

export interface TransformBlockOptions {
  id: string;
  transforms: BlockTransformOptions[];
}

export interface BlockTransformOptions {
  states?: BlockState[];
  face?: string | string[]; // Allow single face or multiple faces
  transformTo: {
    id?: string; // Made optional
    states?: BlockState[];
  };
  cancelOnSneak?: boolean; // Whether to cancel the event if the player is sneaking
  item?: string | "hand" | "all" | string[] | ItemFilter; // The item to use for transformation, optional
  sound?: string; // Optional sound to play during transformation
  playSoundOnEachBlock?: boolean; // Whether to play sound on every transformed block (default: false)
  particle?: string; // Optional particle to spawn during transformation
  receiveItem?: string;
  takeItem?: boolean; // Default to false
  transformItem?: string;
  adjecentFace?: boolean; // Optional property to check for adjacent faces
  adjecentUpdate?: "above" | "below" | "vertical"; // Optional property to check for adjacent blocks
  entityCheck?: boolean; // Optional property to check if the block is an entity block
  function?: (player: Player, block: Block) => void;
}

export class TransformBlock {
  private static readonly blocks: TransformBlock[] = [];
  // Track recent successful transformations to prevent block placement
  private static recentTransformations = new Set<string>();
  // Track last interaction time for each player-block combination
  private static lastInteractionTimes = new Map<string, number>();

  constructor(public readonly config: TransformBlockOptions) {}

  static registerBehavior(config: TransformBlockOptions): void {
    const block = new TransformBlock(config);
    this.blocks.push(block);
  }

  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(
        `${namespace}:transform_block`,
        {
          beforeOnPlayerPlace: (event) => {
            // Check if this player just performed a transformation at this location
            const playerLocationKey = `${event.player?.id}_${event.block.location.x}_${event.block.location.y}_${event.block.location.z}`;

            if (TransformBlock.recentTransformations.has(playerLocationKey)) {
              event.cancel = true;
              // Remove the key so it doesn't persist
              TransformBlock.recentTransformations.delete(playerLocationKey);
            }
          },
        }
      );
    });

    world.beforeEvents.playerInteractWithBlock.subscribe((event) => {
      const { block, player } = event;
      if (!block || !player) return;

      // Create a unique key for this player-block interaction
      const interactionKey = `${player.id}_${block.location.x}_${block.location.y}_${block.location.z}`;
      const currentTime = system.currentTick;
      const lastTime = TransformBlock.lastInteractionTimes.get(interactionKey);

      // Only process if enough time has passed (10 ticks = 0.5 seconds)
      if (!lastTime || currentTime - lastTime >= 5) {
        TransformBlock.lastInteractionTimes.set(interactionKey, currentTime);
        TransformBlock.transformBlock(event);
      } 
    });
  }

  static applyTransform(
    option: TransformBlockOptions["transforms"][0],
    block: Block,
    player: Player,
    decreaseItem: boolean,
    itemRemoved: { value: boolean },
    isOriginalBlock: boolean = false
  ): void {
    // Start with the new block permutation if an ID is specified, otherwise use the current block's ID
    let newPermutation = BlockPermutation.resolve(
      option.transformTo.id || block.typeId
    );

    if (option.entityCheck == true) {
      const entities = block.dimension.getEntitiesAtBlockLocation(
        block.location
      );
      if (entities.length > 0) {
        // Check if all entities are in the excludeEntities list
        const nonExcludedEntities = entities.filter(
          (entity) => !excludeEntities.includes(entity.typeId)
        );

        // Only return (cancel transformation) if there are non-excluded entities
        if (nonExcludedEntities.length > 0) {
          return;
        }
      }
    }

    // If we're transforming to a different block type, we need to check which states are compatible
    if (option.transformTo.id) {
      // Get all existing states from the current block
      const existingStates = block.permutation.getAllStates();

      // Get all possible states for the new block type
      const newBlockStates = Object.keys(newPermutation.getAllStates());

      // Transfer compatible states that exist in both block types
      for (const [stateKey, stateValue] of Object.entries(existingStates)) {
        if (newBlockStates.includes(stateKey)) {
          try {
            // Try to apply this state to the new block
            newPermutation = newPermutation.withState(
              stateKey,
              stateValue as string | number | boolean
            );
          } catch (e) {
            // If this fails, the state might exist but have different valid values
            // Just skip this state
          }
        }
      }
    } else {
      // If we're not changing block type, transfer all existing states
      for (const [stateKey, stateValue] of Object.entries(
        block.permutation.getAllStates()
      )) {
        newPermutation = newPermutation.withState(
          stateKey,
          stateValue as string | number | boolean
        );
      }
    }

    // Apply new states defined in the transform configuration
    if (option.transformTo.states) {
      for (const state of option.transformTo.states) {
        newPermutation = newPermutation.withState(
          state.state,
          state.value as string | boolean | number
        );
      }
    }

    // Set the modified permutation back to the block
    system.runTimeout(() => {
      block.setPermutation(newPermutation);

      const location = {
        x: block.location.x + 0.5,
        y: block.location.y + 0.5,
        z: block.location.z + 0.5,
      };

      // Play sound only if:
      // 1. A sound is specified AND
      // 2. Either this is the original interacted block OR playSoundOnEachBlock is true
      if (
        option.sound &&
        (isOriginalBlock || option.playSoundOnEachBlock === true)
      ) {
        block.dimension.playSound(option.sound, location);
      }

      // Spawn the particle if specified
      if (option.particle) {
        block.dimension.spawnParticle(option.particle, location);
      }

      // Decrease item amount only if specified and not already removed
      if (
        decreaseItem &&
        !itemRemoved.value &&
        option.item &&
        option.item !== "hand" &&
        option.takeItem === true
      ) {
        decreaseItemAmountInHand(player, 1, true);
        itemRemoved.value = true; // Mark the item as removed
      }

      if (option.transformItem) {
        const item = getItemInSlot(player, EquipmentSlot.Mainhand);
        if (!item) {
          setItemInSlot(
            player,
            EquipmentSlot.Mainhand,
            new ItemStack(option.transformItem)
          );
        } else {
          addItemToInventory(player, new ItemStack(option.transformItem));
        }
      }

      if (option.receiveItem) {
        const item = new ItemStack(option.receiveItem, 1);
        addItemToInventory(player, item); // Add the item to the player's inventory
      }
    });
  }

  private static isItemValid(
    option: TransformBlockOptions["transforms"][0],
    playerItem?: string,
    player?: Player
  ): boolean {
    // Check if we should cancel when player is sneaking
    if (
      option.cancelOnSneak === true &&
      isSneaking(player!) &&
      playerItem !== undefined
    ) {
      return false;
    }

    // If no items option specified, any item is valid
    if (option.item === undefined) {
      return true;
    }

    // If option.item is "hand", player must have an empty hand
    if (option.item === "hand") {
      return playerItem === undefined;
    }

    // If option.item is "all", any item or empty hand is valid
    if (option.item === "all") {
      return true;
    }

    // If ItemFilter is provided, use it for advanced filtering
    if (typeof option.item === "object" && !Array.isArray(option.item)) {
      if (!player) return false; // No player means no item to check
      const item = getItemInSlot(player, EquipmentSlot.Mainhand);
      // If there's no item but we need one for filtering
      if (!item) return false;
      return filterItem(item, option.item);
    }

    // Handle array of items
    if (Array.isArray(option.item)) {
      // If player has no item, check if empty hand is allowed
      if (playerItem === undefined) {
        return option.item.includes("hand");
      }
      // Check if player's item is in the allowed item array
      return option.item.some((item) => item === playerItem);
    }

    // Handle single item string
    // If player has no item but option requires one
    if (playerItem === undefined) {
      return false;
    }

    // Simple check for single item string
    return option.item === playerItem;
  }

  private static areStatesValid(
    option: TransformBlockOptions["transforms"][0],
    block: Block
  ): boolean {
    if (!option.states) return true; // No states to validate
    return !option.states.some((stateCondition) => {
      const currentStateValue = block.permutation.getState(
        stateCondition.state
      );
      if (currentStateValue === undefined) return true; // Mismatch if the state is undefined
      if (Array.isArray(stateCondition.value)) {
        return !stateCondition.value
          .filter(
            (v): v is string | number =>
              typeof v === "string" || typeof v === "number"
          )
          .includes(currentStateValue as string | number); // Mismatch if none of the values match
      }
      return currentStateValue !== stateCondition.value; // Direct mismatch
    });
  }

  static checkAdjacentBlocks(
    block: Block,
    blockFace: string,
    player: Player,
    itemRemoved: { value: boolean }
  ): boolean {
    // This is now handled by checkAllAdjacentBlocks, but kept for backwards compatibility
    return this.checkAllAdjacentBlocks(block, blockFace, player, itemRemoved);
  }

  static checkAllAdjacentBlocks(
    block: Block,
    blockFace: string,
    player: Player,
    itemRemoved: { value: boolean }
  ): boolean {
    if (!blockFace) return false;

    const verticalHalf = block.permutation.getState("minecraft:vertical_half");
    if (verticalHalf) {
      if (verticalHalf === "top" && blockFace === "Down") return false;
      if (verticalHalf === "bottom" && blockFace === "Up") return false;
    }

    // When clicking on the North side of a block, we need to check the block to the north
    const faceToDirectionMap: Record<string, () => Block | undefined> = {
      north: () => block.north(), // Check the north block when clicking north face
      south: () => block.south(), // Check the south block when clicking south face
      east: () => block.east(), // Check the east block when clicking east face
      west: () => block.west(), // Check the west block when clicking west face
      up: () => block.above(), // Check the block above when clicking top face
      down: () => block.below(), // Check the block below when clicking bottom face
    };

    // Map blockFace to the opposite face (the face of the adjacent block we're interacting with)
    const faceMapping: Record<string, string> = {
      north: "south", // When clicking north face, we're interacting with the south face of the north block
      south: "north", // When clicking south face, we're interacting with the north face of the south block
      east: "west", // When clicking east face, we're interacting with the west face of the east block
      west: "east", // When clicking west face, we're interacting with the east face of the west block
      up: "down", // When clicking top face, we're interacting with the bottom face of the block above
      down: "up", // When clicking bottom face, we're interacting with the top face of the block below
    };

    // Get the adjacent block in the direction of the blockFace
    const getAdjacent = faceToDirectionMap[blockFace.toLowerCase()];
    if (!getAdjacent) return false;

    try {
      const adjacentBlock = getAdjacent();
      if (!adjacentBlock) return false;

      // The face on the adjacent block we're interacting with
      const adjacentFace = faceMapping[blockFace.toLowerCase()];
      if (!adjacentFace) return false;

      const transformBlock = TransformBlock.getBlockByIdentifier(
        adjacentBlock.typeId
      );
      if (!transformBlock) return false;

      const playerItem = getItemInSlot(player, EquipmentSlot.Mainhand)?.typeId;

      let transformed = false;

      for (const option of transformBlock.config.transforms) {
        // Skip if adjecentFace isn't enabled
        if (!option.adjecentFace) continue;

        // Skip if item doesn't match
        if (!TransformBlock.isItemValid(option, playerItem, player)) continue;

        // Skip if states don't match
        if (!TransformBlock.areStatesValid(option, adjacentBlock)) continue;

        // adjecentFace has nothing to do with face constraints
        // When adjecentFace is true, we ignore face constraints completely
        // Face constraints are only for direct block interactions, not adjacent interactions
        TransformBlock.applyTransform(
          option,
          adjacentBlock,
          player,
          true,
          itemRemoved,
          true
        );
        transformed = true;
      }

      return transformed;
    } catch (error) {
      // Silently handle any errors
      return false;
    }
  }

  static transformBlock(event: PlayerInteractWithBlockBeforeEvent) {
    const { block, player } = event;
    if (!block || !player) return;

    const itemRemoved = { value: false }; // Track whether the item has been removed

    const face = event.blockFace?.toLowerCase(); // Decapitalize the face value

    // Check if the clicked block is a transform block
    const transformBlock = TransformBlock.getBlockByIdentifier(block.typeId);

    // First check if any adjacent block should be transformed regardless of clicked block type
    const adjacentTransformed = TransformBlock.checkAllAdjacentBlocks(
      block,
      event.blockFace,
      player,
      itemRemoved
    );

    // If we transformed adjacent blocks and the clicked block isn't a transformable block, cancel event and return
    if (adjacentTransformed && !transformBlock) {
      // Mark this location as having a recent transformation to prevent block placement
      const playerLocationKey = `${player.id}_${block.location.x}_${block.location.y}_${block.location.z}`;
      TransformBlock.recentTransformations.add(playerLocationKey);

      // Clean up the transformation record after a short delay
      system.runTimeout(() => {
        TransformBlock.recentTransformations.delete(playerLocationKey);
      }, 3); // 3 ticks should be enough

      event.cancel = true;
      return;
    }

    // If the clicked block isn't a transform block and no adjacent blocks were transformed, just return
    if (!transformBlock) return;

    // Now handle the clicked block itself if it's a transform block
    let matched = false; // Track if any transformation matches

    for (const option of transformBlock.config.transforms) {
      if (
        !TransformBlock.isItemValid(
          option,
          getItemInSlot(player, EquipmentSlot.Mainhand)?.typeId,
          player
        )
      )
        continue;
      if (!TransformBlock.areStatesValid(option, block)) continue;

      // Check if the face matches the required face(s), if specified
      if (option.face) {
        const faces = Array.isArray(option.face)
          ? option.face.map((f) => f.toLowerCase())
          : [option.face.toLowerCase()];
        if (!faces.includes(face)) continue; // Skip if the face doesn't match
      }

      matched = true; // Mark as matched if a transformation is valid

      system.runTimeout(() => {
        if (option.function) {
          option.function(player, block);
        }
      }, 1);

      // Handle vertical update for the directly interacted block
      if (option.adjecentUpdate === "vertical") {
        system.runTimeout(() => {
          if (option.sound && option.playSoundOnEachBlock !== true) {
            const location = {
              x: block.location.x + 0.5,
              y: block.location.y + 0.5,
              z: block.location.z + 0.5,
            };
            block.dimension.playSound(option.sound, location);
          }
        }, 1);

        // Only update vertical blocks and not the clicked block itself
        TransformBlock.updateVerticalBlocks(block, option, player, itemRemoved);
        continue; // Skip individual block transform as updateVerticalBlocks handles it
      }

      // Handle adjecentUpdate property
      if (
        option.adjecentUpdate === "above" ||
        option.adjecentUpdate === "below"
      ) {
        const targetBlock =
          option.adjecentUpdate === "above" ? block.above() : block.below();
        if (targetBlock && targetBlock.typeId === block.typeId) {
          TransformBlock.applyTransform(
            option,
            targetBlock,
            player,
            true,
            itemRemoved,
            false
          );
          matched = true;
        }
      }

      // Regular single-block transform - this is the original interacted block
      TransformBlock.applyTransform(
        option,
        block,
        player,
        !adjacentTransformed,
        itemRemoved,
        true
      );
    }

    if (matched) {
      // Mark this location as having a recent transformation to prevent block placement
      const playerLocationKey = `${player.id}_${block.location.x}_${block.location.y}_${block.location.z}`;
      TransformBlock.recentTransformations.add(playerLocationKey);

      // Clean up the transformation record after a short delay
      system.runTimeout(() => {
        TransformBlock.recentTransformations.delete(playerLocationKey);
      }, 3); // 3 ticks should be enough

      event.cancel = true; // Cancel the event if a transformation matched
    }
  }

  /**
   * Updates all blocks vertically (above and below) that match the origin block
   */
  static updateVerticalBlocks(
    originBlock: Block,
    option: TransformBlockOptions["transforms"][0],
    player: Player,
    itemRemoved: { value: boolean }
  ): boolean {
    const blockTypeId = originBlock.typeId;
    // Store ALL the original block's state values, not just the ones in option.states
    const originalBlockStates = originBlock.permutation.getAllStates();

    // Helper function to create coordinate key
    const getCoordKey = (block: Block) =>
      `${block.location.x},${block.location.y},${block.location.z}`;

    // Helper function to check if block states match the original block for the states we care about
    const doStatesMatch = (block: Block): boolean => {
      // If option.states is defined, only check those specific states
      if (option.states && option.states.length > 0) {
        for (const stateCondition of option.states) {
          const originalValue = originalBlockStates[stateCondition.state];
          const blockValue = block.permutation.getState(stateCondition.state);

          if (originalValue !== blockValue) {
            return false;
          }
        }
        return true;
      }

      // If no specific states are defined, consider all blocks of same type as matching
      return true;
    };

    // Start the batched vertical update process
    this.startBatchedVerticalUpdate(
      originBlock,
      option,
      player,
      itemRemoved,
      blockTypeId,
      originalBlockStates,
      doStatesMatch
    );

    // Return true to indicate that transformation has started
    // (actual transformations will happen over multiple ticks)
    return true;
  }

  /**
   * Processes vertical blocks updates in batches with tick delays
   */
  private static startBatchedVerticalUpdate(
    originBlock: Block,
    option: TransformBlockOptions["transforms"][0],
    player: Player,
    itemRemoved: { value: boolean },
    blockTypeId: string,
    originalBlockStates: Record<string, any>,
    doStatesMatch: (block: Block) => boolean
  ): void {
    const maxBlocks = 100; // Maximum number of blocks to process
    const batchSize = 5; // Number of blocks to process per tick
    const dimension = originBlock.dimension;

    // Use a Set of string coordinates to avoid processing the same block twice
    const visited = new Set<string>();

    // Helper function to create coordinate key
    const getCoordKey = (block: Block) =>
      `${block.location.x},${block.location.y},${block.location.z}`;

    // Add origin block to visited set
    visited.add(getCoordKey(originBlock));

    // Queue for blocks to be processed
    const queue: { x: number; y: number; z: number }[] = [
      {
        x: originBlock.location.x,
        y: originBlock.location.y,
        z: originBlock.location.z,
      },
    ];

    let processedBlocks = 0;

    // Function to process a batch of blocks
    const processBatch = () => {
      if (queue.length === 0 || processedBlocks >= maxBlocks) return;

      const currentBatchSize = Math.min(
        batchSize,
        queue.length,
        maxBlocks - processedBlocks
      );
      const batch = queue.splice(0, currentBatchSize);

      for (const coords of batch) {
        try {
          const block = dimension.getBlock(coords);
          if (!block || block.typeId !== blockTypeId || !doStatesMatch(block))
            continue;

          // Apply transformation to this block (not the original block)
          TransformBlock.applyTransform(
            option,
            block,
            player,
            true,
            itemRemoved,
            false
          );
          processedBlocks++;

          // Check block above
          try {
            const aboveBlock = block.above();
            if (aboveBlock) {
              // Add null check
              const aboveKey = getCoordKey(aboveBlock);
              if (
                !visited.has(aboveKey) &&
                aboveBlock.typeId === blockTypeId &&
                doStatesMatch(aboveBlock)
              ) {
                visited.add(aboveKey);
                queue.push({
                  x: aboveBlock.location.x,
                  y: aboveBlock.location.y,
                  z: aboveBlock.location.z,
                });
              }
            }
          } catch {
            // Silently handle any errors (like out-of-world coordinates)
          }

          // Check block below
          try {
            const belowBlock = block.below();
            if (belowBlock) {
              // Add null check
              const belowKey = getCoordKey(belowBlock);
              if (
                !visited.has(belowKey) &&
                belowBlock.typeId === blockTypeId &&
                doStatesMatch(belowBlock)
              ) {
                visited.add(belowKey);
                queue.push({
                  x: belowBlock.location.x,
                  y: belowBlock.location.y,
                  z: belowBlock.location.z,
                });
              }
            }
          } catch {
            // Silently handle any errors (like out-of-world coordinates)
          }
        } catch (error) {
          // Silently handle errors for individual blocks
        }
      }

      // Schedule next batch if there are more blocks to process
      if (queue.length > 0 && processedBlocks < maxBlocks) {
        system.runTimeout(processBatch, 1); // Process next batch in the next tick
      }
    };

    // Start processing the first batch
    processBatch();
  }

  static getBlockByIdentifier(identifier: string): TransformBlock | undefined {
    return TransformBlock.blocks.find(
      (block) => block.config.id === identifier
    );
  }
}
