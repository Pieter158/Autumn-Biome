import { PlayerBreakBlockAfterEvent } from "@minecraft/server";
import { BlockBehavior } from "../../modules/blockModule";

export function registerMineXP() {
  const oreMineXP = [
    {
      id: "[NAMESPACE]:ruby_ore",
      xp: [3, 6],
    },
    {
      id: "[NAMESPACE]:deepshard_ore",
      xp: [0, 2],
    },
  ];

  // Tier system configuration
  const TOOL_TIERS = {
    wood: 0,
    stone: 1,
    gold: 0,
    copper: 1,
    iron: 2,
    diamond: 3,
    netherite: 4,
  } as const;

  type ToolTier = keyof typeof TOOL_TIERS;

  // Helper function to get tool tier from item tags
  function getToolTier(itemTags: string[] | undefined): number {
    if (!itemTags) return -1; // No tool = can't mine tier-restricted blocks

    for (const tag of itemTags) {
      if (tag.includes("_tier")) {
        const tierName = tag
          .replace("minecraft:", "")
          .replace("_tier", "") as ToolTier;
        if (tierName in TOOL_TIERS) {
          return TOOL_TIERS[tierName];
        }
      }
    }
    return -1; // No tier tag found
  }

  // Helper function to get required tier from block tags
  function getRequiredTier(blockTags: string[]): number {
    for (const tag of blockTags) {
      if (tag.includes("_tier_destructible")) {
        const tierName = tag
          .replace("tag:minecraft:", "")
          .replace("_tier_destructible", "") as ToolTier;
        if (tierName in TOOL_TIERS) {
          return TOOL_TIERS[tierName];
        }
      }
    }
    return 0; // Default to wood tier if no restriction found
  }

  // Helper function to get required tool type from block tags
  function getRequiredToolType(blockTags: string[]): string | null {
    for (const tag of blockTags) {
      if (tag.includes("is_") && tag.includes("_item_destructible")) {
        // Extract tool type from tag like "tag:minecraft:is_pickaxe_item_destructible"
        const toolType = tag
          .replace("tag:minecraft:is_", "")
          .replace("_item_destructible", "");
        return toolType; // Returns "pickaxe", "axe", "shovel", etc.
      }
    }
    return null; // No tool type requirement found
  }

  // Helper function to check if item has the required tool type
  function hasRequiredToolType(
    itemTags: string[] | undefined,
    requiredToolType: string | null
  ): boolean {
    if (!requiredToolType) return true; // No tool type requirement
    if (!itemTags) return false; // No item but tool type is required

    // Check if item has the matching tool type tag (e.g., "minecraft:is_pickaxe")
    return itemTags.includes(`minecraft:is_${requiredToolType}`);
  }

  // Helper function to check if tool can mine block
  function canMineBlock(
    itemTags: string[] | undefined,
    blockTags: string[]
  ): boolean {
    const toolTier = getToolTier(itemTags);
    const requiredTier = getRequiredTier(blockTags);
    const requiredToolType = getRequiredToolType(blockTags);

    // Check both tier and tool type requirements
    const hasSufficientTier = toolTier >= requiredTier;
    const hasCorrectToolType = hasRequiredToolType(itemTags, requiredToolType);

    return hasSufficientTier && hasCorrectToolType;
  }

  oreMineXP.forEach((ore) => {
    BlockBehavior.register({
      id: ore.id,
      events: {
        onDestroy: (event) => {
          if (event instanceof PlayerBreakBlockAfterEvent) {
            if (event.player.getGameMode() == "Creative") return;
            const location = event.block.location;
            const [minXP, maxXP] = ore.xp;

            const blockTags = event.block.getTags();
            const itemTags = event.itemStackBeforeBreak?.getTags();

            // Check if the tool can mine this block based on tier system
            if (!canMineBlock(itemTags, blockTags)) {
              // Tool tier is too low, no XP is spawned
              return;
            }

            // Generate random number of orbs between min and max (inclusive)
            const numOrbs =
              Math.floor(Math.random() * (maxXP - minXP + 1)) + minXP;

            // Spawn the calculated number of XP orbs
            for (let i = 0; i < numOrbs; i++) {
              event.block.dimension.spawnEntity("minecraft:xp_orb", {
                x: location.x + 0.5 + (Math.random() - 0.5) * 0.8,
                y: location.y + 0.5,
                z: location.z + 0.5 + (Math.random() - 0.5) * 0.8,
              });
            }
          }
        },
      },
    });
  });
}
