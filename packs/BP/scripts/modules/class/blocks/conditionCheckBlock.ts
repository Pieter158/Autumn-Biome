import { Block, BlockComponent, BlockComponentTickEvent, system, world } from "@minecraft/server";
import { BlockState } from "../../blockModule";
import { namespace } from "../../../config/_config";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    conditionCheck?: Omit<ConditionCheckBlockOptions, "id">;
  }
}

export interface ConditionCheckBlockOptions {
  id: string;
  events: ConditionCheckBlockEventProperties[];
}

interface ConditionCheckBlockEventProperties {
  state?: BlockState;
  event: (block: Block) => void;
  condition: (block: Block) => boolean;
}

export class ConditionCheckBlock {
  private static readonly blocks: ConditionCheckBlock[] = [];

  constructor(
    public readonly config: ConditionCheckBlockOptions
  ) {

  }
  static registerBehavior(config: ConditionCheckBlockOptions): void {
    const block = new ConditionCheckBlock(config);
    this.blocks.push(block);
  }

  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:condition_check`, {
        onTick: (event) => {
          this.conditionCheckBlock(event);
        },
      });
    });
  }

  static conditionCheckBlock(event: BlockComponentTickEvent) {
    const block = event.block;
    const conditionCheckBlock = ConditionCheckBlock.blocks.find(
      (block) => block.config.id === event.block.typeId
    );

    // new check for state

    if (conditionCheckBlock) {
      conditionCheckBlock.config.events.forEach((event) => {
        if (event.state && block.permutation.getState(event.state.state) !== event.state.value) {
          return;
        } else {
          if (event.condition(block)) {
            event.event(block);
          }
        }
      });
    }
  }
}
