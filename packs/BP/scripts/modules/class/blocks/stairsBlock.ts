import {
  system,
  world,
  BlockPermutation,
  Block,
  BlockComponentOnPlaceEvent,
  BlockComponentPlayerBreakEvent,
  PlayerBreakBlockAfterEvent,
  PlayerPlaceBlockAfterEvent,
  PistonActivateAfterEvent,
  ExplosionAfterEvent,
  BlockComponentPlayerPlaceBeforeEvent,
} from "@minecraft/server";
import { namespace } from "../../../config/_config";

export class StairsBlock {
  static type = `${namespace}:type`;
  static tag = `${namespace}:stairs`;
  static componentName = `${namespace}:stairs`;
  static blocker = `${namespace}:stairs_collision`;

  static initialize(): void {
    world.afterEvents.playerPlaceBlock.subscribe((eventData) => {
      // Only update neighbors if it's not a collision block
      if (eventData.block.typeId !== StairsBlock.blocker) {
        updateNeighbors(eventData.block);
      }
    });
    world.beforeEvents.playerBreakBlock.subscribe((eventData) => {
      // Only update neighbors if it's not a collision block
      if (eventData.block.typeId !== StairsBlock.blocker) {
        updateNeighbors(eventData.block);
      }
    });
    world.afterEvents.playerBreakBlock.subscribe((eventData) => {
      const block = eventData.block;
      // Skip if it's a collision block
      if (block.typeId === StairsBlock.blocker) return;

      for (const neighbor of [block.above(), block.below()]) {
        if (neighbor?.hasTag(StairsBlock.tag)) {
          system.run(() => update(neighbor));
        }
      }
    });
    world.afterEvents.pistonActivate.subscribe((eventData) => {
      const { piston, isExpanding } = eventData;
      const attachedBlocks = piston.getAttachedBlocks();
      const updatedPositions = new Set<string>();

      for (const block of attachedBlocks) {
        updateBlocker(block);

        for (const neighbor of getNeighbors(block).slice(1)) {
          if (
            !neighbor ||
            neighbor.typeId === StairsBlock.blocker ||
            (!block.typeId.includes("minecraft") && !block.typeId.includes("stairs")) ||
            !neighbor.hasTag(StairsBlock.tag)
          )
            continue;

          const key = `${neighbor.location.x},${neighbor.location.y},${neighbor.location.z}`;
          if (updatedPositions.has(key)) continue;

          updatedPositions.add(key);
          system.run(() => {
            update(neighbor);
          });
        }
      }
    });
    world.afterEvents.explosion.subscribe((eventData) => {
      const impactedBlocks = eventData.getImpactedBlocks();
      const updatedPositions = new Set<string>();

      for (const block of impactedBlocks) {
        updateBlocker(block);
        for (const neighbor of getNeighbors(block).slice(1)) {
          if (
            !neighbor ||
            neighbor.typeId === StairsBlock.blocker ||
            (!block.typeId.includes("minecraft") && !block.typeId.includes("stairs")) ||
            !neighbor.hasTag(StairsBlock.tag)
          )
            continue;

          const key = `${neighbor.location.x},${neighbor.location.y},${neighbor.location.z}`;
          if (updatedPositions.has(key)) continue;

          updatedPositions.add(key);
          system.run(() => {
            update(neighbor);
          });
        }
      }
    });
    system.beforeEvents.startup.subscribe((event) => {
      event.blockComponentRegistry.registerCustomComponent(StairsBlock.componentName, {
        // Handle events before a player places a block
        beforeOnPlayerPlace(event: BlockComponentPlayerPlaceBeforeEvent) {
          const block = event.block;

          // Only modify stairs blocks
          if (!event.permutationToPlace.hasTag(StairsBlock.tag)) return;

          // Calculate the correct state based on neighbors
          const north = block.north();
          const south = block.south();
          const east = block.east();
          const west = block.west();

          const direction = event.permutationToPlace.getState("minecraft:cardinal_direction");
          const stairHalf = event.permutationToPlace.getState("minecraft:vertical_half");

          function checkHalf(block: Block | undefined): string | undefined {
            if (!block || block.typeId === StairsBlock.blocker) return undefined;
            return block?.permutation.getState("minecraft:vertical_half") as string | undefined;
          }

          function checkDirection(block: Block | undefined): string | undefined {
            if (!block || block.typeId === StairsBlock.blocker) return undefined;
            return block?.permutation.getState("minecraft:cardinal_direction") as
              | string
              | undefined;
          }

          function vanillaValid(neighbor: Block | undefined, direction: string): boolean {
            if (!neighbor || neighbor.typeId === StairsBlock.blocker) return false;
            const upside = neighbor?.permutation.getState("upside_down_bit");
            const weirdo = neighbor?.permutation.getState("weirdo_direction");

            let parity: string;
            switch (weirdo) {
              case 0:
                parity = "east";
                break;
              case 1:
                parity = "west";
                break;
              case 2:
                parity = "south";
                break;
              case 3:
                parity = "north";
                break;
              default:
                return false;
            }

            return (
              parity === direction &&
              ((upside === false && stairHalf === "bottom") ||
                (upside === true && stairHalf === "top"))
            );
          }

          function validNeighbor(neighbor: Block | undefined, direction: string): boolean {
            if (!neighbor || neighbor.typeId === StairsBlock.blocker) return false;
            return (
              vanillaValid(neighbor, direction) ||
              (checkHalf(neighbor) === stairHalf && checkDirection(neighbor) === direction)
            );
          }

          let toPlace = 1;

          if (direction === "north") {
            if (validNeighbor(north, "west")) toPlace = 4;
            else if (validNeighbor(north, "east")) toPlace = 5;
            else if (validNeighbor(south, "west")) toPlace = 2;
            else if (validNeighbor(south, "east")) toPlace = 3;
            else if (
              !(checkHalf(north) === stairHalf || checkHalf(south) === stairHalf) ||
              (validNeighbor(west, "north") && validNeighbor(north, "east")) ||
              (validNeighbor(east, "north") && validNeighbor(north, "west"))
            )
              toPlace = 1;
          }
          if (direction === "south") {
            if (validNeighbor(north, "west")) toPlace = 3;
            else if (validNeighbor(north, "east")) toPlace = 2;
            else if (validNeighbor(south, "west")) toPlace = 4;
            else if (validNeighbor(south, "east")) toPlace = 5;
            else if (
              !(checkHalf(north) === stairHalf || checkHalf(south) === stairHalf) ||
              (validNeighbor(east, "south") && validNeighbor(south, "west")) ||
              (validNeighbor(west, "south") && validNeighbor(south, "east"))
            )
              toPlace = 1;
          }
          if (direction === "west") {
            if (validNeighbor(west, "north")) toPlace = 5;
            else if (validNeighbor(west, "south")) toPlace = 4;
            else if (validNeighbor(east, "north")) toPlace = 3;
            else if (validNeighbor(east, "south")) toPlace = 2;
            else if (
              !(checkHalf(west) === stairHalf || checkHalf(east) === stairHalf) ||
              (validNeighbor(south, "west") && validNeighbor(west, "north")) ||
              (validNeighbor(north, "west") && validNeighbor(west, "south"))
            )
              toPlace = 1;
          }
          if (direction === "east") {
            if (validNeighbor(west, "north")) toPlace = 2;
            else if (validNeighbor(west, "south")) toPlace = 3;
            else if (validNeighbor(east, "north")) toPlace = 5;
            else if (validNeighbor(east, "south")) toPlace = 4;
            else if (
              !(checkHalf(west) === stairHalf || checkHalf(east) === stairHalf) ||
              (validNeighbor(north, "east") && validNeighbor(east, "south")) ||
              (validNeighbor(south, "east") && validNeighbor(east, "north"))
            )
              toPlace = 1;
          }

          // Set the correct state before placing
          event.permutationToPlace = event.permutationToPlace.withState(StairsBlock.type, toPlace);
        },
        onPlace(event) {
          const { block } = event;

          if (block.hasTag(StairsBlock.tag)) {
            for (const neighbor of getNeighbors(block).slice()) {
              if (neighbor?.hasTag(StairsBlock.tag) && neighbor.typeId !== StairsBlock.blocker) {
                system.run(() => update(neighbor));
              } else if (
                neighbor &&
                neighbor.typeId !== StairsBlock.blocker &&
                neighbor.typeId.includes("minecraft:") &&
                neighbor.typeId.includes("stairs")
              ) {
                system.run(() => update(block));
              }
            }
          } else {
            // This is a collision block - check if the corresponding stairs block exists
            const half = block.permutation.getState("minecraft:vertical_half");
            const target = half === "bottom" ? block.below() : block.above();

            if (!target?.hasTag(StairsBlock.tag)) {
              block.setPermutation(BlockPermutation.resolve("minecraft:air"));
            }
          }
        },
        onPlayerBreak(event) {
          const { block } = event;
          if (block.typeId === StairsBlock.blocker) return;
          updateBlocker(block);
          for (const neighbor of getNeighbors(block)) {
            if (neighbor?.hasTag(StairsBlock.tag) && neighbor.typeId !== StairsBlock.blocker) {
              system.run(() => update(neighbor));
            }
          }
        },
      });
    });

    function getNeighbors(block: Block): (Block | undefined)[] {
      return [
        block,
        block.north(),
        block.south(),
        block.east(),
        block.west(),
        block.above(),
        block.below(),
      ];
    }

    function updateNeighbors(block: Block): void {
      // Skip if it's a collision block
      if (block.typeId === StairsBlock.blocker) return;

      if (block.typeId.includes("minecraft") && block.typeId.includes("stairs")) {
        for (const neighbor of getNeighbors(block).slice(1)) {
          if (neighbor?.hasTag(StairsBlock.tag) && neighbor.typeId !== StairsBlock.blocker) {
            system.run(() => update(neighbor));
          }
        }
      }
    }

    function updateBlocker(block: Block): void {
      const above = block.above();
      const below = block.below();
      if (
        above?.typeId === StairsBlock.blocker &&
        above.permutation.getState("minecraft:vertical_half") === "bottom"
      ) {
        above.setPermutation(BlockPermutation.resolve("minecraft:air"));
      } else if (
        below?.typeId === StairsBlock.blocker &&
        below.permutation.getState("minecraft:vertical_half") === "top"
      ) {
        below.setPermutation(BlockPermutation.resolve("minecraft:air"));
      }
    }

    function update(block: Block): void {
      updateBlocker(block);
      if (!block || block.typeId === null || block.typeId === StairsBlock.blocker) return;

      const north = block.north();
      const south = block.south();
      const east = block.east();
      const west = block.west();
      const above = block.above();
      const below = block.below();

      const direction = block.permutation.getState("minecraft:cardinal_direction");
      const stairHalf = block.permutation.getState("minecraft:vertical_half");

      function checkHalf(block: Block | undefined): string | undefined {
        if (!block || block.typeId === StairsBlock.blocker) return undefined;
        return block?.permutation.getState("minecraft:vertical_half") as string | undefined;
      }

      function checkDirection(block: Block | undefined): string | undefined {
        if (!block || block.typeId === StairsBlock.blocker) return undefined;
        return block?.permutation.getState("minecraft:cardinal_direction") as string | undefined;
      }

      function vanillaValid(neighbor: Block | undefined, direction: string): boolean {
        if (!neighbor || neighbor.typeId === StairsBlock.blocker) return false;
        const upside = neighbor?.permutation.getState("upside_down_bit");
        const weirdo = neighbor?.permutation.getState("weirdo_direction");

        let parity: string;
        switch (weirdo) {
          case 0:
            parity = "east";
            break;
          case 1:
            parity = "west";
            break;
          case 2:
            parity = "south";
            break;
          case 3:
            parity = "north";
            break;
          default:
            return false;
        }

        return (
          parity === direction &&
          ((upside === false && stairHalf === "bottom") || (upside === true && stairHalf === "top"))
        );
      }

      function validNeighbor(neighbor: Block | undefined, direction: string): boolean {
        if (!neighbor || neighbor.typeId === StairsBlock.blocker) return false;
        return (
          vanillaValid(neighbor, direction) ||
          (checkHalf(neighbor) === stairHalf && checkDirection(neighbor) === direction)
        );
      }

      let toPlace = 1;

      if (checkDirection(block) === "north") {
        if (validNeighbor(north, "west")) toPlace = 4;
        else if (validNeighbor(north, "east")) toPlace = 5;
        else if (validNeighbor(south, "west")) toPlace = 2;
        else if (validNeighbor(south, "east")) toPlace = 3;
        else if (
          !(checkHalf(north) === stairHalf || checkHalf(south) === stairHalf) ||
          (validNeighbor(west, "north") && validNeighbor(north, "east")) ||
          (validNeighbor(east, "north") && validNeighbor(north, "west"))
        )
          toPlace = 1;
      }
      if (checkDirection(block) === "south") {
        if (validNeighbor(north, "west")) toPlace = 3;
        else if (validNeighbor(north, "east")) toPlace = 2;
        else if (validNeighbor(south, "west")) toPlace = 4;
        else if (validNeighbor(south, "east")) toPlace = 5;
        else if (
          !(checkHalf(north) === stairHalf || checkHalf(south) === stairHalf) ||
          (validNeighbor(east, "south") && validNeighbor(south, "west")) ||
          (validNeighbor(west, "south") && validNeighbor(south, "east"))
        )
          toPlace = 1;
      }
      if (checkDirection(block) === "west") {
        if (validNeighbor(west, "north")) toPlace = 5;
        else if (validNeighbor(west, "south")) toPlace = 4;
        else if (validNeighbor(east, "north")) toPlace = 3;
        else if (validNeighbor(east, "south")) toPlace = 2;
        else if (
          !(checkHalf(west) === stairHalf || checkHalf(east) === stairHalf) ||
          (validNeighbor(south, "west") && validNeighbor(west, "north")) ||
          (validNeighbor(north, "west") && validNeighbor(west, "south"))
        )
          toPlace = 1;
      }
      if (checkDirection(block) === "east") {
        if (validNeighbor(west, "north")) toPlace = 2;
        else if (validNeighbor(west, "south")) toPlace = 3;
        else if (validNeighbor(east, "north")) toPlace = 5;
        else if (validNeighbor(east, "south")) toPlace = 4;
        else if (
          !(checkHalf(west) === stairHalf || checkHalf(east) === stairHalf) ||
          (validNeighbor(north, "east") && validNeighbor(east, "south")) ||
          (validNeighbor(south, "east") && validNeighbor(east, "north"))
        )
          toPlace = 1;
      }

      if (!block.hasTag(StairsBlock.tag)) return;
      block.setPermutation(block.permutation.withState(StairsBlock.type, toPlace));

      //Remove this part if you dont want multi-collision
      const target = stairHalf === "bottom" ? above : below;
      if (
        target &&
        (target.typeId === StairsBlock.blocker ||
          target.isAir ||
          target.typeId === "minecraft:water" ||
          target.typeId.includes("piston_arm"))
      ) {
        let directionState = direction as string;
        if (toPlace === 4) {
          switch (direction) {
            case "north":
              directionState = "west";
              break;
            case "west":
              directionState = "south";
              break;
            default:
              return;
          }
        } else if (toPlace === 5) {
          switch (direction) {
            case "south":
              directionState = "east";
              break;
            case "east":
              directionState = "north";
              break;
            default:
              return;
          }
        }

        let water = false;
        if (
          target.typeId === "minecraft:water" &&
          target.permutation.getState("liquid_depth") === 0
        )
          water = true;
        target.setPermutation(
          BlockPermutation.resolve(StairsBlock.blocker)
            .withState("minecraft:cardinal_direction", directionState)
            .withState("minecraft:vertical_half", stairHalf as string)
            .withState(`${namespace}:corner`, toPlace > 3 ? true : false)
        );
        target.setWaterlogged(water);
      }
    }
  }
}
