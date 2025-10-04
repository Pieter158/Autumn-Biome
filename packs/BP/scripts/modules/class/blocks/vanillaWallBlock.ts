import {
  Block,
  world,
  system,
  PlayerBreakBlockAfterEvent,
  PlayerPlaceBlockAfterEvent,
  PlayerInteractWithBlockAfterEvent,
  BlockComponentOnPlaceEvent,
  BlockComponentPlayerBreakEvent,
  BlockComponentPlayerPlaceBeforeEvent,
  BlockExplodeAfterEvent,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

export class VanillaWallBlock {
  // Custom component identifier (attach this in block JSONs)
  static componentId = `${namespace}:vanilla_wall`;
  static wallSuffix = "is_wall";

  static slimBlocks = [
    { typeId: "minecraft:oak_fence" },
    { typeId: "minecraft:spruce_fence" },
    { typeId: "minecraft:birch_fence" },
    { typeId: "minecraft:jungle_fence" },
    { typeId: "minecraft:acacia_fence" },
    { typeId: "minecraft:dark_oak_fence" },
    { typeId: "minecraft:mangrove_fence" },
    { typeId: "minecraft:cherry_fence" },
    { typeId: "minecraft:bamboo_fence" },
    { typeId: "minecraft:crimson_fence" },
    { typeId: "minecraft:warped_fence" },
    { typeId: "minecraft:nether_brick_fence" },
    {
      typeId: "minecraft:lantern",
      states: { hanging: false },
    },
  ];

  static nonConnectableBlocks = ["minecraft:lantern"];

  static nonSolidBlocks = [
    "minecraft:activator_rail",
    "minecraft:air",
    "minecraft:allium",
    "minecraft:azure_bluet",
    "minecraft:bamboo",
    "minecraft:bamboo_button",
    "minecraft:bamboo_pressure_plate",
    "minecraft:bamboo_sapling",
    "minecraft:bamboo_trapdoor",
    "minecraft:banner",
    "minecraft:beetroot",
    "minecraft:beetroot_seeds",
    "minecraft:blue_orchid",
    "minecraft:bubble_column",
    "minecraft:brown_mushroom",
    "minecraft:carrots",
    "minecraft:carrot",
    "minecraft:cherry_button",
    "minecraft:cherry_pressure_plate",
    "minecraft:cherry_sapling",
    "minecraft:cherry_sign",
    "minecraft:cherry_trapdoor",
    "minecraft:cherry_wall_sign",
    "minecraft:closed_eyeblossom",
    "minecraft:cornflower",
    "minecraft:crimson_button",
    "minecraft:crimson_fungus",
    "minecraft:crimson_pressure_plate",
    "minecraft:crimson_roots",
    "minecraft:crimson_sign",
    "minecraft:crimson_trapdoor",
    "minecraft:crimson_wall_sign",
    "minecraft:dandelion",
    "minecraft:dark_oak_button",
    "minecraft:dark_oak_pressure_plate",
    "minecraft:dark_oak_sapling",
    "minecraft:dark_oak_sign",
    "minecraft:dark_oak_trapdoor",
    "minecraft:dark_oak_wall_sign",
    "minecraft:dead_bush",
    "minecraft:detector_rail",
    "minecraft:end_gateway",
    "minecraft:end_portal",
    "minecraft:end_portal_frame",
    "minecraft:fern",
    "minecraft:fire",
    "minecraft:flower_pot",
    "minecraft:frogspawn",
    "minecraft:glow_berries",
    "minecraft:glow_lichen",
    "minecraft:golden_rail",
    "minecraft:heavy_weighted_pressure_plate",
    "minecraft:hanging_roots",
    "minecraft:hanging_sign",
    "minecraft:kelp",
    "minecraft:large_fern",
    "minecraft:lava",
    "minecraft:lilac",
    "minecraft:lily_of_the_valley",
    "minecraft:lily_pad",
    "minecraft:light_block_0",
    "minecraft:light_block_1",
    "minecraft:light_block_2",
    "minecraft:light_block_3",
    "minecraft:light_block_4",
    "minecraft:light_block_5",
    "minecraft:light_block_6",
    "minecraft:light_block_7",
    "minecraft:light_block_8",
    "minecraft:light_block_9",
    "minecraft:light_block_10",
    "minecraft:light_block_11",
    "minecraft:light_block_12",
    "minecraft:light_block_13",
    "minecraft:light_block_14",
    "minecraft:light_block_15",
    "minecraft:light_weighted_pressure_plate",
    "minecraft:mangrove_button",
    "minecraft:mangrove_leaves",
    "minecraft:mangrove_pressure_plate",
    "minecraft:mangrove_propagule",
    "minecraft:mangrove_roots",
    "minecraft:mangrove_sign",
    "minecraft:mangrove_trapdoor",
    "minecraft:mangrove_wall_sign",
    "minecraft:melon_stem",
    "minecraft:oak_button",
    "minecraft:oak_pressure_plate",
    "minecraft:oak_sapling",
    "minecraft:oak_sign",
    "minecraft:oak_trapdoor",
    "minecraft:oak_wall_sign",
    "minecraft:orange_tulip",
    "minecraft:oxeye_daisy",
    "minecraft:peony",
    "minecraft:pink_petals",
    "minecraft:pink_tulip",
    "minecraft:pitcher_plant",
    "minecraft:polished_blackstone_button",
    "minecraft:polished_blackstone_pressure_plate",
    "minecraft:poppy",
    "minecraft:potatoes",
    "minecraft:potato",
    "minecraft:powder_snow",
    "minecraft:pumpkin_stem",
    "minecraft:rail",
    "minecraft:red_mushroom",
    "minecraft:red_tulip",
    "minecraft:redstone",
    "minecraft:redstone_torch",
    "minecraft:rose_bush",
    "minecraft:sculk_vein",
    "minecraft:seagrass",
    "minecraft:sea_pickle",
    "minecraft:small_amethyst_bud",
    "minecraft:small_dripleaf",
    "minecraft:snow",
    "minecraft:soul_fire",
    "minecraft:soul_torch",
    "minecraft:spruce_button",
    "minecraft:spruce_pressure_plate",
    "minecraft:spruce_sapling",
    "minecraft:spruce_sign",
    "minecraft:spruce_trapdoor",
    "minecraft:spruce_wall_sign",
    "minecraft:spore_blossom",
    "minecraft:stone_button",
    "minecraft:stone_pressure_plate",
    "minecraft:structure_void",
    "minecraft:sugar_cane",
    "minecraft:sunflower",
    "minecraft:sweet_berry_bush",
    "minecraft:tall_grass",
    "minecraft:torch",
    "minecraft:torchflower",
    "minecraft:torchflower_crop",
    "minecraft:tripwire",
    "minecraft:tripwire_hook",
    "minecraft:twisting_vines",
    "minecraft:vine",
    "minecraft:warped_button",
    "minecraft:warped_fungus",
    "minecraft:warped_pressure_plate",
    "minecraft:warped_roots",
    "minecraft:warped_sign",
    "minecraft:warped_trapdoor",
    "minecraft:warped_wall_sign",
    "minecraft:water",
    "minecraft:weeping_vines",
    "minecraft:wheat",
    "minecraft:white_tulip",
    "minecraft:wither_rose",
    "minecraft:bush",
    "minecraft:cactus_flower",
    "minecraft:closed_eyeblossom",
    "minecraft:flower",
    "minecraft:fungus",
    "minecraft:leaf_litter",
    "minecraft:leaves",
    "minecraft:mushroom",
    "minecraft:open_eyeblossom",
    "minecraft:pale_hanging_moss",
    "minecraft:portal",
    "minecraft:pressure_plate",
    "minecraft:reeds",
    "minecraft:short_dry_grass",
    "minecraft:short_grass",
    "minecraft:sign",
    "minecraft:tall_dry_grass",
    "minecraft:tulip",
    "minecraft:wildflowers",
    "minecraft:wooden_button",
    "minecraft:wooden_pressure_plate",
    "minecraft:web",
  ];

  static initialize(): void {
    // Register custom component for wall blocks (similar pattern to WallConnectBlock)
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(this.componentId, {
        beforeOnPlayerPlace: (e) => this.handleBeforePlacement(e)
      });
    });

    // Global listeners to update nearby walls when ANY block changes (needed so walls react to neighbors)
    world.afterEvents.playerBreakBlock.subscribe((event) => this.handlePlayerBreakBlock(event));
    world.afterEvents.playerPlaceBlock.subscribe((event) => this.handlePlayerPlaceBlock(event));
    world.afterEvents.blockExplode.subscribe((event: BlockExplodeAfterEvent) => {
      try {
        this.updateWallsAround(event.block);
      } catch {}
    });
  }

  // Component lifecycle handlers
  private static handleBeforePlacement(event: BlockComponentPlayerPlaceBeforeEvent): void {
    try {
      const perm = event.permutationToPlace;
      // Resolve a state name considering namespaced custom wall first, then vanilla fallback
      const keyFor = (k: string) => {
        if (k === "post_bit") {
          // Prefer namespaced wall_post_bit if present
          if (perm.getState(`${namespace}:wall_post_bit` as any) !== undefined)
            return `${namespace}:wall_post_bit`;
          if (perm.getState("wall_post_bit" as any) !== undefined) return "wall_post_bit";
        } else if (k.startsWith("connection_type_")) {
          const suffix = k.substring("connection_type_".length);
          if (perm.getState(`${namespace}:wall_connection_type_${suffix}` as any) !== undefined)
            return `${namespace}:wall_connection_type_${suffix}`;
          if (perm.getState(`wall_connection_type_${suffix}` as any) !== undefined)
            return `wall_connection_type_${suffix}`;
        }
        // Fallback to provided key (likely absent, will be ignored later)
        return k;
      };

      // Acquire neighbor blocks relative to target position (currently air)
      const center = event.block; // block space being replaced
      const above = center.above();
      const north = center.north();
      const south = center.south();
      const east = center.east();
      const west = center.west();

      // Helper to decide connection type
      const connection: Record<string, string> = {};
      const neighbors: Record<string, Block | undefined> = { north, south, east, west };

      for (const dir of ["north", "south", "east", "west"]) {
        const neighbor = neighbors[dir];
        if (!neighbor || !this.isConnectable(neighbor)) {
          connection[dir] = "none";
          continue;
        }
        if (above && this.isConnectable(above)) {
          if (this.isWall(above)) {
            connection[dir] = "short"; // potential to become tall after post-processing
          } else {
            connection[dir] = "tall";
          }
        } else {
          connection[dir] = "short";
        }
      }

      // Adjust for stacked walls above (copy logic from updateWallStates)
      if (above && this.isWall(above)) {
        const abovePerm = above.permutation;
        const aboveIsVanilla = above.typeId.startsWith("minecraft:");
        const aboveKeyFor = (k: string) => {
          if (k === "post_bit") {
            if (!aboveIsVanilla) {
              if (abovePerm.getState(`${namespace}:wall_post_bit` as any) !== undefined)
                return `${namespace}:wall_post_bit`;
            }
            return "wall_post_bit";
          }
          if (k.startsWith("connection_type_")) {
            const suffix = k.substring("connection_type_".length);
            if (!aboveIsVanilla) {
              if (
                abovePerm.getState(`${namespace}:wall_connection_type_${suffix}` as any) !==
                undefined
              )
                return `${namespace}:wall_connection_type_${suffix}`;
            }
            return `wall_connection_type_${suffix}`;
          }
          return k;
        };
        for (const dir of ["north", "south", "east", "west"]) {
          if (connection[dir] !== "none") {
            const aboveState = abovePerm.getState(aboveKeyFor(`connection_type_${dir}`) as any);
            if (aboveState !== "none") connection[dir] = "tall";
          }
        }
      }

      // Count connections
      let connectedCount = 0;
      for (const dir of ["north", "south", "east", "west"])
        if (connection[dir] !== "none") connectedCount++;

      // Determine post_bit (pole) visibility
      let postBit: boolean;
      let forcePostBit = false;
      if (above && this.isWall(above)) forcePostBit = true;
      if (forcePostBit || connectedCount >= 3) {
        postBit = true;
      } else if (
        ((connection["north"] !== "none" && connection["south"] !== "none") ||
          (connection["east"] !== "none" && connection["west"] !== "none")) &&
        !(above && this.isSlimBlock(above))
      ) {
        postBit = false;
      } else {
        postBit = true;
      }

      // Additional refinement using above wall's post_bit state
      if (above && this.isWall(above)) {
        const abovePerm = above.permutation;
        const aboveIsVanilla = above.typeId.startsWith("minecraft:");
        const aboveKeyFor = (k: string) => {
          if (k === "post_bit") {
            if (!aboveIsVanilla) {
              if (abovePerm.getState(`${namespace}:wall_post_bit` as any) !== undefined)
                return `${namespace}:wall_post_bit`;
            }
            return "wall_post_bit";
          }
          if (k.startsWith("connection_type_")) {
            const suffix = k.substring("connection_type_".length);
            if (!aboveIsVanilla) {
              if (
                abovePerm.getState(`${namespace}:wall_connection_type_${suffix}` as any) !==
                undefined
              )
                return `${namespace}:wall_connection_type_${suffix}`;
            }
            return `wall_connection_type_${suffix}`;
          }
          return k;
        };
        const abovePostBit = abovePerm.getState(aboveKeyFor("post_bit") as any);
        if (
          connection["north"] !== "none" &&
          connection["south"] !== "none" &&
          abovePerm.getState(aboveKeyFor("connection_type_north") as any) !== "none" &&
          abovePerm.getState(aboveKeyFor("connection_type_south") as any) !== "none" &&
          abovePostBit === false
        ) {
          postBit = false;
        }
        if (
          connection["east"] !== "none" &&
          connection["west"] !== "none" &&
          abovePerm.getState(aboveKeyFor("connection_type_east") as any) !== "none" &&
          abovePerm.getState(aboveKeyFor("connection_type_west") as any) !== "none" &&
          abovePostBit === false
        ) {
          postBit = false;
        }
      }

      // Apply states to permutationToPlace if those states exist
      let newPerm = perm;
      for (const dir of ["north", "south", "east", "west"]) {
        const stateName = keyFor(`connection_type_${dir}`);
        if (newPerm.getState(stateName as any) !== undefined) {
          newPerm = newPerm.withState(stateName as any, connection[dir]);
        }
      }
      const postKey = keyFor("post_bit");
      if (newPerm.getState(postKey as any) !== undefined) {
        newPerm = newPerm.withState(postKey as any, postBit);
      }
      event.permutationToPlace = newPerm;
    } catch (err) {
      // Fail silently to avoid blocking placement
    }
  }

  static isWall(block: Block): boolean {
    if (!block || !block.typeId) return false;
    if (block.typeId.startsWith("minecraft:")) return block.typeId.includes("wall");
    if (block.getTags()?.some((tag) => tag.endsWith(this.wallSuffix))) return true;
    return false;
  }

  static isSolid(block: Block): boolean {
    if (block.isAir) return false;
    if (block.isLiquid) return false;
    if (this.nonSolidBlocks.includes(block.typeId)) return false;
    // Align with WallConnectBlock: treat tagged 'nonsolid' blocks as non-solid for connection logic
    if (block.getTags?.()?.includes("nonsolid")) return false;
    return true;
  }

  static isConnectable(block: Block): boolean {
    if (!block || !block.typeId) return false;

    if (!this.isSolid(block) || this.nonConnectableBlocks.includes(block.typeId)) return false;
    // Prevent connections to any block explicitly tagged nonsolid (parity with custom wall connect logic)
    if (block.getTags?.()?.includes("nonsolid")) return false;

    return true;
  }

  static isSlimBlock(block: Block | undefined): boolean {
    if (!block) return false;
    for (const entry of this.slimBlocks) {
      if (block.typeId !== entry.typeId) continue;
      if (entry.states) {
        const permutation = block.permutation;
        for (const [state, value] of Object.entries(entry.states)) {
          if (permutation.getState(state as any) !== value) return false;
        }
        return true;
      }
      return true;
    }
    return false;
  }

  static getNamespace(block: Block): string {
    if (!block || !block.typeId) return "";
    if (block.typeId.startsWith("minecraft:")) return "";
    return block.typeId.split(":")[0];
  }

  static getStateKey(ns: string, key: string): string {
    // Always use wall_ prefix for both vanilla (no namespace) and custom (namespaced)
    if (key === "post_bit") return ns ? `${ns}:wall_post_bit` : "wall_post_bit";
    if (key.startsWith("connection_type_"))
      return ns
        ? `${ns}:wall_connection_type_${key.substring("connection_type_".length)}`
        : `wall_connection_type_${key.substring("connection_type_".length)}`;
    return ns ? `${ns}:${key}` : key;
  }

  static getAdjacentBlocks(centerBlock: Block): {
    above?: Block;
    below?: Block;
    north?: Block;
    south?: Block;
    east?: Block;
    west?: Block;
  } {
    const directions = [
      { name: "above", method: "above" },
      { name: "below", method: "below" },
      { name: "north", method: "north" },
      { name: "south", method: "south" },
      { name: "east", method: "east" },
      { name: "west", method: "west" },
    ] as const;

    const adjacent: any = {};
    for (const { name, method } of directions) {
      try {
        adjacent[name] = centerBlock[method](1);
      } catch {
        adjacent[name] = undefined;
      }
    }
    return adjacent;
  }

  static updateWallStates(wallBlock: Block): void {
    const adjacent = this.getAdjacentBlocks(wallBlock);
    const stateChanges: Record<string, any> = {};
    const aboveBlock = adjacent.above;
    let forcePostBit = false;
    const namespace = this.getNamespace(wallBlock);

    for (const direction of ["north", "south", "east", "west"]) {
      const neighborBlock = adjacent[direction as keyof typeof adjacent];
      if (!neighborBlock) {
        // No neighbor: ensure connection is none
        stateChanges[this.getStateKey(namespace, `connection_type_${direction}`)] = "none";
        continue;
      }
      if (!this.isConnectable(neighborBlock)) {
        stateChanges[this.getStateKey(namespace, `connection_type_${direction}`)] = "none";
      } else if (
        aboveBlock &&
        this.isConnectable(aboveBlock) &&
        this.isConnectable(neighborBlock)
      ) {
        if (this.isWall(aboveBlock)) {
          stateChanges[this.getStateKey(namespace, `connection_type_${direction}`)] = "short";
          forcePostBit = true;
        } else {
          stateChanges[this.getStateKey(namespace, `connection_type_${direction}`)] = "tall";
        }
      } else if (this.isConnectable(neighborBlock)) {
        stateChanges[this.getStateKey(namespace, `connection_type_${direction}`)] = "short";
      }
    }

    if (aboveBlock && this.isWall(aboveBlock)) {
      const abovePerm = aboveBlock.permutation;
      const aboveNamespace = this.getNamespace(aboveBlock);
      for (const direction of ["north", "south", "east", "west"]) {
        const stateKey = this.getStateKey(namespace, `connection_type_${direction}`);
        const aboveStateKey = this.getStateKey(aboveNamespace, `connection_type_${direction}`);
        if (
          stateChanges[stateKey] !== "none" &&
          abovePerm.getState(aboveStateKey as any) !== "none"
        ) {
          stateChanges[stateKey] = "tall";
        }
      }
    }

    let connectedCount = 0;
    for (const direction of ["north", "south", "east", "west"]) {
      if (stateChanges[this.getStateKey(namespace, `connection_type_${direction}`)] !== "none") {
        connectedCount++;
      }
    }

    if (forcePostBit || connectedCount >= 3) {
      stateChanges[this.getStateKey(namespace, "post_bit")] = true;
    } else if (
      ((stateChanges[this.getStateKey(namespace, "connection_type_north")] !== "none" &&
        stateChanges[this.getStateKey(namespace, "connection_type_south")] !== "none") ||
        (stateChanges[this.getStateKey(namespace, "connection_type_east")] !== "none" &&
          stateChanges[this.getStateKey(namespace, "connection_type_west")] !== "none")) &&
      !this.isSlimBlock(aboveBlock)
    ) {
      stateChanges[this.getStateKey(namespace, "post_bit")] = false;
    } else {
      stateChanges[this.getStateKey(namespace, "post_bit")] = true;
    }

    if (aboveBlock && this.isWall(aboveBlock)) {
      const abovePerm = aboveBlock.permutation;
      const aboveNamespace = this.getNamespace(aboveBlock);
      const abovePostBit = abovePerm.getState(this.getStateKey(aboveNamespace, "post_bit") as any);
      if (
        stateChanges[this.getStateKey(namespace, "connection_type_north")] !== "none" &&
        stateChanges[this.getStateKey(namespace, "connection_type_south")] !== "none" &&
        abovePerm.getState(this.getStateKey(aboveNamespace, "connection_type_north") as any) !==
          "none" &&
        abovePerm.getState(this.getStateKey(aboveNamespace, "connection_type_south") as any) !==
          "none" &&
        abovePostBit === false
      ) {
        stateChanges[this.getStateKey(namespace, "post_bit")] = false;
      }
      if (
        stateChanges[this.getStateKey(namespace, "connection_type_east")] !== "none" &&
        stateChanges[this.getStateKey(namespace, "connection_type_west")] !== "none" &&
        abovePerm.getState(this.getStateKey(aboveNamespace, "connection_type_east") as any) !==
          "none" &&
        abovePerm.getState(this.getStateKey(aboveNamespace, "connection_type_west") as any) !==
          "none" &&
        abovePostBit === false
      ) {
        stateChanges[this.getStateKey(namespace, "post_bit")] = false;
      }
    }

    let permutation = wallBlock.permutation;
    for (const [stateName, value] of Object.entries(stateChanges)) {
      // Only apply if state actually exists on this permutation
      if (permutation.getState(stateName as any) !== undefined) {
        permutation = permutation.withState(stateName as any, value);
      }
    }
    wallBlock.setPermutation(permutation);

    // Start post bit propagation downwards if this wall has a post_bit state
    const finalPostBit = stateChanges[this.getStateKey(namespace, "post_bit")];
    if (finalPostBit !== undefined) {
      this.startPostBitUpdatePropagation(wallBlock, finalPostBit);
    }
  }

  // Helper method to check if a wall block has a post_bit above it
  static hasPostBitAbove(block: Block): boolean {
    try {
      const blockAbove = block.above();
      if (!blockAbove || !this.isWall(blockAbove)) return false;

      const namespace = this.getNamespace(blockAbove);
      // Check if the block above has post_bit state and it's true
      return (
        blockAbove.permutation.getState(this.getStateKey(namespace, "post_bit") as any) === true
      );
    } catch (error) {
      return false;
    }
  }

  // Method that uses scheduled updates instead of recursion for post_bit propagation
  private static startPostBitUpdatePropagation(
    startBlock: Block,
    startParentHasPostBit: boolean
  ): void {
    const maxDepth = 100; // Maximum depth to check
    const dimension = startBlock.dimension;
    const startCoords = {
      x: startBlock.location.x,
      y: startBlock.location.y,
      z: startBlock.location.z,
    };

    // Store coordinates and depth in queue
    const queue: {
      x: number;
      y: number;
      z: number;
      hasPostBit: boolean;
      depth: number;
    }[] = [{ ...startCoords, y: startCoords.y - 1, hasPostBit: startParentHasPostBit, depth: 0 }];

    // Process queue with constant delay
    const processQueue = () => {
      if (queue.length === 0) return;

      // Process a batch of blocks at once (up to 5)
      const batchSize = Math.min(5, queue.length);
      const batch = queue.splice(0, batchSize);

      for (const item of batch) {
        try {
          const { x, y, z, hasPostBit, depth } = item;
          // Get the current block
          const currentBlock = dimension.getBlock({ x, y, z });
          if (!currentBlock || !this.isWall(currentBlock)) continue;

          const namespace = this.getNamespace(currentBlock);
          const postBitStateKey = this.getStateKey(namespace, "post_bit");

          // Skip if it doesn't have a post_bit state
          if (currentBlock.permutation.getState(postBitStateKey as any) === undefined) continue;

          // Determine if this block should have a post_bit - same logic as wallConnectBlock
          let shouldHavePostBit: boolean;

          if (hasPostBit) {
            // If parent has a post_bit, this block should also have one (same as wallConnectBlock)
            shouldHavePostBit = true;
          } else {
            // Otherwise calculate based on its own connections - simplified like wallConnectBlock
            const adjacent = this.getAdjacentBlocks(currentBlock);

            // Check connections
            const connectNorth = adjacent.north && this.isConnectable(adjacent.north);
            const connectSouth = adjacent.south && this.isConnectable(adjacent.south);
            const connectEast = adjacent.east && this.isConnectable(adjacent.east);
            const connectWest = adjacent.west && this.isConnectable(adjacent.west);

            const connectionCount =
              (connectNorth ? 1 : 0) +
              (connectSouth ? 1 : 0) +
              (connectEast ? 1 : 0) +
              (connectWest ? 1 : 0);

            // Determine if it's a straight line (same logic as wallConnectBlock)
            const isStraightLine =
              (connectNorth && connectSouth && !connectEast && !connectWest) ||
              (!connectNorth && !connectSouth && connectEast && connectWest);

            // Same logic as wallConnectBlock pole visibility
            shouldHavePostBit =
              connectionCount === 0 || // Standalone
              connectionCount === 1 || // End piece
              (connectionCount === 2 && !isStraightLine) || // Corner only, not straight line
              connectionCount >= 3; // T-shape or cross
          }

          // Update the post_bit state if needed
          const currentPostBitState =
            currentBlock.permutation.getState(postBitStateKey as any) === true;
          if (currentPostBitState !== shouldHavePostBit) {
            currentBlock.setPermutation(
              currentBlock.permutation.withState(postBitStateKey as any, shouldHavePostBit)
            );
          }

          // Queue the block below if we haven't reached max depth
          if (depth < maxDepth) {
            queue.push({
              x,
              y: y - 1, // Block below
              z,
              hasPostBit: shouldHavePostBit,
              depth: depth + 1,
            });
          }
        } catch (error) {
          console.warn(`Error in post_bit update propagation: ${error}`);
        }
      }

      // Continue processing the queue with a constant delay
      if (queue.length > 0) {
        // Use a constant small delay of 1 tick between batches
        system.runTimeout(processQueue, 1);
      }
    };

    // Start processing the queue
    processQueue();
  }

  static updateWallsAround(centerBlock: Block): void {
    const adjacent = this.getAdjacentBlocks(centerBlock);

    // Only update walls that could be directly affected:
    // 1. The center block itself (if it's a wall)
    // 2. Direct adjacent blocks (north, south, east, west, above, below)
    // 3. Walls that are adjacent to those direct adjacent blocks
    const blocksToDirectlyUpdate = [
      centerBlock,
      adjacent.above,
      adjacent.below,
      adjacent.north,
      adjacent.south,
      adjacent.east,
      adjacent.west,
    ];

    // Update the direct blocks first
    for (const block of blocksToDirectlyUpdate) {
      if (block && this.isWall(block)) {
        this.updateWallStates(block);
      }
    }

    // Then update walls adjacent to those direct adjacent blocks
    // This ensures proper propagation without over-updating diagonal walls
    for (const block of blocksToDirectlyUpdate) {
      if (block) {
        const secondaryAdjacent = this.getAdjacentBlocks(block);
        for (const secondaryBlock of [
          secondaryAdjacent.north,
          secondaryAdjacent.south,
          secondaryAdjacent.east,
          secondaryAdjacent.west,
          secondaryAdjacent.above,
          secondaryAdjacent.below,
        ]) {
          if (secondaryBlock && this.isWall(secondaryBlock)) {
            this.updateWallStates(secondaryBlock);
          }
        }
      }
    }
  }

  static handlePlayerBreakBlock(event: PlayerBreakBlockAfterEvent): void {
    this.updateWallsAround(event.block);
  }

  static handlePlayerPlaceBlock(event: PlayerPlaceBlockAfterEvent): void {
    this.updateWallsAround(event.block);
  }

}
