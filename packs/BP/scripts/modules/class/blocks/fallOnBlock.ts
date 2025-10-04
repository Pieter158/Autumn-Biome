import {
  BlockComponentEntityFallOnEvent,
  BlockComponentOnPlaceEvent,
  BlockComponentPlayerBreakEvent,
  BlockComponentStepOnEvent,
  BlockExplodeAfterEvent,
  BlockPermutation,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    stepOn?: Omit<StepOnBlockOptions, "id">;
  }
}

export interface StepOnBlockOptions {
  id: string;
  code?: (event: BlockComponentStepOnEvent) => void;
}

// VineBlock class handles the behavior of vine-like blocks that can connect when placed or change state when destroyed.
export class StepOnBlock {
  private static readonly blocks: StepOnBlock[] = [];

  // Constructor to initialize the FallOnBlock class with its properties
  constructor(public readonly config: StepOnBlockOptions) {}

  // Method to register a FallOnBlock
  static registerBehavior(config: StepOnBlockOptions): void {
    const block = new StepOnBlock(config);
    StepOnBlock.blocks.push(block);
  }

  // Method to get a registered block by its ID
  static getBlock(id: string): StepOnBlock | undefined {
    return this.blocks.find((block) => block.config.id === id);
  }

  // Initialization method to register the custom vine block component and related events
  static initialize(): void {
    // Subscribe to the world initialization event to register the custom block component
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:step_on`, {
        // Handle event when a vine block is placed
        onStepOn: (event) => {
          const block = StepOnBlock.getBlock(event.block.typeId);
          if (!block) return;

          // Execute the code associated with the block when an entity falls on it
          if (block.config.code) {
            block.config.code(event);
          }
        },
      });
    });
  }
}
