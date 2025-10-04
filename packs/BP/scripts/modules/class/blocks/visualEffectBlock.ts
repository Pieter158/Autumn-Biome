import { Block, BlockComponentTickEvent, system, Vector3, world } from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { playSoundInDimension } from "../../helper/utils";

// VisualEffectBlock class defines blocks that emit sounds and particles with a configurable chance and interval.

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    visualEffects?: Omit<VisualEffectBlockOptions, "id">;
  }
}

export interface VisualEffectBlockOptions {
  id: string; // The block's unique identifier
  sound?: {
    id: string; // The sound effect ID
    chance: number; // The chance to play the sound each interval
    interval: number; // The interval (in seconds) between sound plays
    range?: number; // The distance at which the sound can be heard (default: 16 blocks)
    conditions?: (block: Block) => boolean; // Optional conditions to determine if this sound should play
  }[];
  particles?: {
    id: string; // The particle effect ID
    chance: number; // The chance to spawn the particle each interval
    interval: number; // The interval (in seconds) between particle spawns
    location?: Vector3; // Location relative to block center, adjusted by cardinal direction
    conditions?: (block: Block) => boolean; // Optional conditions to determine if this particle should spawn
  }[];
  conditions?: (block: Block) => boolean; // Global conditions to determine if any effects should be applied
}

export class VisualEffectBlock {
  private static readonly blocks: VisualEffectBlock[] = [];

  // Constructor to initialize a VisualEffectBlock with its properties
  constructor(public readonly config: VisualEffectBlockOptions) {}

  // Method to register a VisualEffectBlock
  static registerBehavior(config: VisualEffectBlockOptions): void {
    const block = new VisualEffectBlock(config);
    VisualEffectBlock.blocks.push(block);
  }

  // Map to store the last tick when effects (sound/particles) were applied
  static lastEffectTick = new Map<string, number>();

  // Map to store timeout IDs for cleanup when the block is broken
  static timeoutIds = new Map<string, number[]>();

  // Initialization method to register the custom visual effect block component
  static initialize(): void {
    // Subscribe to the world initialization event to register the custom block component
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(`${namespace}:effect_emitter`, {
        onTick: (event) => this.handleTick(event), // Handle the block's tick event
      });
    });

    // Listen for block destruction events to clear any scheduled effects
    world.afterEvents.playerBreakBlock.subscribe((event) => {
      this.clearTimeouts(event.block); // Clear scheduled timeouts when the block is destroyed
    });
  }

  // Method to handle the block's tick event and apply effects
  static handleTick(event: BlockComponentTickEvent) {
    const block = event.block; // The block that triggered the tick event
    if (!block) return;

    // Get the registered VisualEffectBlock for this block type
    const effectBlock = this.getEffectsForBlock(block.typeId);
    if (!effectBlock) return;

    // Check if the block meets the optional conditions for emitting effects
    if (effectBlock.config.conditions && !effectBlock.config.conditions(block)) return;

    // Apply sound and particle effects to the block
    this.applyEffects(block, effectBlock);
  }

  // Helper method to retrieve the VisualEffectBlock by its type ID
  static getEffectsForBlock(typeId: string): VisualEffectBlock | undefined {
    return VisualEffectBlock.blocks.find((b) => b.config.id === typeId); // Return the block if found
  }

  // Method to apply sound and particle effects based on the block's configuration
  static applyEffects(block: Block, effectBlock: VisualEffectBlock) {
    const currentTick = system.currentTick; // Get the current tick
    const blockKey = `${block.location.x},${block.location.y},${block.location.z}`; // Unique key for the block's location

    if (effectBlock.config.sound) {
      // Handle sound effects
      effectBlock.config.sound.forEach((sound) => {
        const soundKey = `${blockKey}:sound:${sound.id}`; // Key for storing the last sound tick
        const lastSoundTick = this.lastEffectTick.get(soundKey) || 0;

        // This condition will be true on the first tick because lastSoundTick is 0
        if (lastSoundTick === 0 || currentTick - lastSoundTick >= sound.interval * 20) {
          if (Math.random() < sound.chance) {
            if (!sound.conditions || sound.conditions(block)) {
              // Sound will play immediately on first tick if conditions pass
              playSoundInDimension(block.dimension, block.location, {
                id: sound.id,
                pitch: 1,
                volume: 1,
                range: sound.range,
              });
              this.lastEffectTick.set(soundKey, currentTick);
            }
          }
        }
      });
    }

    // Handle particle effects
    if (effectBlock.config.particles) {
      effectBlock.config.particles.forEach((particle) => {
        const particleKey = `${blockKey}:particle:${particle.id}:${particle.location?.x ?? 0}:${
          particle.location?.y ?? 0
        }:${particle.location?.z ?? 0}`; // Unique key for each particle location
        const lastParticleTick = this.lastEffectTick.get(particleKey) || 0;

        // Check if it's time to spawn the particle (first time or interval has passed)
        if (lastParticleTick === 0 || currentTick - lastParticleTick >= particle.interval * 20) {
          if (Math.random() < particle.chance) {
            if (!particle.conditions || particle.conditions(block)) {
              // Get block's cardinal direction
              const blockPermutation = block.permutation;

              // Calculate particle location
              let particleLocation = block.center();

              if (particle.location) {
                // Adjust location based on block's cardinal direction
                const adjustedLocation = this.adjustLocationForDirection(
                  particle.location,
                  blockPermutation
                );
                particleLocation = {
                  x: block.center().x + adjustedLocation.x,
                  y: block.center().y + adjustedLocation.y,
                  z: block.center().z + adjustedLocation.z,
                };
              }

              // Spawn the particle and update the last tick
              block.dimension.spawnParticle(particle.id, particleLocation);
              this.lastEffectTick.set(particleKey, currentTick);
            }
          }
        }
      });
    }
  }

  // Helper method to adjust particle location based on block's cardinal direction
  private static adjustLocationForDirection(location: Vector3, permutation: any): Vector3 {
    // Default to original location if no permutation or direction property
    if (!permutation || !permutation.getState) {
      return location;
    }

    try {
      // Try to get the block's facing direction from common property names
      const direction =
        permutation.getState("minecraft:cardinal_direction") ||
        permutation.getState("facing_direction") ||
        permutation.getState("direction");

      if (!direction) return location;

      // Adjust coordinates based on cardinal direction
      switch (direction) {
        case "north":
          return location; // Default orientation (no change needed)
        case "east":
          return { x: -location.z, y: location.y, z: location.x };
        case "south":
          return { x: -location.x, y: location.y, z: -location.z };
        case "west":
          return { x: location.z, y: location.y, z: -location.x };
        default:
          return location;
      }
    } catch (error) {
      // Return original location if any error occurs
      return location;
    }
  }

  // Helper method to store timeout IDs for a block to be cleared later
  static storeTimeout(blockKey: string, timeoutId: number) {
    if (!this.timeoutIds.has(blockKey)) {
      this.timeoutIds.set(blockKey, []); // Initialize an array if this block has no timeouts yet
    }
    this.timeoutIds.get(blockKey)!.push(timeoutId); // Store the timeout ID
  }

  // Method to clear scheduled effects (timeouts) when the block is destroyed
  static clearTimeouts(block: Block) {
    const blockKey = `${block.location.x},${block.location.y},${block.location.z}`; // Key for the block's location
    const timeouts = this.timeoutIds.get(blockKey); // Get the stored timeout IDs for this block
    if (timeouts) {
      timeouts.forEach((timeoutId) => {
        system.clearRun(timeoutId); // Clear each scheduled timeout
      });
      this.timeoutIds.delete(blockKey); // Remove the block's timeouts from storage
    }
  }

  // Helper method to check if a block still exists
  private static blockExists(block: Block): boolean {
    try {
      const currentBlock = block.dimension.getBlock(block.location);
      return currentBlock?.typeId === block.typeId;
    } catch (error) {
      return false;
    }
  }
}
