import {
  BlockComponentTickEvent,
  Dimension,
  Vector3,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    sapling?: Omit<SaplingBlockOptions, "id">;
  }
}

// Modified interface to support per-structure vector offsets and size
export interface SaplingBlockOptions {
  id: string;
  structures: Array<{
    name: string;
    centerOffset: {
      x: number;
      y: number;
      z: number;
    };
    size?: "1x1" | "2x2"; // Default is '1x1' if not specified
  }>;
}

export class SaplingBlock {
  private static readonly blocks: SaplingBlock[] = [];

  constructor(public readonly config: SaplingBlockOptions) {}

  static registerBehavior(config: SaplingBlockOptions): void {
    const block = new SaplingBlock(config);
    SaplingBlock.blocks.push(block);
  }

  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:sapling`, {
        onTick: (event) => {
          const sapling = SaplingBlock.getSaplingByIdentifier(event.block.typeId);
          if (sapling) {
            SaplingBlock.spawnTree(event, sapling);
          }
        },
      });
    });
  }

  static async spawnTree(event: BlockComponentTickEvent, sapling: SaplingBlock) {
    const location = event.block.location;
    const dimension = event.block.dimension;
    const blockId = event.block.typeId;

    // Check for explicit 2x2 structures - ONLY count structures explicitly marked as 2x2
    // Do NOT rely on name patterns like .5 or .6 which can be misleading
    const has2x2Structures = sapling.config.structures.some((s) => s.size === "2x2");

    let is2x2Formation = false;
    let formationCorner: "bottom-left" | "bottom-right" | "top-left" | "top-right" | null = null;
    let spawnLocation = { ...location };

    // Only check for 2x2 formation if this sapling type has structures explicitly marked as 2x2
    if (has2x2Structures) {
      // Check for 2x2 formation from each possible corner
      if (await this.is2x2Formation(dimension, location, blockId, "bottom-left")) {
        is2x2Formation = true;
        formationCorner = "bottom-left";
      } else if (await this.is2x2Formation(dimension, location, blockId, "bottom-right")) {
        is2x2Formation = true;
        formationCorner = "bottom-right";
        spawnLocation.x -= 1;
      } else if (await this.is2x2Formation(dimension, location, blockId, "top-left")) {
        is2x2Formation = true;
        formationCorner = "top-left";
        spawnLocation.z -= 1;
      } else if (await this.is2x2Formation(dimension, location, blockId, "top-right")) {
        is2x2Formation = true;
        formationCorner = "top-right";
        spawnLocation.x -= 1;
        spawnLocation.z -= 1;
      }
    }

    // Filter structures by size
    let availableStructures = sapling.config.structures;

    // Handle 2x2 formation
    if (is2x2Formation && formationCorner && has2x2Structures) {
      // Only use structures EXPLICITLY marked as 2x2
      const structuresFor2x2 = availableStructures.filter((s) => s.size === "2x2");

      // If no explicit 2x2 structures defined, don't attempt 2x2 growth
      if (structuresFor2x2.length === 0) {
        // Fall back to 1x1 growth
        is2x2Formation = false;
      } else {
        availableStructures = structuresFor2x2;
      }
    }

    // Handle 1x1 growth (either by default or if 2x2 failed)
    if (!is2x2Formation) {
      // Use structures that are either not marked or explicitly marked as 1x1
      const structuresFor1x1 = availableStructures.filter((s) => s.size !== "2x2");

      // If no 1x1 structures defined, something is wrong with the configuration
      if (structuresFor1x1.length === 0) return;

      availableStructures = structuresFor1x1;

      // Remove only the single sapling
      await dimension.runCommand(`setblock ${location.x} ${location.y} ${location.z} air`);
    }

    // Get a random structure from the filtered array
    const structureConfig =
      availableStructures[Math.floor(Math.random() * availableStructures.length)];
    const offset = structureConfig.centerOffset;

    // Spawn the structure
    await dimension.runCommand(
      `structure load "${structureConfig.name}" ${spawnLocation.x - offset.x} ${
        spawnLocation.y + offset.y
      } ${spawnLocation.z - offset.z}`
    );
  }

  // Helper method to get coordinates for all 4 saplings in a 2x2 formation
  static get2x2Coordinates(
    corner: "bottom-left" | "bottom-right" | "top-left" | "top-right",
    location: Vector3
  ) {
    let bottomLeft, bottomRight, topLeft, topRight;

    // Ensure we're calculating the correct positions based on the detected corner
    switch (corner) {
      case "bottom-left":
        bottomLeft = { x: location.x, y: location.y, z: location.z };
        bottomRight = { x: location.x + 1, y: location.y, z: location.z };
        topLeft = { x: location.x, y: location.y, z: location.z + 1 };
        topRight = { x: location.x + 1, y: location.y, z: location.z + 1 };
        break;
      case "bottom-right":
        bottomRight = { x: location.x + 1, y: location.y, z: location.z };
        bottomLeft = { x: location.x, y: location.y, z: location.z };
        topRight = { x: location.x + 1, y: location.y, z: location.z + 1 };
        topLeft = { x: location.x, y: location.y, z: location.z + 1 };
        break;
      case "top-left":
        topLeft = { x: location.x, y: location.y, z: location.z + 1 };
        topRight = { x: location.x + 1, y: location.y, z: location.z + 1 };
        bottomLeft = { x: location.x, y: location.y, z: location.z };
        bottomRight = { x: location.x + 1, y: location.y, z: location.z };
        break;
      case "top-right":
        topRight = { x: location.x + 1, y: location.y, z: location.z + 1 };
        topLeft = { x: location.x, y: location.y, z: location.z + 1 };
        bottomRight = { x: location.x + 1, y: location.y, z: location.z };
        bottomLeft = { x: location.x, y: location.y, z: location.z };
        break;
    }

    return { bottomLeft, bottomRight, topLeft, topRight };
  }

  // Helper method to check if there's a 2x2 formation from a specific corner
  static async is2x2Formation(
    dimension: Dimension,
    location: Vector3,
    blockId: string,
    corner: "bottom-left" | "bottom-right" | "top-left" | "top-right"
  ): Promise<boolean> {
    let x1: number, z1: number, x2: number, z2: number;

    switch (corner) {
      case "bottom-left":
        x1 = location.x + 1;
        z1 = location.z;
        x2 = location.x;
        z2 = location.z + 1;
        break;
      case "bottom-right":
        x1 = location.x - 1;
        z1 = location.z;
        x2 = location.x;
        z2 = location.z + 1;
        break;
      case "top-left":
        x1 = location.x + 1;
        z1 = location.z;
        x2 = location.x;
        z2 = location.z - 1;
        break;
      case "top-right":
        x1 = location.x - 1;
        z1 = location.z;
        x2 = location.x;
        z2 = location.z - 1;
        break;
    }

    const block1 = dimension.getBlock({ x: x1, y: location.y, z: location.z });
    const block2 = dimension.getBlock({ x: location.x, y: location.y, z: z2 });
    const block3 = dimension.getBlock({ x: x1, y: location.y, z: z2 });

    return block1?.typeId === blockId && block2?.typeId === blockId && block3?.typeId === blockId;
  }

  static getSaplingByIdentifier(id: string): SaplingBlock | undefined {
    return SaplingBlock.blocks.find((sapling) => sapling.config.id === id);
  }
}
