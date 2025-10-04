import {
  BlockComponentOnPlaceEvent,
  BlockComponentPlayerBreakEvent,
  BlockComponentPlayerPlaceBeforeEvent,
  BlockExplodeAfterEvent,
  PlayerBreakBlockAfterEvent,
  PlayerPlaceBlockAfterEvent,
  system,
  world,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { fenceBlocks, nonSolidBlocks } from "../../helper/blockTypes";

export class FenceConnectBlock {
  static tag = `${namespace}:fence_connect`;

  static nonSolidBlocks = fenceBlocks;

  static initialize(): void {
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(
        `${namespace}:fence_connect`,
        {
          // Handle events before a player places a block
          beforeOnPlayerPlace: (event) => this.handleBeforePlacement(event),
          // Handle events when a block is placed
          onPlace: (event) => this.handleOnPlace(event),
          // Handle events when a block is destroyed
          onPlayerBreak: (event) => this.handleOnDestroy(event),
        }
      );
    });
    world.afterEvents.blockExplode.subscribe((event) => {
      this.handleOnDestroy(event);
    });
    world.afterEvents.playerBreakBlock.subscribe((event) => {
      this.handleOnDestroy(event);
    });
    world.afterEvents.playerPlaceBlock.subscribe((event) => {
      this.handleOnPlace(event);
    });
  }

  static handleBeforePlacement(
    event: BlockComponentPlayerPlaceBeforeEvent
  ): void {
    const northBlock = event.block.north();
    const southBlock = event.block.south();
    const eastBlock = event.block.east();
    const westBlock = event.block.west();
    const upBlock = event.block.above();

    if (
      upBlock &&
      !this.nonSolidBlocks.includes(upBlock.typeId) &&
      !upBlock?.hasTag("nonsolid")
    ) {
      if (
        event.permutationToPlace.getState(`${namespace}:connect_up`) !=
        undefined
      ) {
        event.permutationToPlace = event.permutationToPlace.withState(
          `${namespace}:connect_up`,
          true
        );
      }
    }

    if (
      northBlock &&
      !this.nonSolidBlocks.includes(northBlock.typeId) &&
      !northBlock?.hasTag("nonsolid")
    ) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect_north`,
        true
      );
    }
    if (
      southBlock &&
      !this.nonSolidBlocks.includes(southBlock.typeId) &&
      !southBlock?.hasTag("nonsolid")
    ) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect_south`,
        true
      );
    }
    if (
      eastBlock &&
      !this.nonSolidBlocks.includes(eastBlock.typeId) &&
      !eastBlock?.hasTag("nonsolid")
    ) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect_east`,
        true
      );
    }
    if (
      westBlock &&
      !this.nonSolidBlocks.includes(westBlock.typeId) &&
      !westBlock?.hasTag("nonsolid")
    ) {
      event.permutationToPlace = event.permutationToPlace.withState(
        `${namespace}:connect_west`,
        true
      );
    }
  }

  static handleOnPlace(
    event: BlockComponentOnPlaceEvent | PlayerPlaceBlockAfterEvent
  ): void {
    const block = event.block;

    if (block.hasTag("nonsolid")) return;
    if (this.nonSolidBlocks.includes(block.typeId)) return;

    try {
      const northBlock = block.north();
      const southBlock = block.south();
      const eastBlock = block.east();
      const westBlock = block.west();
      const downBlock = block.below();
      if (downBlock && downBlock.hasTag(this.tag)) {
        if (
          downBlock.permutation.getState(`${namespace}:connect_up`) != undefined
        ) {
          downBlock.setPermutation(
            downBlock.permutation.withState(`${namespace}:connect_up`, true)
          );
        }
      }
      if (northBlock && northBlock.hasTag(this.tag)) {
        northBlock.setPermutation(
          northBlock.permutation.withState(`${namespace}:connect_south`, true)
        );
      }
      if (southBlock && southBlock.hasTag(this.tag)) {
        southBlock.setPermutation(
          southBlock.permutation.withState(`${namespace}:connect_north`, true)
        );
      }
      if (eastBlock && eastBlock.hasTag(this.tag)) {
        eastBlock.setPermutation(
          eastBlock.permutation.withState(`${namespace}:connect_west`, true)
        );
      }
      if (westBlock && westBlock.hasTag(this.tag)) {
        westBlock.setPermutation(
          westBlock.permutation.withState(`${namespace}:connect_east`, true)
        );
      }
    } catch (error) {
      // Handle error if needed
    }
  }

  static handleOnDestroy(
    event:
      | BlockComponentPlayerBreakEvent
      | BlockExplodeAfterEvent
      | PlayerBreakBlockAfterEvent
  ): void {
    const block = event.block;

    try {
      const northBlock = block.north();
      const southBlock = block.south();
      const eastBlock = block.east();
      const westBlock = block.west();
      const downBlock = block.below();

      const northConnect = northBlock?.permutation.getState(
        `${namespace}:connect_south`
      );
      const southConnect = southBlock?.permutation.getState(
        `${namespace}:connect_north`
      );
      const eastConnect = eastBlock?.permutation.getState(
        `${namespace}:connect_west`
      );
      const westConnect = westBlock?.permutation.getState(
        `${namespace}:connect_east`
      );
      const upConnect = downBlock?.permutation.getState(
        `${namespace}:connect_up`
      );

      if (downBlock && upConnect) {
        downBlock.setPermutation(
          downBlock.permutation.withState(`${namespace}:connect_up`, false)
        );
      }

      if (northBlock && northConnect) {
        northBlock.setPermutation(
          northBlock.permutation.withState(`${namespace}:connect_south`, false)
        );
      }
      if (southBlock && southConnect) {
        southBlock.setPermutation(
          southBlock.permutation.withState(`${namespace}:connect_north`, false)
        );
      }
      if (eastBlock && eastConnect) {
        eastBlock.setPermutation(
          eastBlock.permutation.withState(`${namespace}:connect_west`, false)
        );
      }
      if (westBlock && westConnect) {
        westBlock.setPermutation(
          westBlock.permutation.withState(`${namespace}:connect_east`, false)
        );
      }
    } catch (error) {}
  }
}
