import {
  Block,
  BlockComponentPlayerBreakEvent,
  BlockComponentPlayerInteractEvent,
  Entity,
  EntityInventoryComponent,
  ItemStack,
  Structure,
  StructureSaveMode,
  system,
  Vector3,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";
import {
  dropInventory,
  loadInventory,
  saveInventory,
} from "../../helper/utils";
import { bundleTypes } from "../../helper/blockTypes";

export class StorageBlock {
  // Method to initialize custom components and event handling for dripstone blocks
  static initialize() {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(
        `${namespace}:storage`,
        {
          // Bind the static method to the class to maintain proper 'this' context
          onPlayerInteract: (e) => StorageBlock.onPlayerInteract(e),
          onPlayerBreak: (e) => StorageBlock.onPlayerBreak(e),
        }
      );
    });

    world.afterEvents.entityLoad.subscribe((event) => {
      if (event.entity.typeId === `${namespace}:storage`) {
        event.entity.triggerEvent("minecraft:entity_spawned");
      }
    });

    system.afterEvents.scriptEventReceive.subscribe((event) => {
      if (event.id === "[NAMESPACE]:save") {
        const source = event.sourceEntity as Entity;
        const block = source.dimension.getBlock(source.location);
        if (!block) return;
        const location = {
          x: block.location.x + 0.5,
          y: block.location.y,
          z: block.location.z + 0.5,
        };
        source.teleport(location);
        const inventoryId = StorageBlock.getInventoryId(block);
        saveInventory(source as Entity, inventoryId);

        const structure = world.structureManager.get(
          `${namespace}:${inventoryId}`
        ) as Structure;
        if (structure) {
          world.structureManager.delete(`${namespace}:${inventoryId}`);
        }
        world.structureManager.createFromWorld(
          `${namespace}:${inventoryId}`,
          block.dimension,
          block.location,
          block.location,
          {
            includeBlocks: false,
            includeEntities: true,
            saveMode: StructureSaveMode.World,
          }
        );

        const cardinalDirection = block.permutation.getState(
          "minecraft:cardinal_direction"
        ) as string;

        const leftBlock = StorageBlock.validDirections(
          block,
          cardinalDirection,
          "left"
        )!;
        const rightBlock = StorageBlock.validDirections(
          block,
          cardinalDirection,
          "right"
        )!;
        const upBlock = block.above()!;
        const downBlock = block.below()!;

        // Block above the current one
        if (block) {
          if (block.permutation.getState(`${namespace}:connect`) === "bottom") {
            if (
              upBlock.permutation.getState(`${namespace}:storage_open`) === true
            ) {
              upBlock.setPermutation(
                upBlock.permutation.withState(
                  `${namespace}:storage_open`,
                  false
                )
              );
            }
          }
          if (block.permutation.getState(`${namespace}:connect`) === "top") {
            if (
              downBlock.permutation.getState(`${namespace}:storage_open`) ===
              true
            ) {
              downBlock.setPermutation(
                downBlock.permutation.withState(
                  `${namespace}:storage_open`,
                  false
                )
              );
            }
          }
          if (block.permutation.getState(`${namespace}:connect`) === "left") {
            if (
              rightBlock.permutation.getState(`${namespace}:storage_open`) ===
              true
            ) {
              rightBlock.setPermutation(
                rightBlock.permutation.withState(
                  `${namespace}:storage_open`,
                  false
                )
              );
            }
          }
          if (block.permutation.getState(`${namespace}:connect`) === "right") {
            if (
              leftBlock.permutation.getState(`${namespace}:storage_open`) ===
              true
            ) {
              leftBlock.setPermutation(
                leftBlock.permutation.withState(
                  `${namespace}:storage_open`,
                  false
                )
              );
            }
          }
          block.setPermutation(
            block.permutation.withState(`${namespace}:storage_open`, false)
          );
          block.dimension.playSound("close.cherry_wood_door", block.center());
        }
      }
    });
  }

  /**
   * Gets a dimension-specific identifier for the block's inventory
   * @param block The block to get the inventory ID for
   * @returns A string identifier that includes dimension information
   */
  static getInventoryId(block: Block): string {
    const location = {
      x: block.location.x + 0.5,
      y: block.location.y,
      z: block.location.z + 0.5,
    };

    // Get dimension identifier
    let dimensionId = "unknown";
    if (block.dimension.id === "overworld") {
      dimensionId = "overworld";
    } else if (block.dimension.id === "nether") {
      dimensionId = "nether";
    } else if (block.dimension.id === "the_end") {
      dimensionId = "end";
    } else {
      // For custom dimensions, use a hash of the dimension ID
      dimensionId = "dim_" + this.hashDimensionId(block.dimension.id);
    }

    return `${dimensionId}_${location.x}_${location.y}_${location.z}`;
  }

  /**
   * Generates a simple hash of dimension ID for storage purposes
   * @param dimensionId The dimension ID to hash
   * @returns A string hash representation of the dimension ID
   */
  private static hashDimensionId(dimensionId: string): string {
    let hash = 0;
    for (let i = 0; i < dimensionId.length; i++) {
      const char = dimensionId.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36); // Convert to base36 for shorter string
  }

  static onPlayerBreak(event: BlockComponentPlayerBreakEvent) {
    const block = event.block;
    const location = {
      x: block.location.x + 0.5,
      y: block.location.y,
      z: block.location.z + 0.5,
    };

    const inventoryId = this.getInventoryId(block);

    const structure = world.structureManager.get(
      `${namespace}:${inventoryId}`
    ) as Structure;

    if (structure) {
      world.structureManager.place(
        `${namespace}:${inventoryId}`,
        block.dimension,
        block.location,
        {
          includeEntities: true,
        }
      );
      system.runTimeout(() => {
        const storage = block.dimension.getEntities({
          location: location,
          type: `${namespace}:storage`,
          closest: 1,
          maxDistance: 0.1,
        })[0] as Entity;

        const inventory = storage.getComponent(
          "inventory"
        ) as EntityInventoryComponent;
        let container = inventory.container;
        if (!container) return;
        let inventorySize = container.size;

        for (let i = 0; i < inventorySize; i++) {
          const item = container.getItem(i) as ItemStack;

          if (item && bundleTypes.includes(item.typeId)) {
            block.dimension.spawnItem(item, location);
          }
        }
        world.structureManager.delete(`${namespace}:${inventoryId}`);
        storage.remove();
      }, 1);
    }
    dropInventory(inventoryId, block.dimension, location);
  }

  static onPlayerInteract(event: BlockComponentPlayerInteractEvent) {
    const block = event.block;
    const location = {
      x: block.location.x + 0.5,
      y: block.location.y,
      z: block.location.z + 0.5,
    };

    const inventoryId = this.getInventoryId(block);

    block.dimension.playSound("open.cherry_wood_door", location);

    this.loadStructure(inventoryId, block, location);

    const cardinalDirection = block.permutation.getState(
      "minecraft:cardinal_direction"
    ) as string;

    const leftBlock = StorageBlock.validDirections(
      block,
      cardinalDirection,
      "left"
    )!;
    const rightBlock = StorageBlock.validDirections(
      block,
      cardinalDirection,
      "right"
    )!;
    const upBlock = block.above()!;
    const downBlock = block.below()!;

    // Block above the current one
    if (block) {
      if (block.permutation.getState(`${namespace}:connect`) === "bottom") {
        const otherLocation = {
          x: upBlock.location.x + 0.5,
          y: upBlock.location.y,
          z: upBlock.location.z + 0.5,
        };
        const otherInventoryId = this.getInventoryId(upBlock);
        this.loadStructure(otherInventoryId, upBlock, otherLocation);
        upBlock.setPermutation(
          upBlock.permutation.withState(`${namespace}:storage_open`, true)
        );
      }
      if (block.permutation.getState(`${namespace}:connect`) === "top") {
        const otherLocation = {
          x: downBlock.location.x + 0.5,
          y: downBlock.location.y,
          z: downBlock.location.z + 0.5,
        };
        const otherInventoryId = this.getInventoryId(downBlock);
        this.loadStructure(otherInventoryId, downBlock, otherLocation);
        downBlock.setPermutation(
          downBlock.permutation.withState(`${namespace}:storage_open`, true)
        );
      }
      if (block.permutation.getState(`${namespace}:connect`) === "left") {
        const otherLocation = {
          x: rightBlock.location.x + 0.5,
          y: rightBlock.location.y,
          z: rightBlock.location.z + 0.5,
        };
        const otherInventoryId = this.getInventoryId(rightBlock);
        this.loadStructure(otherInventoryId, rightBlock, otherLocation);
        rightBlock.setPermutation(
          rightBlock.permutation.withState(`${namespace}:storage_open`, true)
        );
      }
      if (block.permutation.getState(`${namespace}:connect`) === "right") {
        const otherLocation = {
          x: leftBlock.location.x + 0.5,
          y: leftBlock.location.y,
          z: leftBlock.location.z + 0.5,
        };
        const otherInventoryId = this.getInventoryId(leftBlock);
        this.loadStructure(otherInventoryId, leftBlock, otherLocation);
        leftBlock.setPermutation(
          leftBlock.permutation.withState(`${namespace}:storage_open`, true)
        );
      }
      block.setPermutation(
        block.permutation.withState(`${namespace}:storage_open`, true)
      );
    }
  }

  static validDirections(
    block: Block,
    direction: string,
    relativeDirection: string
  ) {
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

  static loadStructure(
    inventoryId: string,
    block: Block,
    location: Vector3,
    nameTag: string = "Storage"
  ) {
    const structure = world.structureManager.get(
      `${namespace}:${inventoryId}`
    ) as Structure;

    let newStorage: Entity;

    if (structure) {
      world.structureManager.place(
        `${namespace}:${inventoryId}`,
        block.dimension,
        block.location,
        {
          includeEntities: true,
        }
      );
      system.runTimeout(() => {
        newStorage = block.dimension.getEntities({
          location: location,
          type: `${namespace}:storage`,
          closest: 1,
          maxDistance: 0.1,
        })[0] as Entity;
      }, 1);
    } else {
      newStorage = block.dimension.spawnEntity(
        `${namespace}:storage`,
        location
      );
      newStorage.nameTag = `Storage`;
    }
  }
}
