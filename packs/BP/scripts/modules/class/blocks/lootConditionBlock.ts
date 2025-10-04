import {
  EquipmentSlot,
  GameMode,
  ItemEnchantableComponent,
  ItemStack,
  system,
  world,
} from "@minecraft/server";
import { getItemInSlot, ItemFilter, filterItem } from "../../helper/utils";

declare module "../../blockModule" {
  interface BlockBehaviorProperties {
    loot?: Omit<LootConditionBlockOptions, "id">;
  }
}

interface WeightedLootItem {
  id: string;
  weight: number;
  count: number;
}

interface LootItem {
  dropItemId: string | WeightedLootItem[];
  count: number;
  items?: ItemFilter;
}

interface LootConditionBlockOptions {
  id: string;
  items?: string[] | ItemFilter;
  lootTable?: LootItem[];
  fortuneMultiplier?: boolean;
  countMultiplier?: boolean;
}

export class LootConditonBlock {
  private static readonly blocks: LootConditonBlock[] = [];

  constructor(private readonly config: LootConditionBlockOptions) {}

  static registerBehavior(config: LootConditionBlockOptions): void {
    const block = new LootConditonBlock(config);
    this.blocks.push(block);
  }

  static initialize(): void {
    world.beforeEvents.playerBreakBlock.subscribe((event) => {
      const block = event.block;
      const blockConfig = this.blocks.find((b) => b.config.id === block.typeId);

      if (!blockConfig) return;

      const player = event.player;
      if (player.getGameMode() === GameMode.Creative) return;

      const item = getItemInSlot(player, EquipmentSlot.Mainhand);
      // Check if the required item is used to break the block
      if (blockConfig.config.items) {
        if (Array.isArray(blockConfig.config.items)) {
          if (!item || !blockConfig.config.items.includes(item.typeId)) return;
        } else {
          if (!filterItem(item, blockConfig.config.items)) return;
        }
      }

      const lootTable = blockConfig.config.lootTable ?? [];
      const location = block.center();
      const dimension = block.dimension;
      const enchantment = item?.getComponent(
        "minecraft:enchantable"
      ) as ItemEnchantableComponent;
      const blockStateCount = block.permutation.getState(
        "[NAMESPACE]:count"
      ) as number;

      if (enchantment) {
        const silktouch = enchantment.getEnchantment("minecraft:silk_touch");
        if (silktouch) return;
      }

      // Check fortune enchantment
      const fortuneLevel =
        enchantment?.getEnchantment("minecraft:fortune")?.level ?? 0;
      const canUseFortuneMultiplier =
        blockConfig.config.fortuneMultiplier && fortuneLevel > 0;

      system.runTimeout(() => {
        // Track if any item drops successfully matched a filter
        let anyMatched = false;

        // Process each loot item
        lootTable.forEach((loot) => {
          // Check if this loot entry should be processed based on the tool used
          let shouldDrop = !loot.items; // Default to true if no item filter

          if (loot.items) {
            shouldDrop = filterItem(item, loot.items);
          }

          if (!shouldDrop) return;
          anyMatched = true;

          // Calculate count with fortune if applicable
          const count =
            blockStateCount ??
            (canUseFortuneMultiplier ? loot.count + fortuneLevel : loot.count);

          // Handle weighted loot items
          if (Array.isArray(loot.dropItemId)) {
            const weightedItems = loot.dropItemId;
            const totalWeight = weightedItems.reduce(
              (sum, item) => sum + item.weight,
              0
            );
            const randomValue = Math.random() * totalWeight;

            let cumulativeWeight = 0;
            for (const weightedItem of weightedItems) {
              cumulativeWeight += weightedItem.weight;
              if (randomValue <= cumulativeWeight) {
                if (weightedItem.id !== "minecraft:air") {
                  dimension.spawnItem(
                    new ItemStack(weightedItem.id, weightedItem.count || count),
                    location
                  );
                }
                break;
              }
            }
          } else {
            // Simple drop
            dimension.spawnItem(
              new ItemStack(loot.dropItemId, count),
              location
            );
          }
        });

        // If no matches were found and there are loot entries with includes/excludes,
        // this means we should drop a default item with no item restriction
        if (!anyMatched && lootTable.length > 0) {
          // Find an entry with no item restrictions to use as fallback
          const defaultLoot = lootTable.find((entry) => !entry.items);
          if (defaultLoot) {
            const count = blockStateCount ?? defaultLoot.count;
            if (typeof defaultLoot.dropItemId === "string") {
              dimension.spawnItem(
                new ItemStack(defaultLoot.dropItemId, count),
                location
              );
            }
          }
        }
      }, 1);
    });
  }
}
