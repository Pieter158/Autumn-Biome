import { world } from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { wallBlocks } from "../../helper/blockTypes";

export class FenceGateConnectBlock {
  static tag = `${namespace}:fence_gate_connect`;
  static wallBlocks = wallBlocks;

  static initialize(): void {
    world.afterEvents.playerPlaceBlock.subscribe((event) => {
      const block = event.block;
      if (block.hasTag(this.tag)) {
        this.handleFenceGatePlacement(block);
      }
      if (this.wallBlocks.includes(block.typeId)) {
        this.handleWallPlacement(block);
      }
    });

    world.afterEvents.playerBreakBlock.subscribe((event) => {
      const block = event.block;
      const typeId = event.brokenBlockPermutation.type.id;
      if (this.wallBlocks.includes(typeId)) {
        this.handleWallBreak(block);
      }
    });
  }

  private static handleFenceGatePlacement(block: any): void {
    const direction = block.permutation.getState("minecraft:cardinal_direction");
    if (direction === "north" || direction === "south") {
      if (this.isWall(block.east()) || this.isWall(block.west())) {
        this.setLowState(block, true);
      }
    }
    if (direction === "east" || direction === "west") {
      if (this.isWall(block.north()) || this.isWall(block.south())) {
        this.setLowState(block, true);
      }
    }
  }

  private static handleWallPlacement(block: any): void {
    this.updateNeighborLowState(block.north(), "east", "west");
    this.updateNeighborLowState(block.south(), "east", "west");
    this.updateNeighborLowState(block.east(), "north", "south");
    this.updateNeighborLowState(block.west(), "north", "south");
  }

  private static handleWallBreak(block: any): void {
    this.resetNeighborLowState(block.north(), block.north()?.north());
    this.resetNeighborLowState(block.south(), block.south()?.south());
    this.resetNeighborLowState(block.east(), block.east()?.east());
    this.resetNeighborLowState(block.west(), block.west()?.west());
  }

  private static updateNeighborLowState(neighbor: any, dir1: string, dir2: string): void {
    if (
      neighbor?.hasTag(this.tag) &&
      (neighbor.permutation.getState("minecraft:cardinal_direction") === dir1 ||
        neighbor.permutation.getState("minecraft:cardinal_direction") === dir2)
    ) {
      this.setLowState(neighbor, true);
    }
  }

  private static resetNeighborLowState(neighbor: any, nextNeighbor: any): void {
    if (neighbor?.hasTag(this.tag) && !this.isWall(nextNeighbor)) {
      this.setLowState(neighbor, false);
    }
  }

  private static isWall(block: any): boolean {
    return block && this.wallBlocks.includes(block.typeId);
  }

  private static setLowState(block: any, state: boolean): void {
    block.setPermutation(block.permutation.withState(`${namespace}:low`, state));
  }
}
