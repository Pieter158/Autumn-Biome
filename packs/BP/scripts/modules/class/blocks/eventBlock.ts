import {
  BlockComponent,
  BlockComponentEntityFallOnEvent,
  BlockComponentOnPlaceEvent,
  BlockExplodeAfterEvent,
  Player,
  PlayerBreakBlockAfterEvent,
  PlayerPlaceBlockAfterEvent,
  Vector3,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    events?: Omit<EventBlockOptions, "id">;
  }
}

export interface EventBlockOptions {
  id: string;
  onPlace?: (event: PlayerPlaceBlockAfterEvent) => void;
  onDestroy?: (event: PlayerBreakBlockAfterEvent | BlockExplodeAfterEvent) => void;
  onStepOn?: (event: BlockComponentEntityFallOnEvent) => void;
}

export class EventBlock {
  private static readonly blocks: EventBlock[] = [];

  // Constructor to initialize the OnEventBlock class with optional o
  constructor(public readonly config: EventBlockOptions) {}

  // Register the event handlers for an item
  static registerBehavior(config: EventBlockOptions): void {
    const eventBlock = new EventBlock(config);
    this.blocks.push(eventBlock);
  }

  // get item
  static getBlock(id: string): EventBlock | undefined {
    return this.blocks.find((block) => block.config.id === id);
  }

  // Initialize the custom event handling system
  static initialize(): void {
    world.afterEvents.playerBreakBlock.subscribe((event) => {
      const block = EventBlock.getBlock(event.brokenBlockPermutation.type.id);
      if (!block) return;

      if (block.config.onDestroy) {
        block.config.onDestroy(event);
      }
    });

    world.afterEvents.playerPlaceBlock.subscribe((event) => {
      const block = EventBlock.getBlock(event.block.type.id);
      if (!block) return;

      if (block.config.onPlace) {
        block.config.onPlace(event);
      }
    });

    world.afterEvents.blockExplode.subscribe((event) => {
      const block = EventBlock.getBlock(event.explodedBlockPermutation.type.id);
      if (!block) return;

      if (block.config.onDestroy) {
        block.config.onDestroy(event);
      }
    });
  }
}
