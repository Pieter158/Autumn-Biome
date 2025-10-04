import {
  BlockComponentPlayerBreakEvent,
  BlockComponentPlayerInteractEvent,
  EquipmentSlot,
  system,
  Vector2,
  Vector3,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { getItemInSlot } from "../../helper/utils";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    seat?: Omit<SeatBlockOptions, "id">;
  }
}

export interface SeatBlockOptions {
  id: string;
  position: Vector3;
}

// SeatBlock class allows a block to function as a seat that players can interact with to sit on.
export class SeatBlock {
  private static readonly blocks: SeatBlock[] = [];

  constructor(public readonly config: SeatBlockOptions) {}

  static registerBehavior(config: { id: string; position: Vector3 }): void {
    const block = new SeatBlock(config);
    SeatBlock.blocks.push(block);
  }

  // Initialization method to register the seat component with the world
  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:seat`, {
        onPlayerInteract: (event) => this.handleSit(event),
        onPlayerBreak: (event) => this.handleDestroy(event),
      });
    });
  }

  // Method to handle player interaction with the seat block (when a player tries to sit)
  static handleSit(event: BlockComponentPlayerInteractEvent) {
    const block = event.block; // The block the player is interacting with
    const player = event.player; // The player interacting with the block

    // Exit if no block or player is present
    if (!block || !player) return;

    const item = getItemInSlot(player, EquipmentSlot.Mainhand);

    if (!block.above()?.hasTag(`${namespace}:cushion`)) {
      if (item?.typeId.endsWith("cushion")) return;
    }

    // Find the SeatBlock data by the block's type ID
    const seatBlock = SeatBlock.blocks.find((b) => b.config.id === block.typeId);

    // Exit if no seat block data is found
    if (!seatBlock) return;

    // Calculate the location where the player should sit based on the seat's position
    const location = {
      x: block.location.x + seatBlock.config.position.x,
      y: block.location.y + seatBlock.config.position.y,
      z: block.location.z + seatBlock.config.position.z,
    };

    // Get the cardinal direction of the block to determine player orientation
    const cardinalDirection = block.permutation.getState("minecraft:cardinal_direction") as string;

    // Get the player's rotation based on the block's direction
    const rotation = this.getRotationFromCardinalDirection(cardinalDirection);

    // Spawn a seat entity at the calculated location
    const entity = block.dimension.spawnEntity(`${namespace}:seat`, location);
    // Set the entity's rotation to match the seat's direction
    entity.setRotation(rotation);
    // Command the player to start riding the seat entity
    entity.runCommand(`/ride ${player.name} start_riding @s`);

    // Run a delayed event to trigger the 'has_rider' event for the seat entity
    system.runTimeout(() => {
      entity.triggerEvent(`${namespace}:has_rider`);
    }, 1);
  }

  static handleDestroy(event: BlockComponentPlayerBreakEvent) {
    const entity = event.block.dimension
      .getEntitiesAtBlockLocation(event.block.location)
      .find((e) => e.typeId === `${namespace}:seat`);
    if (entity) entity.remove();
  }

  // Method to get the rotation (direction) of the seat based on the block's cardinal direction
  static getRotationFromCardinalDirection(cardinalDirection: string): Vector2 {
    // Return rotation values based on the block's cardinal direction
    switch (cardinalDirection) {
      case "north":
        return { x: 0, y: 0 }; // Facing north
      case "south":
        return { x: 0, y: 180 }; // Facing south
      case "east":
        return { x: 0, y: 90 }; // Facing east
      case "west":
        return { x: 0, y: 270 }; // Facing west
      default:
        return { x: 0, y: 0 }; // Default to north-facing if no valid direction is found
    }
  }
}
