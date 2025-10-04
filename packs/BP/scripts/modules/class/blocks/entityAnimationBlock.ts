import {
  Block,
  BlockComponentOnPlaceEvent,
  BlockComponentPlayerInteractEvent,
  Entity,
  system,
  Vector3,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    entityAnimation?: Omit<EntityAnimationBlockOptions, "id">;
  }
}

export interface EntityAnimationBlockOptions {
  id: string;
  entity: string;
  time: number;
}

export class EntityAnimationBlock {
  private static readonly blocks: EntityAnimationBlock[] = [];

  constructor(public readonly config: EntityAnimationBlockOptions) {}

  static registerBehavior(config: EntityAnimationBlockOptions): void {
    const block = new EntityAnimationBlock(config);
    this.blocks.push(block);
  }

  static getBlock(id: string): EntityAnimationBlock | undefined {
    return this.blocks.find((block) => block.config.id === id);
  }

  static initialize() {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:entity_animation`, {
        onTick: (event) => {
          const block = EntityAnimationBlock.getBlock(event.block.type.id);
          if (!block) return;

          const config = block.config;

          const existingEntity = event.block.dimension.getEntities({
            location: event.block.location,
            maxDistance: 0.5,
            closest: 1,
          })[0];

          const matchingEntity = config.entity === existingEntity?.typeId;
          if (matchingEntity) {
            system.runTimeout(() => {
              event.block.setPermutation(
                event.block.permutation.withState(`${namespace}:animation`, false)
              );
            }, config.time * 20);
            return;
          }

          const location = {
            x: event.block.location.x + 0.5,
            y: event.block.location.y,
            z: event.block.location.z + 0.5,
          };

          const rotation = event.block.permutation.getState("minecraft:cardinal_direction");
          let entityYaw = 0;

          if (rotation === "north") {
            entityYaw = 0; // 180 degrees = 0.5
          } else if (rotation === "east") {
            entityYaw = 90; // 270 degrees = 0.75
          } else if (rotation === "south") {
            entityYaw = 180; // 0 degrees = 0
          } else if (rotation === "west") {
            entityYaw = 270; // 90 degrees = 0.25
          }

          const entity = event.block.dimension.spawnEntity(config.entity, location);
          entity.setRotation({ x: 0, y: entityYaw });
          system.runTimeout(() => {
            try {
              event.block.setPermutation(
                event.block.permutation.withState(`${namespace}:animation`, false)
              );
              system.runTimeout(() => {
                entity.remove();
              }, 1);
            } catch (e) {}

          }, config.time * 20);
        },
      });
    });
  }
}
