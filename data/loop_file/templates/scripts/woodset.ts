//@ts-nocheck
BlockBehavior.register({
  id: "sb_ab:${id}_slab",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "minecraft:vertical_half",
            value: "bottom",
          },
          {
            state: "sb_ab:combined",
            value: false,
          },
        ],
        face: ["up"],
        adjecentFace: true,
        entityCheck: true,
        takeItem: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:combined",
              value: true,
            },
          ],
        },
        item: "sb_ab:${id}_slab",
        sound: "dig.wood",
      },
      {
        states: [
          {
            state: "minecraft:vertical_half",
            value: "top",
          },
          {
            state: "sb_ab:combined",
            value: false,
          },
        ],
        face: ["down"],
        adjecentFace: true,
        entityCheck: true,
        takeItem: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:combined",
              value: true,
            },
          ],
        },
        item: "sb_ab:${id}_slab",
        sound: "dig.wood",
      },
    ],
  },
});

BlockBehavior.register({
  id: "sb_ab:${id}_fence_gate",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "sb_ab:open",
            value: false,
          },
          {
            state: "minecraft:cardinal_direction",
            value: ["south", "north"],
          },
        ],
        face: ["north", "up", "down", "east", "west"],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: true,
            },
            {
              state: "minecraft:cardinal_direction",
              value: "south",
            },
          ],
        },
        item: "all",
        sound: "open.fence_gate",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: true,
          },
          {
            state: "minecraft:cardinal_direction",
            value: ["south", "north"],
          },
        ],
        face: ["north", "up", "down", "east", "west"],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: false,
            },
            {
              state: "minecraft:cardinal_direction",
              value: "south",
            },
          ],
        },
        item: "all",
        sound: "close.fence_gate",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: false,
          },
          {
            state: "minecraft:cardinal_direction",
            value: ["south", "north"],
          },
        ],
        face: ["south", "up", "down", "east", "west"],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: true,
            },
            {
              state: "minecraft:cardinal_direction",
              value: "north",
            },
          ],
        },
        item: "all",
        sound: "open.fence_gate",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: true,
          },
          {
            state: "minecraft:cardinal_direction",
            value: ["south", "north"],
          },
        ],
        face: ["south", "up", "down", "east", "west"],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: false,
            },
            {
              state: "minecraft:cardinal_direction",
              value: "south",
            },
          ],
        },
        item: "all",
        sound: "close.fence_gate",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: false,
          },
          {
            state: "minecraft:cardinal_direction",
            value: ["east", "west"],
          },
        ],
        face: ["east", "up", "down", "north", "south"],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: true,
            },
            {
              state: "minecraft:cardinal_direction",
              value: "west",
            },
          ],
        },
        item: "all",
        sound: "open.fence_gate",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: true,
          },
          {
            state: "minecraft:cardinal_direction",
            value: ["east", "west"],
          },
        ],
        face: ["east", "up", "down", "north", "south"],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: false,
            },
            {
              state: "minecraft:cardinal_direction",
              value: "west",
            },
          ],
        },
        item: "all",
        sound: "close.fence_gate",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: false,
          },
          {
            state: "minecraft:cardinal_direction",
            value: ["east", "west"],
          },
        ],
        face: ["west", "up", "down", "north", "south"],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: true,
            },
            {
              state: "minecraft:cardinal_direction",
              value: "east",
            },
          ],
        },
        item: "all",
        sound: "open.fence_gate",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: true,
          },
          {
            state: "minecraft:cardinal_direction",
            value: ["east", "west"],
          },
        ],
        face: ["west", "up", "down", "north", "south"],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: false,
            },
            {
              state: "minecraft:cardinal_direction",
              value: "east",
            },
          ],
        },
        item: "all",
        sound: "close.fence_gate",
      },
    ],
  },
});

BlockBehavior.register({
  id: "sb_ab:${id}_door",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "sb_ab:open",
            value: false,
          },
          {
            state: "sb_ab:half",
            value: "bottom",
          },
        ],
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: true,
            },
          ],
        },
        item: "all",
        adjecentUpdate: "above",
        sound: "open.wooden_door",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: false,
          },
          {
            state: "sb_ab:half",
            value: "top",
          },
        ],
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: true,
            },
          ],
        },
        item: "all",
        adjecentUpdate: "below",
        sound: "close.wooden_door",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: true,
          },
          {
            state: "sb_ab:half",
            value: "bottom",
          },
        ],
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: false,
            },
          ],
        },
        item: "all",
        adjecentUpdate: "above",
        sound: "close.wooden_door",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: true,
          },
          {
            state: "sb_ab:half",
            value: "top",
          },
        ],
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: false,
            },
          ],
        },
        item: "all",
        adjecentUpdate: "below",
        sound: "close.wooden_door",
      },
    ],
  },
  loot: {
    lootTable: [
      {
        dropItemId: "sb_ab:${id}_door",
        count: 1,
      },
    ],
  },
});

BlockBehavior.register({
  id: "sb_ab:${id}_trapdoor",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "sb_ab:open",
            value: false,
          },
        ],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: true,
            },
          ],
        },
        item: "all",
        sound: "open.wooden_trapdoor",
      },
      {
        states: [
          {
            state: "sb_ab:open",
            value: true,
          },
        ],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: false,
            },
          ],
        },
        item: "all",
        sound: "close.wooden_trapdoor",
      },
    ],
  },
});

BlockBehavior.register({
  id: "sb_ab:${id}_log",
  transform: {
    transforms: [
      {
        transformTo: {
          id: formatStrippedLogId("sb_ab:${id}_log"),
        },
        item: {
          tags: ["minecraft:is_axe"],
        },
        sound: "use.wood",
        function: (player, block) => {
          decreaseItemDurabilityInHand(player);
        },
      },
    ],
  },
});

BlockBehavior.register({
  id: "sb_ab:${id}_wood",
  transform: {
    transforms: [
      {
        transformTo: {
          id: formatStrippedLogId("sb_ab:${id}_wood"),
        },
        item: {
          tags: ["minecraft:is_axe"],
        },
        sound: "use.wood",
        function: (player, block) => {
          decreaseItemDurabilityInHand(player);
        },
      },
    ],
  },
});
