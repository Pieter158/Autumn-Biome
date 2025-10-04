import {
  Block,
  BlockExplodeAfterEvent,
  ItemStack,
  PlayerBreakBlockAfterEvent,
  system,
  world,
} from "@minecraft/server";
import { BlockBehavior } from "../modules/blockModule";
import { FenceConnectBlock } from "../modules/class/blocks/fenceConnectBlock";
import { FenceGateConnectBlock } from "../modules/class/blocks/fenceGateConnectBlock";
import { VineBlock } from "../modules/class/blocks/vineBlock";
import { TransformBlock } from "../modules/class/blocks/transformBlock";
import { VisualEffectBlock } from "../modules/class/blocks/visualEffectBlock";
import { WallConnectBlock } from "../modules/class/blocks/wallConnectBlock";
import { EventBlock } from "../modules/class/blocks/eventBlock";
import { TallBlock } from "../modules/class/blocks/tallBlock";
import { ConditionCheckBlock } from "../modules/class/blocks/conditionCheckBlock";
import { MultiPlacementBlock } from "../modules/class/blocks/multiPlacementBlock";
import { DisableSilkTouchBlock } from "../modules/class/blocks/disableSilkTouchBlock";
import { MirrorDoorBlock } from "../modules/class/blocks/mirrorDoorBlock";
import { EntityAnimationBlock } from "../modules/class/blocks/entityAnimationBlock";
import { LootConditonBlock } from "../modules/class/blocks/lootConditionBlock";
import { GravityBlock } from "../modules/class/blocks/gravityBlock";
import { namespace } from "./_config";
import { decreaseItemDurabilityInHand } from "../modules/helper/utils";
import { registerSaplingBlocks } from "./presets/sapling";
import { CropBlock } from "../modules/class/blocks/cropBlock";
import { SaplingBlock } from "../modules/class/blocks/saplingBlock";
import { InteractBlock } from "../modules/class/blocks/interactBlock";
import { StairsBlock } from "../modules/class/blocks/stairsBlock";
import { DecayBlock } from "../modules/class/blocks/decayBlock";
import { StepOnBlock } from "../modules/class/blocks/fallOnBlock";
import { LeavierLeafBlock } from "../modules/class/blocks/leavierLeafBlock";
import { CrystalBlock } from "../modules/class/blocks/crystalBlock";
import { registerMineXP } from "./presets/mineXP";
import { ChairConnectBlock } from "../modules/class/blocks/chairConnectBlock";
import { TableConnectBlock } from "../modules/class/blocks/tableConnectBlock";
import { StorageBlock } from "../modules/class/blocks/storageBlock";
import { SeatBlock } from "../modules/class/blocks/seatBlock";
import { MirrorCabinetBlock } from "../modules/class/blocks/mirrorCabinetBlock";
import {
  CabinetHorizontalConnectBlock,
  CabinetVerticalConnectBlock,
} from "../modules/class/blocks/cabinetConnectBlock";
import { VanillaWallBlock } from "../modules/class/blocks/vanillaWallBlock";

export function registerBlocks() {
  BlockBehavior.registerSubclass(MirrorCabinetBlock);
  BlockBehavior.registerSubclass(TableConnectBlock);
  BlockBehavior.registerSubclass(ChairConnectBlock);
  BlockBehavior.registerSubclass(StairsBlock);
  BlockBehavior.registerSubclass(FenceConnectBlock);
  BlockBehavior.registerSubclass(StorageBlock);
  BlockBehavior.registerSubclass(FenceGateConnectBlock);
  BlockBehavior.registerSubclass(WallConnectBlock);
  BlockBehavior.registerSubclass("transform", TransformBlock);
  BlockBehavior.registerSubclass(VineBlock);
  BlockBehavior.registerSubclass(MirrorDoorBlock);
  // BlockBehavior.registerSubclass("visualEffects", VisualEffectBlock);
  BlockBehavior.registerSubclass("events", EventBlock);
  BlockBehavior.registerSubclass(TallBlock);
  // BlockBehavior.registerSubclass("conditionCheck", ConditionCheckBlock);
  BlockBehavior.registerSubclass("multiPlacement", MultiPlacementBlock);
  BlockBehavior.registerSubclass(DisableSilkTouchBlock);
  // BlockBehavior.registerSubclass("entityAnimation", EntityAnimationBlock);
  BlockBehavior.registerSubclass("loot", LootConditonBlock);
  BlockBehavior.registerSubclass("gravity", GravityBlock);
  BlockBehavior.registerSubclass("crop", CropBlock);
  BlockBehavior.registerSubclass("sapling", SaplingBlock);
  BlockBehavior.registerSubclass("interact", InteractBlock);
  BlockBehavior.registerSubclass("decay", DecayBlock);
  BlockBehavior.registerSubclass("stepOn", StepOnBlock);
  BlockBehavior.registerSubclass("leavierLeaf", LeavierLeafBlock);
  BlockBehavior.registerSubclass(CrystalBlock);
  BlockBehavior.registerSubclass("seat", SeatBlock);
  BlockBehavior.registerSubclass(CabinetHorizontalConnectBlock);
  BlockBehavior.registerSubclass(CabinetVerticalConnectBlock);
  BlockBehavior.registerSubclass(VanillaWallBlock);

  registerSaplingBlocks();
  registerMineXP();

  BlockBehavior.register({
    id: "[NAMESPACE]:maple_syrup_log",
    crop: {
      states: 4,
      growthRateMultiplier: 0.04,
      fertilizer: "minecraft:bone_meal",
      interact: [
        {
          triggerState: 4,
          item: "minecraft:glass_bottle",
          transformItem: "[NAMESPACE]:maple_syrup_potion",
          nextState: 1,
          effects: {
            sound: "use.honey_block",
          },
        },
      ],
    },
  });

  BlockBehavior.register({
    id: "[NAMESPACE]:wall_mushrooms",
    multiPlacement: {
      sound: "dig.fungus",
      states: 3,
    },
  });

  BlockBehavior.register({
    id: "[NAMESPACE]:icicles",
    gravity: {
      entity: {
        id: "[NAMESPACE]:fallen_icicles",
      },
      trigger: {
        projectileHit: true,
        stickToBlocks: "all",
        stickToFace: "bottom",
      },
      onLand: {
        transform: {
          block: "minecraft:air",
        },
        damage: 1,
        sound: "fall.amethyst_cluster",
      },
    },
  });

  BlockBehavior.register({
    id: "[NAMESPACE]:thin_ice",
    stepOn: {
      code: (event) => {
        const location = event.block.location;
        system.runTimeout(() => {
          event.block.dimension.runCommand(
            `setblock ${location.x} ${location.y} ${location.z} air destroy`
          );
        }, 2);
      },
    },
    transform: {
      transforms: [
        {
          states: [
            {
              state: "minecraft:vertical_half",
              value: "bottom",
            },
            {
              state: "[NAMESPACE]:combined",
              value: false,
            },
          ],
          face: ["up"],
          adjecentFace: true,
          entityCheck: true,
          takeItem: true,
          transformTo: {
            id: "minecraft:ice",
          },
          item: "[NAMESPACE]:thin_ice",
          sound: "random.glass",
        },
        {
          states: [
            {
              state: "minecraft:vertical_half",
              value: "top",
            },
            {
              state: "[NAMESPACE]:combined",
              value: false,
            },
          ],
          face: ["down"],
          adjecentFace: true,
          entityCheck: true,
          takeItem: true,
          transformTo: {
            id: "minecraft:ice",
          },
          item: "[NAMESPACE]:thin_ice",
          sound: "random.glass",
        },
      ],
    },
  });

  const formatStrippedLogId = (logId: string) => {
    const parts = logId.replace(`${namespace}:`, "").split("_");
    // Handle different cases
    parts.unshift("stripped");
    return `${namespace}:${parts.join("_")}`;
  };

  // loop file insert woodset
  // loop file insert multiplace
  // loop file insert leaves
  // loop file insert tree_set leaves
  // loop file insert block_set
  // loop file insert leavier leaves
  // loop file insert furniture

  BlockBehavior.initialize();
}
