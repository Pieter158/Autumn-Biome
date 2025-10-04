import {
  Block,
  BlockComponentOnPlaceEvent,
  BlockComponentPlayerBreakEvent,
  BlockComponentPlayerPlaceBeforeEvent,
  BlockExplodeAfterEvent,
  PlayerBreakBlockAfterEvent,
  PlayerPlaceBlockAfterEvent,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { fenceBlocks, nonSolidBlocks } from "../../helper/blockTypes";

export class WallConnectBlock {
  static tag = `${namespace}:wall_connect`;

  static nonSolidBlocks = fenceBlocks;

  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(
        `${namespace}:wall_connect`,
        {
          // Handle events before a player places a block
          beforeOnPlayerPlace: (event) => this.handleBeforePlacement(event),
          // Handle events when a block is placed
          onPlace: (event) => this.handleOnPlace(event),
          // Handle events when a block is destroyed
          onPlayerBreak: (event) => this.handleOnDestroy(event),
        }
      );
    });
    world.afterEvents.blockExplode.subscribe((event) => {
      this.handleOnDestroy(event);
    });
    world.afterEvents.playerBreakBlock.subscribe((event) => {
      this.handleOnDestroy(event);
    });
    world.afterEvents.playerPlaceBlock.subscribe((event) => {
      this.handleOnPlace(event);
    });
  }

  static handleBeforePlacement(
    event: BlockComponentPlayerPlaceBeforeEvent
  ): void {
    const northBlock = event.block.north();
    const southBlock = event.block.south();
    const eastBlock = event.block.east();
    const westBlock = event.block.west();
    const upBlock = event.block.above();

    let connectNorth = false;
    let connectSouth = false;
    let connectEast = false;
    let connectWest = false;
    let connectUp = false;

    // Only set connect_up if the block above has the same tag
    if (upBlock && upBlock.hasTag(this.tag)) {
      connectUp = true;
      if (
        event.permutationToPlace.getState(`${namespace}:connect_up`) !=
        undefined
      ) {
        event.permutationToPlace = event.permutationToPlace.withState(
          `${namespace}:connect_up`,
          true
        );
      }
    }
    if (
      northBlock &&
      !this.nonSolidBlocks.includes(northBlock.typeId) &&
      !northBlock?.hasTag("nonsolid")
    ) {
      connectNorth = true;
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect_north`,
        true
      );
    }
    if (
      southBlock &&
      !this.nonSolidBlocks.includes(southBlock.typeId) &&
      !southBlock?.hasTag("nonsolid")
    ) {
      connectSouth = true;
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect_south`,
        true
      );
    }
    if (
      eastBlock &&
      !this.nonSolidBlocks.includes(eastBlock.typeId) &&
      !eastBlock?.hasTag("nonsolid")
    ) {
      connectEast = true;
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect_east`,
        true
      );
    }
    if (
      westBlock &&
      !this.nonSolidBlocks.includes(westBlock.typeId) &&
      !westBlock?.hasTag("nonsolid")
    ) {
      connectWest = true;
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect_west`,
        true
      );
    }

    // Calculate if pole should be visible
    if (event.permutationToPlace.getState(`${namespace}:pole`) !== undefined) {
      const connectionCount =
        (connectNorth ? 1 : 0) +
        (connectSouth ? 1 : 0) +
        (connectEast ? 1 : 0) +
        (connectWest ? 1 : 0);

      // Determine if it's a corner (two connections that aren't in a straight line)
      const isStraightLine =
        (connectNorth && connectSouth && !connectEast && !connectWest) ||
        (!connectNorth && !connectSouth && connectEast && connectWest);

      // Check if the block above has a pole
      let hasAbovePole = false;
      try {
        if (upBlock && upBlock.hasTag(this.tag)) {
          hasAbovePole =
            upBlock.permutation.getState(`${namespace}:pole`) === true;
        }
      } catch (error) {
        // Ignore errors checking the block above
      }

      // Show pole when: there's a pole above, no connections, one connection, more than 2 connections, or corner
      const showPole =
        hasAbovePole || // If there's a pole above, this should be a pole too
        connectionCount === 0 ||
        connectionCount === 1 ||
        connectionCount >= 3 ||
        (connectionCount === 2 && !isStraightLine);

      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:pole`,
        showPole
      );
    }
  }

  static handleOnPlace(
    event: BlockComponentOnPlaceEvent | PlayerPlaceBlockAfterEvent
  ): void {
    const block = event.block;

    if (block.hasTag("nonsolid")) return;
    if (this.nonSolidBlocks.includes(block.typeId)) return;

    try {
      const northBlock = block.north();
      const southBlock = block.south();
      const eastBlock = block.east();
      const westBlock = block.west();
      const downBlock = block.below();
      const upBlock = block.above();

      // Check if this block is a straight line without a pole (don't update pole below)
      let isStraightLine = false;
      const connectNorth =
        block.permutation.getState(`${namespace}:connect_north`) === true;
      const connectSouth =
        block.permutation.getState(`${namespace}:connect_south`) === true;
      const connectEast =
        block.permutation.getState(`${namespace}:connect_east`) === true;
      const connectWest =
        block.permutation.getState(`${namespace}:connect_west`) === true;
      const hasPole = block.permutation.getState(`${namespace}:pole`) === true;

      const connectionCount =
        (connectNorth ? 1 : 0) +
        (connectSouth ? 1 : 0) +
        (connectEast ? 1 : 0) +
        (connectWest ? 1 : 0);

      isStraightLine =
        (connectNorth && connectSouth && !connectEast && !connectWest) ||
        (!connectNorth && !connectSouth && connectEast && connectWest);

      // If this block is a straight line with exactly 2 connections and no pole, don't update poles below
      const shouldUpdateBelow = !(
        connectionCount === 2 &&
        isStraightLine &&
        !hasPole
      );

      // Update block below to connect upward to this block
      if (downBlock && downBlock.hasTag(this.tag)) {
        if (
          downBlock.permutation.getState(`${namespace}:connect_up`) != undefined
        ) {
          downBlock.setPermutation(
            downBlock.permutation.withState(`${namespace}:connect_up`, true)
          );
        }

        // Only propagate pole updates if this is not a straight line without a pole
        if (shouldUpdateBelow) {
          this.startPoleUpdatePropagation(downBlock, hasPole);
        }
      }

      // Update this block's connect_up based on block above
      if (upBlock) {
        // Only update connect_up if the property exists
        if (
          block.permutation.getState(`${namespace}:connect_up`) !== undefined
        ) {
          // Set connect_up to true only if block above has the same tag
          const shouldConnectUp = upBlock.hasTag(this.tag);
          block.setPermutation(
            block.permutation.withState(
              `${namespace}:connect_up`,
              shouldConnectUp
            )
          );
        }
      }

      // Update the block above's connect_up state
      if (upBlock && upBlock.hasTag(this.tag)) {
        this.updateUpwardConnection(block);
      }

      // Update north block
      if (northBlock && northBlock.hasTag(this.tag)) {
        northBlock.setPermutation(
          northBlock.permutation.withState(`${namespace}:connect_south`, true)
        );
        this.updatePoleVisibility(northBlock);
      }

      if (southBlock && southBlock.hasTag(this.tag)) {
        southBlock.setPermutation(
          southBlock.permutation.withState(`${namespace}:connect_north`, true)
        );
        this.updatePoleVisibility(southBlock);
      }
      if (eastBlock && eastBlock.hasTag(this.tag)) {
        eastBlock.setPermutation(
          eastBlock.permutation.withState(`${namespace}:connect_west`, true)
        );
        this.updatePoleVisibility(eastBlock);
      }
      if (westBlock && westBlock.hasTag(this.tag)) {
        westBlock.setPermutation(
          westBlock.permutation.withState(`${namespace}:connect_east`, true)
        );
        this.updatePoleVisibility(westBlock);
      }
    } catch (error) {
      // Handle error if needed
    }
  }

  static handleOnDestroy(
    event:
      | BlockComponentPlayerBreakEvent
      | BlockExplodeAfterEvent
      | PlayerBreakBlockAfterEvent
  ): void {
    const block = event.block;

    try {
      const northBlock = block.north();
      const southBlock = block.south();
      const eastBlock = block.east();
      const westBlock = block.west();
      const downBlock = block.below();
      const upBlock = block.above();

      // First, directly update the connect_up state of the block below to false
      // This ensures it gets updated immediately
      if (downBlock && downBlock.hasTag(this.tag)) {
        if (
          downBlock.permutation.getState(`${namespace}:connect_up`) !==
          undefined
        ) {
          downBlock.setPermutation(
            downBlock.permutation.withState(`${namespace}:connect_up`, false)
          );
        }
        // Update pole visibility for block below after changing connect_up
        this.updatePoleVisibility(downBlock);
      }

      // Then update the surrounding connections
      if (northBlock && northBlock.hasTag(this.tag)) {
        northBlock.setPermutation(
          northBlock.permutation.withState(`${namespace}:connect_south`, false)
        );
        this.updatePoleVisibility(northBlock);
      }
      if (southBlock && southBlock.hasTag(this.tag)) {
        southBlock.setPermutation(
          southBlock.permutation.withState(`${namespace}:connect_north`, false)
        );
        this.updatePoleVisibility(southBlock);
      }
      if (eastBlock && eastBlock.hasTag(this.tag)) {
        eastBlock.setPermutation(
          eastBlock.permutation.withState(`${namespace}:connect_west`, false)
        );
        this.updatePoleVisibility(eastBlock);
      }
      if (westBlock && westBlock.hasTag(this.tag)) {
        westBlock.setPermutation(
          westBlock.permutation.withState(`${namespace}:connect_east`, false)
        );
        this.updatePoleVisibility(westBlock);
      }

      // Update the upward connection for the block above
      if (upBlock && upBlock.hasTag(this.tag)) {
        this.updateUpwardConnection(null, upBlock);
      }

      // Finally update pole visibility for block below
      if (downBlock && downBlock.hasTag(this.tag)) {
        this.updatePoleVisibility(downBlock);
      }

      // Use a delay before doing the comprehensive neighbor update
      // This ensures our direct changes above aren't overridden
      system.runTimeout(() => {
        try {
          if (block && block.dimension) {
            this.updateNeighborConnections(block.location, block.dimension);
          }
        } catch (error) {
          console.warn("Delayed neighbor update error:", error);
        }
      }, 1);
    } catch (error) {
      console.warn(`Error in handleOnDestroy: ${error}`);
    }
  }

  // New method to update nearby block connections when a block is destroyed
  static updateNeighborConnections(
    location: { x: number; y: number; z: number },
    dimension: any
  ): void {
    try {
      // Get blocks in all six directions
      const directions = [
        { x: 0, y: 1, z: 0 }, // up
        { x: 0, y: -1, z: 0 }, // down
        { x: 1, y: 0, z: 0 }, // east
        { x: -1, y: 0, z: 0 }, // west
        { x: 0, y: 0, z: 1 }, // south
        { x: 0, y: 0, z: -1 }, // north
      ];

      // Check each direction
      for (const dir of directions) {
        const neighborLoc = {
          x: location.x + dir.x,
          y: location.y + dir.y,
          z: location.z + dir.z,
        };
        const neighborBlock = dimension.getBlock(neighborLoc);

        if (neighborBlock && neighborBlock.hasTag(this.tag)) {
          // If this is a wall connect block, update its connections
          this.updateBlockConnectionStates(neighborBlock);
        }
      }
    } catch (error) {
      console.warn(`Error updating neighbor connections: ${error}`);
    }
  }

  // Method to fully update a block's connection states
  static updateBlockConnectionStates(block: Block): void {
    try {
      if (!block || !block.hasTag(this.tag)) return;

      const northBlock = block.north();
      const southBlock = block.south();
      const eastBlock = block.east();
      const westBlock = block.west();
      const upBlock = block.above();
      const downBlock = block.below();

      let permutation = block.permutation;

      // Update north connection
      if (permutation.getState(`${namespace}:connect_north`) !== undefined) {
        const shouldConnectNorth = !!(
          northBlock &&
          !this.nonSolidBlocks.includes(northBlock.typeId) &&
          !northBlock.hasTag("nonsolid")
        );
        permutation = permutation.withState(
          `${namespace}:connect_north`,
          shouldConnectNorth
        );
      }

      // Update south connection
      if (permutation.getState(`${namespace}:connect_south`) !== undefined) {
        const shouldConnectSouth = !!(
          southBlock &&
          !this.nonSolidBlocks.includes(southBlock.typeId) &&
          !southBlock.hasTag("nonsolid")
        );
        permutation = permutation.withState(
          `${namespace}:connect_south`,
          shouldConnectSouth
        );
      }

      // Update east connection
      if (permutation.getState(`${namespace}:connect_east`) !== undefined) {
        const shouldConnectEast = !!(
          eastBlock &&
          !this.nonSolidBlocks.includes(eastBlock.typeId) &&
          !eastBlock.hasTag("nonsolid")
        );
        permutation = permutation.withState(
          `${namespace}:connect_east`,
          shouldConnectEast
        );
      }

      // Update west connection
      if (permutation.getState(`${namespace}:connect_west`) !== undefined) {
        const shouldConnectWest = !!(
          westBlock &&
          !this.nonSolidBlocks.includes(westBlock.typeId) &&
          !westBlock.hasTag("nonsolid")
        );
        permutation = permutation.withState(
          `${namespace}:connect_west`,
          shouldConnectWest
        );
      }

      // Update upward connection - only connect when the block above has the same tag
      if (permutation.getState(`${namespace}:connect_up`) !== undefined) {
        // Connect up only if the block above has the same tag
        const shouldConnectUp = !!(upBlock && upBlock.hasTag(this.tag));
        permutation = permutation.withState(
          `${namespace}:connect_up`,
          shouldConnectUp
        );
      }

      // Apply the updated permutation
      block.setPermutation(permutation);

      // Also update pole visibility
      this.updatePoleVisibility(block);
    } catch (error) {
      console.warn(`Error updating block connection states: ${error}`);
    }
  }

  // Updated updateUpwardConnection method to be more robust
  static updateUpwardConnection(
    blockBelow: Block | null,
    targetBlock?: Block
  ): void {
    try {
      // If target block is not provided, get it from the block below
      const block = targetBlock || (blockBelow ? blockBelow.above() : null);

      if (!block || !block.hasTag(this.tag)) return;

      // Check if connect_up state exists for this block
      if (block.permutation.getState(`${namespace}:connect_up`) === undefined)
        return;

      // Determine if it should connect up based on block below
      let shouldConnectUp = false;
      const aboveBlock = block.above();

      // Connect up only when the block above has the same tag
      if (aboveBlock) {
        shouldConnectUp = aboveBlock.hasTag(this.tag);
      }

      // Update the connect_up state if needed
      const currentConnectUp =
        block.permutation.getState(`${namespace}:connect_up`) === true;
      if (currentConnectUp !== shouldConnectUp) {
        block.setPermutation(
          block.permutation.withState(
            `${namespace}:connect_up`,
            shouldConnectUp
          )
        );
      }
    } catch (error) {
      console.warn(`Error updating upward connection: ${error}`);
    }
  }

  // Helper method to check if a block has a pole above it
  static hasPoleAbove(block: Block): boolean {
    try {
      const blockAbove = block.above();
      if (!blockAbove || !blockAbove.hasTag(this.tag)) return false;

      // Check if the block above has pole state and it's true
      return blockAbove.permutation.getState(`${namespace}:pole`) === true;
    } catch (error) {
      return false;
    }
  }

  // Helper method to update pole visibility based on connections
  static updatePoleVisibility(block: Block): void {
    try {
      if (!block || !block.hasTag(this.tag)) return;

      // Check if pole state exists
      if (block.permutation.getState(`${namespace}:pole`) === undefined) return;

      const connectNorth =
        block.permutation.getState(`${namespace}:connect_north`) === true;
      const connectSouth =
        block.permutation.getState(`${namespace}:connect_south`) === true;
      const connectEast =
        block.permutation.getState(`${namespace}:connect_east`) === true;
      const connectWest =
        block.permutation.getState(`${namespace}:connect_west`) === true;

      // Check if there is a pole above this block
      const hasPoleAbove = this.hasPoleAbove(block);

      const connectionCount =
        (connectNorth ? 1 : 0) +
        (connectSouth ? 1 : 0) +
        (connectEast ? 1 : 0) +
        (connectWest ? 1 : 0);

      // Determine if it's a straight line (NS or EW)
      const isStraightLine =
        (connectNorth && connectSouth && !connectEast && !connectWest) ||
        (!connectNorth && !connectSouth && connectEast && connectWest);

      // Calculate pole visibility - if there's a pole above, keep this as a pole regardless of straight line
      const showPole =
        hasPoleAbove || // New condition: if there's a pole above, this should be a pole too
        connectionCount === 0 || // Standalone
        connectionCount === 1 || // End piece
        (connectionCount === 2 && !isStraightLine) || // Corner only, not straight line
        connectionCount >= 3; // T-shape or cross

      // Apply the state update
      const currentPermutation = block.permutation;
      const currentPoleState =
        currentPermutation.getState(`${namespace}:pole`) === true;

      // Only update if the state would actually change
      if (currentPoleState !== showPole) {
        block.setPermutation(
          currentPermutation.withState(`${namespace}:pole`, showPole)
        );
      }

      // Always propagate pole state downwards after updating this block
      this.updatePoleStateDownwards(block, showPole);
    } catch (error) {
      // Handle error if needed
      console.warn(`Error updating pole visibility: ${error}`);
    }
  }

  // Helper method to propagate pole state downwards
  static updatePoleStateDownwards(
    block: Block,
    parentHasPole: boolean,
    depth: number = 0
  ): void {
    try {
      // Use a queue-based approach instead of recursion
      if (depth === 0) {
        // For first call, start a new propagation series
        this.startPoleUpdatePropagation(block, parentHasPole);
      } else {
        // For existing recursive calls, just handle the current block
        // This prevents duplicate propagation chains during the transition to the new system
        const belowBlock = block.below();

        // If there's no block below or it's not a valid wall connect block, stop
        if (!belowBlock || !belowBlock.hasTag(this.tag)) return;

        // If the below block doesn't have a pole state, stop
        if (belowBlock.permutation.getState(`${namespace}:pole`) === undefined)
          return;

        // Set the pole state based on parent
        if (parentHasPole) {
          const currentPoleState =
            belowBlock.permutation.getState(`${namespace}:pole`) === true;
          if (currentPoleState !== true) {
            belowBlock.setPermutation(
              belowBlock.permutation.withState(`${namespace}:pole`, true)
            );
          }
        }
      }
    } catch (error) {
      console.warn(`Error updating pole state downwards: ${error}`);
    }
  }

  // New method that uses scheduled updates instead of recursion
  private static startPoleUpdatePropagation(
    startBlock: Block,
    startParentHasPole: boolean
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
      hasPole: boolean;
      depth: number;
    }[] = [{ ...startCoords, hasPole: startParentHasPole, depth: 0 }];

    // Process queue with constant delay
    const processQueue = () => {
      if (queue.length === 0) return;

      // Process a batch of blocks at once (up to 5)
      const batchSize = Math.min(5, queue.length);
      const batch = queue.splice(0, batchSize);

      for (const item of batch) {
        try {
          const { x, y, z, hasPole, depth } = item;
          // Get the current block
          const currentBlock = dimension.getBlock({ x, y, z });
          if (!currentBlock) continue;

          // Skip if it's not our special block
          if (!currentBlock.hasTag(this.tag)) continue;

          // Skip if it doesn't have a pole state
          if (
            currentBlock.permutation.getState(`${namespace}:pole`) === undefined
          )
            continue;

          // Determine if this block should have a pole
          let shouldHavePole: boolean;

          if (hasPole) {
            // If parent has a pole, this block should also have one
            shouldHavePole = true;
          } else {
            // Otherwise calculate based on its own connections
            const connectNorth =
              currentBlock.permutation.getState(
                `${namespace}:connect_north`
              ) === true;
            const connectSouth =
              currentBlock.permutation.getState(
                `${namespace}:connect_south`
              ) === true;
            const connectEast =
              currentBlock.permutation.getState(`${namespace}:connect_east`) ===
              true;
            const connectWest =
              currentBlock.permutation.getState(`${namespace}:connect_west`) ===
              true;

            const connectionCount =
              (connectNorth ? 1 : 0) +
              (connectSouth ? 1 : 0) +
              (connectEast ? 1 : 0) +
              (connectWest ? 1 : 0);

            const isStraightLine =
              (connectNorth && connectSouth && !connectEast && !connectWest) ||
              (!connectNorth && !connectSouth && connectEast && connectWest);

            shouldHavePole =
              connectionCount === 0 ||
              connectionCount === 1 ||
              (connectionCount === 2 && !isStraightLine) ||
              connectionCount >= 3;
          }

          // Update the upward connection for the block above
          this.updateUpwardConnection(currentBlock);

          // Update the pole state if needed
          const currentPoleState =
            currentBlock.permutation.getState(`${namespace}:pole`) === true;
          if (currentPoleState !== shouldHavePole) {
            currentBlock.setPermutation(
              currentBlock.permutation.withState(
                `${namespace}:pole`,
                shouldHavePole
              )
            );
          }

          // Queue the block below if we haven't reached max depth
          if (depth < maxDepth) {
            queue.push({
              x,
              y: y - 1, // Block below
              z,
              hasPole: shouldHavePole,
              depth: depth + 1,
            });
          }
        } catch (error) {
          console.warn(`Error in pole update propagation: ${error}`);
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
}
