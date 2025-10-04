import { Block, BlockComponentPlayerInteractEvent, Player, system, world } from "@minecraft/server";
import { namespace } from "../../../config/_config";


declare module "../../blockModule" {
    interface BlockBehaviorProperties {
      interact?: Omit<InteractBlockOptions, "id">;
    }
  }

export interface InteractBlockOptions {
    id: string;
    action: (block?: Block, player?: Player) => void;
} 

export class InteractBlock {
    private static readonly blocks: InteractBlock[] = [];

    constructor(
        public readonly config: InteractBlockOptions
    ) {}

    static registerBehavior(config: InteractBlockOptions): void {
        const block = new InteractBlock(config);
        this.blocks.push(block);
    }

    static initialize(): void {
        system.beforeEvents.startup.subscribe((event) => {
            event.blockComponentRegistry.registerCustomComponent(`${namespace}:interact`, {
                onPlayerInteract: (event) => {
                    this.interactBlock(event);
                },
            });
        });
    }

    static interactBlock(event: BlockComponentPlayerInteractEvent) {
        const block = event.block;
        const interactBlock = InteractBlock.blocks.find(
            (block) => block.config.id === event.block.typeId
        );

        if (!event.player) return;

        if (interactBlock) {
            interactBlock.config.action(block, event.player);
        }
    }

}