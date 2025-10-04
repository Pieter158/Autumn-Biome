import {
  Block,
  BlockComponentOnPlaceEvent,
  BlockComponentPlayerBreakEvent,
  BlockComponentPlayerInteractEvent,
  BlockComponentPlayerPlaceBeforeEvent,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

export class CurtainConnectBlock {
  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(
        `${namespace}:connect_curtain`,
        {
          // Handle events before a player places a block
          beforeOnPlayerPlace: (event) => this.handleBeforePlacement(event),
          // Handle events when a player destroys a block
          onPlayerBreak: (event) => {
            this.handleBlockUpdate(event);
          },
          onPlayerInteract: (event) => {
            this.openCurtain(event);
          },
          // // Handle events when a block is placed
          onPlace: (event) => {
            this.handleBlockUpdate(event);
          },
        }
      );
    });
  }

  static openCurtain(event: BlockComponentPlayerInteractEvent) {
    const block = event.block;
    const cardinalDirection = block.permutation.getState(
      "minecraft:cardinal_direction"
    ) as string;
    const isOpen = block.permutation.getState(`${namespace}:open`) as boolean;
    const newOpenState = !isOpen;
    if (isOpen) {
      block.dimension.playSound("[NAMESPACE]:curtain.open", block.location);
    } else {
      block.dimension.playSound("[NAMESPACE]:curtain.close", block.location);
    }

    // Use a Set of string coordinates instead of Block objects to save memory
    const visited = new Set<string>();
    const queue: { x: number; y: number; z: number; depth: number }[] = [
      {
        x: block.location.x,
        y: block.location.y,
        z: block.location.z,
        depth: 0,
      },
    ];

    const maxBlocks = 10000; // Increased limit
    const maxDepth = 1000; // Increased range
    let processedBlocks = 0;

    // Create helper function to get coordinate key for visited set
    const getCoordKey = (x: number, y: number, z: number) => `${x},${y},${z}`;

    // Create helper function to check and queue a block if valid
    const checkAndQueue = (x: number, y: number, z: number, depth: number) => {
      const coordKey = getCoordKey(x, y, z);
      if (visited.has(coordKey) || depth > maxDepth) return;

      try {
        const checkBlock = block.dimension.getBlock({ x, y, z });
        if (!checkBlock) return;

        // Check if it's a valid curtain block with matching cardinal direction
        if (
          checkBlock.hasTag(`${namespace}:curtain`) &&
          checkBlock.permutation.getState("minecraft:cardinal_direction") ===
            cardinalDirection
        ) {
          visited.add(coordKey);
          queue.push({ x, y, z, depth: depth + 1 });
        }
      } catch {
        // Silently handle any errors (like out-of-world coordinates)
      }
    };

    // Process the queue
    while (queue.length > 0 && processedBlocks < maxBlocks) {
      const { x, y, z, depth } = queue.shift()!;
      const currentBlock = block.dimension.getBlock({ x, y, z });
      if (!currentBlock) continue;

      // Schedule update with increasing delay based on distance
      const delayFactor = Math.min(depth, 50); // Cap delay multiplier to prevent excessive delays
      system.runTimeout(() => {
        try {
          const blockToUpdate = block.dimension.getBlock({ x, y, z });
          if (blockToUpdate && blockToUpdate.hasTag(`${namespace}:curtain`)) {
            blockToUpdate.setPermutation(
              blockToUpdate.permutation.withState(
                `${namespace}:open`,
                newOpenState
              )
            );
          }
        } catch {
          // Silently handle any errors during update
        }
      }, delayFactor * 1);

      processedBlocks++;

      // Only check blocks in the cardinal direction plane
      // This ensures we're not checking in a sphere but staying in the plane
      if (cardinalDirection === "north" || cardinalDirection === "south") {
        // For north/south, we stay in the x-y plane (z is constant for each check)
        checkAndQueue(x + 1, y, z, depth); // right
        checkAndQueue(x - 1, y, z, depth); // left
        checkAndQueue(x, y + 1, z, depth); // above
        checkAndQueue(x, y - 1, z, depth); // below
      } else {
        // east or west
        // For east/west, we stay in the z-y plane (x is constant for each check)
        checkAndQueue(x, y, z + 1, depth); // right
        checkAndQueue(x, y, z - 1, depth); // left
        checkAndQueue(x, y + 1, z, depth); // above
        checkAndQueue(x, y - 1, z, depth); // below
      }
    }

    if (processedBlocks >= maxBlocks) {
      console.warn(
        `Max curtain update limit reached: ${processedBlocks} blocks processed`
      );
    }
  }

  static handleBeforePlacement(event: BlockComponentPlayerPlaceBeforeEvent) {
    const block = event.block;
    const player = event.player;
    const placeBlock = event.permutationToPlace;

    if (!block || !player) return;

    const cardinalDirection = event.permutationToPlace.getState(
      "minecraft:cardinal_direction"
    ) as string;

    const state = this.determineState(block, cardinalDirection) as string;

    // Determine if neighboring blocks are open
    const blockLeft = this.validDirections(block, cardinalDirection, "left");
    const blockRight = this.validDirections(block, cardinalDirection, "right");
    const blockAbove = this.validDirections(block, cardinalDirection, "above");
    const blockBelow = this.validDirections(block, cardinalDirection, "below");

    const isNeighborOpen =
      (blockLeft?.permutation.getState(`${namespace}:open`) as
        | boolean
        | undefined) ||
      (blockRight?.permutation.getState(`${namespace}:open`) as
        | boolean
        | undefined) ||
      (blockAbove?.permutation.getState(`${namespace}:open`) as
        | boolean
        | undefined) ||
      (blockBelow?.permutation.getState(`${namespace}:open`) as
        | boolean
        | undefined);

    // Set the open state based on neighboring blocks
    event.permutationToPlace = event.permutationToPlace
      .withState(`${namespace}:connect`, state)
      .withState(`${namespace}:open`, isNeighborOpen ? true : false);
  }

  static handleBlockUpdate(
    event: BlockComponentOnPlaceEvent | BlockComponentPlayerBreakEvent
  ) {
    const block = event.block;
    let cardinalDirection;
    if (event instanceof BlockComponentPlayerBreakEvent) {
      cardinalDirection = event.brokenBlockPermutation.getState(
        "minecraft:cardinal_direction"
      ) as string;
    } else {
      cardinalDirection = block.permutation.getState(
        "minecraft:cardinal_direction"
      ) as string;
    }

    const blockLeft = this.validDirections(block, cardinalDirection, "left")!;
    const blockRight = this.validDirections(block, cardinalDirection, "right")!;
    const blockAbove = this.validDirections(block, cardinalDirection, "above")!;
    const blockBelow = this.validDirections(block, cardinalDirection, "below")!;

    const leftState = this.determineState(
      blockLeft,
      cardinalDirection
    ) as string;
    const rightState = this.determineState(
      blockRight,
      cardinalDirection
    ) as string;
    const aboveState = this.determineState(
      blockAbove,
      cardinalDirection
    ) as string;
    const belowState = this.determineState(
      blockBelow,
      cardinalDirection
    ) as string;

    if (
      blockLeft &&
      blockLeft.hasTag(`${namespace}:curtain`) &&
      blockLeft.permutation.getState("minecraft:cardinal_direction") ==
        cardinalDirection
    ) {
      blockLeft.setPermutation(
        blockLeft.permutation.withState(`${namespace}:connect`, leftState)
      );
    }
    if (
      blockRight &&
      blockRight.hasTag(`${namespace}:curtain`) &&
      blockRight.permutation.getState("minecraft:cardinal_direction") ==
        cardinalDirection
    ) {
      blockRight.setPermutation(
        blockRight.permutation.withState(`${namespace}:connect`, rightState)
      );
    }
    if (
      blockAbove &&
      blockAbove.hasTag(`${namespace}:curtain`) &&
      blockAbove.permutation.getState("minecraft:cardinal_direction") ==
        cardinalDirection
    ) {
      blockAbove.setPermutation(
        blockAbove.permutation.withState(`${namespace}:connect`, aboveState)
      );
    }
    if (
      blockBelow &&
      blockBelow.hasTag(`${namespace}:curtain`) &&
      blockBelow.permutation.getState("minecraft:cardinal_direction") ==
        cardinalDirection
    ) {
      blockBelow.setPermutation(
        blockBelow.permutation.withState(`${namespace}:connect`, belowState)
      );
    }
  }

  static determineState(block: Block, cardinalDirection: string) {
    const blockLeft = this.validDirections(block, cardinalDirection, "left")!;
    const blockRight = this.validDirections(block, cardinalDirection, "right")!;
    const blockAbove = this.validDirections(block, cardinalDirection, "above")!;
    const blockBelow = this.validDirections(block, cardinalDirection, "below")!;

    let leftBlock = false;
    let rightBlock = false;
    let aboveBlock = false;
    let belowBlock = false;

    if (
      blockLeft &&
      blockLeft.hasTag(`${namespace}:curtain`) &&
      blockLeft.permutation.getState("minecraft:cardinal_direction") ==
        cardinalDirection
    ) {
      leftBlock = true;
    }
    if (
      blockRight &&
      blockRight.hasTag(`${namespace}:curtain`) &&
      blockRight.permutation.getState("minecraft:cardinal_direction") ==
        cardinalDirection
    ) {
      rightBlock = true;
    }
    if (
      blockAbove &&
      blockAbove.hasTag(`${namespace}:curtain`) &&
      blockAbove.permutation.getState("minecraft:cardinal_direction") ==
        cardinalDirection
    ) {
      aboveBlock = true;
    }
    if (
      blockBelow &&
      blockBelow.hasTag(`${namespace}:curtain`) &&
      blockBelow.permutation.getState("minecraft:cardinal_direction") ==
        cardinalDirection
    ) {
      belowBlock = true;
    }

    let state = "inner";
    if (aboveBlock && leftBlock && rightBlock) {
      state = "inner";
    }
    if (aboveBlock && (!leftBlock || !rightBlock)) {
      state = "single_inner";
    }
    if (!aboveBlock && !leftBlock && !rightBlock) {
      state = "single_top";
    }
    if (leftBlock && rightBlock && !aboveBlock) {
      state = "inner_top";
    }
    if (leftBlock && !rightBlock) {
      state = "corner_right";
    }
    if (!leftBlock && rightBlock) {
      state = "corner_left";
    }
    if (aboveBlock && rightBlock && !leftBlock) {
      state = "inner_left";
    }
    if (aboveBlock && leftBlock && !rightBlock) {
      state = "inner_right";
    }
    // if (
    //   (blockAbove &&
    //     blockAbove.hasTag(`${namespace}:curtain`) &&
    //     blockAbove.permutation.getState("minecraft:cardinal_direction") == cardinalDirection &&
    //     blockAbove.permutation.getState(`${namespace}:connect`) == "inner_left") ||
    //   blockAbove.permutation.getState(`${namespace}:connect`) == "corner_left"
    // ) {
    //   world.sendMessage(`above block is inner_left`);
    //   state = "inner_left";
    // }
    // if (
    //   (blockAbove &&
    //     blockAbove.hasTag(`${namespace}:curtain`) &&
    //     blockAbove.permutation.getState("minecraft:cardinal_direction") == cardinalDirection &&
    //     blockAbove.permutation.getState(`${namespace}:connect`) == "inner_right") ||
    //   blockAbove.permutation.getState(`${namespace}:connect`) == "corner_right"
    // ) {
    //   world.sendMessage(`above block is inner_right`);
    //   state = "inner_right";
    // }
    return state;
  }

  static validDirections(
    block: Block,
    direction: string,
    relativeDirection: string
  ) {
    if (relativeDirection === "above") {
      return block.above();
    }
    if (relativeDirection === "below") {
      return block.below();
    }
    if (direction === "north") {
      if (relativeDirection === "left") {
        return block.west();
      }
      if (relativeDirection === "right") {
        return block.east();
      }
    }
    if (direction === "south") {
      if (relativeDirection === "left") {
        return block.east();
      }
      if (relativeDirection === "right") {
        return block.west();
      }
    }
    if (direction === "east") {
      if (relativeDirection === "left") {
        return block.north();
      }
      if (relativeDirection === "right") {
        return block.south();
      }
    }
    if (direction === "west") {
      if (relativeDirection === "left") {
        return block.south();
      }
      if (relativeDirection === "right") {
        return block.north();
      }
    }
  }
}
