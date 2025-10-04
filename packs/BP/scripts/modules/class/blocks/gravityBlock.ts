import { Block, Dimension, Entity, EntityDamageCause, ItemStack, system, world } from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { BlockState } from '../../blockModule';


declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    gravity?: Omit<GravityBlockOptions, "id">;
  }
}

export interface GravityBlockOptions {
  id: string;
  entity: { id: string; events?: string[] };
  states?: BlockState[];
  onLand?: GravityBlockOnLandOptions;
  trigger?: GravityBlockTriggerOptions;
}

interface GravityBlockOnLandOptions {
  transform: {
    block?: string;
    item?: string;
  }
  damage?: number;
  particles?: string[];
  sound?: string;
}

interface GravityBlockTriggerOptions {
  projectileHit?: boolean;
  stickToBlocks?: string[] | "all";
  stickToFace?: "top" | "bottom" | "north" | "south" | "east" | "west" | "sides" | "all";
}

export class GravityBlock {
  private static readonly blocks: GravityBlock[] = [];

  constructor(public readonly config: GravityBlockOptions) {}

  static registerBehavior(config: GravityBlockOptions): void {
    const block = new GravityBlock(config);
    this.blocks.push(block);
  }

  static initialize(): void {
    // Handle block break event
    world.afterEvents.playerBreakBlock.subscribe((event) => {
      const destroyedBlock = event.block;
      const dimension = event.player.dimension;
      GravityBlock.blocks.forEach((registeredBlock) => {
        GravityBlock.handleBlockDestruction(registeredBlock, destroyedBlock, dimension);
      });
    });

    // Handle projectile hit event
    world.afterEvents.projectileHitBlock.subscribe((event) => {
      const hitBlock = event.getBlockHit().block;
      const dimension = event.dimension;

      GravityBlock.blocks.forEach((block) => {
        try {
        this.handleBlockHit(block, hitBlock, dimension);
        } catch (error) {}
      });
    });
  }

  static isMatchingBlock(registeredBlock: GravityBlock, targetBlock: Block): boolean {
    if (targetBlock.typeId !== registeredBlock.config.id) {
      return false;
    }

    // Check block states if defined
    if (registeredBlock.config.states) {
      const blockStates = targetBlock.permutation.getAllStates();
      for (const blockState of registeredBlock.config.states) {
        if (blockStates[blockState.state] !== blockState.value) {
          return false;
        }
      }
    }

    return true;
  }

  static handleBlockDestruction(
    registeredBlock: GravityBlock,
    destroyedBlock: Block,
    dimension: any
  ): void {
    this.handleAdjacentBlocks(registeredBlock, destroyedBlock, dimension);

    const surroundingBlocks = this.getSurroundingBlocks(destroyedBlock, dimension);

    let entitySpawned = false;

    surroundingBlocks.forEach(({ block: adjacentBlock, face }) => {
      if (!entitySpawned && this.isMatchingBlock(registeredBlock, adjacentBlock)) {
        if (this.shouldTriggerFall(registeredBlock, destroyedBlock, face)) {
          const location = this.getEntitySpawnLocation(adjacentBlock);
          system.runTimeout(() => {
            const entity = dimension.spawnEntity(registeredBlock.config.entity.id, location);

            // Trigger all provided events on the entity
            registeredBlock.config.entity.events?.forEach((event) => {
              entity.triggerEvent(event);
            });

            adjacentBlock.setType("minecraft:air");

            this.monitorEntity(registeredBlock, entity);

            entitySpawned = true;
          }, 1);
        }
      }
    });
  }

  static handleBlockHit(registeredBlock: GravityBlock, hitBlock: Block, dimension: any): void {
    // First, handle any blocks below the hit block
    this.handleAdjacentHitBlocks(registeredBlock, hitBlock, dimension);

    // Then, make the hit block itself fall
    if (this.isMatchingBlock(registeredBlock, hitBlock)) {
      const location = this.getEntitySpawnLocation(hitBlock);
      system.runTimeout(() => {
        const entity = dimension.spawnEntity(registeredBlock.config.entity.id, location);

        // Trigger all provided events on the entity
        registeredBlock.config.entity.events?.forEach((event) => {
          entity.triggerEvent(event);
        });

        hitBlock.setType("minecraft:air");

        this.monitorEntity(registeredBlock, entity);
      }, 1);
    }
  }

  static triggerBlockFall(registeredBlock: GravityBlock, block: Block, dimension: any): void {
    const location = this.getEntitySpawnLocation(block);

    const entity = dimension.spawnEntity(registeredBlock.config.entity.id, location);

    // Trigger all provided events on the entity
    registeredBlock.config.entity.events?.forEach((event) => {
      entity.triggerEvent(event);
    });

    // Set the block to air after spawning the entity
    block.setType("minecraft:air");

    // Monitor the entity after it falls
    this.monitorEntity(registeredBlock, entity);
  }

  static handleAdjacentBlocks(registeredBlock: GravityBlock, block: Block, dimension: Dimension) {
    if (!block.below()) return;

    if (block.below()?.typeId === registeredBlock.config.id) {
      this.handleBlockDestruction(registeredBlock, block.below()!, dimension);
    }
  }

  static handleAdjacentHitBlocks(
    registeredBlock: GravityBlock,
    block: Block,
    dimension: Dimension
  ) {
    // Check if there's a block below and handle it first
    const blockBelow = block.below();
    if (blockBelow && blockBelow.typeId === registeredBlock.config.id) {
      this.handleBlockHit(registeredBlock, blockBelow, dimension); // Handle the block below recursively
    }
  }

  static getSurroundingBlocks(block: Block, dimension: any): { block: Block; face: string }[] {
    const positions = [
      { offset: { x: 0, y: 1, z: 0 }, face: "top" },
      { offset: { x: 0, y: -1, z: 0 }, face: "bottom" },
      { offset: { x: 1, y: 0, z: 0 }, face: "east" },
      { offset: { x: -1, y: 0, z: 0 }, face: "west" },
      { offset: { x: 0, y: 0, z: 1 }, face: "south" },
      { offset: { x: 0, y: 0, z: -1 }, face: "north" },
    ];

    return positions.map(({ offset, face }) => ({
      block: dimension.getBlock({
        x: block.location.x + offset.x,
        y: block.location.y + offset.y,
        z: block.location.z + offset.z,
      }),
      face,
    }));
  }

  static shouldTriggerFall(
    registeredBlock: GravityBlock,
    destroyedBlock: Block,
    face: string
  ): boolean {
    if (registeredBlock.config.trigger?.stickToBlocks) {
      if (
        registeredBlock.config.trigger.stickToBlocks !== "all" &&
        !registeredBlock.config.trigger.stickToBlocks.includes(destroyedBlock.typeId)
      ) {
        return false;
      }
    }

    if (registeredBlock.config.trigger?.stickToFace) {
      if (registeredBlock.config.trigger.stickToFace === "all") {
        return true;
      }
      if (registeredBlock.config.trigger.stickToFace === "sides") {
        if (["north", "south", "east", "west"].includes(face)) {
          return true;
        } else {
          return false;
        }
      } else if (registeredBlock.config.trigger.stickToFace !== face) {
        return false;
      }
    }

    return true;
  }

  static monitorEntity(block: GravityBlock, entity: Entity): void {
    const intervalId = system.runInterval(() => {
      if (!entity.isValid) {
        system.clearRun(intervalId);
        return;
      }

      if (entity.isValid && !entity.isFalling) {
        system.runTimeout(() => {
          if (entity.isValid) {
            GravityBlock.handleOnLandActions(block, entity);
            entity.triggerEvent(`${namespace}:despawn`);
          }
        }, 5);
      }
    }, 1);
  }

  static handleOnLandActions(block: GravityBlock, entity: Entity): void {
    const { transform, damage, particles, sound } = block.config.onLand || {};

    // Handle block transformation
    if (transform) {
      const targetLocation = entity.location;
      const targetBlock = entity.dimension.getBlock(targetLocation)!;

      if (transform.block) {
        // If there's a block transform, set it at the current location
        if (targetBlock.typeId === "minecraft:air") {
          targetBlock.setType(transform.block);
        } else {
          const aboveTargetLocation = {
            x: targetLocation.x,
            y: targetLocation.y + 1,
            z: targetLocation.z,
          };
          const aboveTargetBlock = entity.dimension.getBlock(aboveTargetLocation)!;
          if (aboveTargetBlock.typeId === "minecraft:air") {
            aboveTargetBlock.setType(transform.block);
          }
        }
      }

      // Handle item transformation
      if (transform.item) {
        // Spawn the item at the entity's current location
        const itemLocation = {
          x: targetLocation.x,
          y: targetLocation.y,
          z: targetLocation.z,
        };

        entity.dimension.spawnItem(new ItemStack(transform.item), itemLocation);
      }
    }

    // Apply damage to nearby entities if specified
    if (damage) {
      entity.dimension
        .getEntities({
          maxDistance: 3,
          location: entity.location,
        })
        .forEach((nearbyEntity) => {
          nearbyEntity.applyDamage(damage, { cause: EntityDamageCause.fall });
        });
    }

    // Spawn particles if specified
    if (particles) {
      particles.forEach((particle) => {
        entity.dimension.spawnParticle(particle, entity.location);
      });
    }

    // Play sound if specified
    if (sound) {
      entity.dimension.playSound(sound, entity.location);
    }
  }

  static getEntitySpawnLocation(block: Block) {
    return {
      x: block.location.x + 0.5,
      y: block.location.y,
      z: block.location.z + 0.5,
    };
  }
}
