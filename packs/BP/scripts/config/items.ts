import {
  BlockPermutation,
  Dimension,
  Entity,
  EntityDamageCause,
  EntityTypeFamilyComponent,
  EquipmentSlot,
  ItemStack,
  Player,
  system,
  world,
} from "@minecraft/server";
import { EventItem } from "../modules/class/items/eventItem";
import { ItemBehavior } from "../modules/itemModule";
import {
  addItemToInventory,
  decreaseItemAmountInHand,
  decreaseItemDurabilityInHand,
  getCardinalDirection,
  getItemCountInInventory,
  removeItemFromInventory,
  setItemInSlot,
} from "../modules/helper/utils";
import FormModule from "../modules/formModule";
import {
  nonSolidBlocks,
  transparentBlocks,
} from "../modules/helper/blockTypes";
import { applyEffect } from "../modules/class/effects/effectsManager";
import {
  plantGrowthEffect,
  swimSpeedEffect,
  frostWalkerEffect,
  lavaWalkerEffect,
  doubleJumpEffect,
  stoneExcavatorEffect,
  lumberjackEffect,
  diggingEffect,
  pullEntitiesEffect,
} from "./customEffects";
import { LoreItem } from "../modules/class/items/loreItem";
import { DurabilityItem } from "../modules/class/items/durabilityItem";
import { SwayItem } from "../modules/class/items/swayItem";

export function registerItems() {
  ItemBehavior.registerSubclass("events", EventItem);
  ItemBehavior.registerSubclass("lore", LoreItem);
  ItemBehavior.registerSubclass("durability", DurabilityItem);
  ItemBehavior.registerSubclass(SwayItem);

  // loop_file tool_set

  ItemBehavior.initialize();
}
