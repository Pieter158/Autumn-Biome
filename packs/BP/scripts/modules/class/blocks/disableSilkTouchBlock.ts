import { ItemEnchantableComponent, system, world } from "@minecraft/server";
import { namespace } from "../../../config/_config";
import { decreaseItemDurabilityInHand, destroyBlock } from "../../helper/utils";

export class DisableSilkTouchBlock{
    static initialize() {
        world.beforeEvents.playerBreakBlock.subscribe((data) => {
            if (!data.block.hasTag(`${namespace}:disable_silk_touch`)) return
            if (!data.itemStack) return
            const comp = data.itemStack.getComponent(ItemEnchantableComponent.componentId) as ItemEnchantableComponent | undefined
            if (!comp) return
            if (!comp.hasEnchantment("silk_touch")) return
            data.cancel = true
            system.run(() => {destroyBlock(data.dimension, data.block.location); decreaseItemDurabilityInHand(data.player);})
        })
    }
}