//@ts-nocheck
BlockBehavior.register({
  id: "[NAMESPACE]:${id}_slab",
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
          states: [
            {
              state: "[NAMESPACE]:combined",
              value: true,
            },
          ],
        },
        item: "[NAMESPACE]:${id}_slab",
        sound: "dig.wood",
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
          states: [
            {
              state: "[NAMESPACE]:combined",
              value: true,
            },
          ],
        },
        item: "[NAMESPACE]:${id}_slab",
        sound: "dig.wood",
      },
    ],
  },
});

BlockBehavior.register({
  id: "[NAMESPACE]:${id}_fence_gate",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "[NAMESPACE]:open",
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
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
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
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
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
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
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
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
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
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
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
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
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
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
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
              state: "[NAMESPACE]:open",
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
  id: "[NAMESPACE]:${id}_door",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "[NAMESPACE]:open",
            value: false,
          },
          {
            state: "[NAMESPACE]:half",
            value: "bottom",
          },
        ],
        transformTo: {
          states: [
            {
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
            value: false,
          },
          {
            state: "[NAMESPACE]:half",
            value: "top",
          },
        ],
        transformTo: {
          states: [
            {
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
            value: true,
          },
          {
            state: "[NAMESPACE]:half",
            value: "bottom",
          },
        ],
        transformTo: {
          states: [
            {
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
            value: true,
          },
          {
            state: "[NAMESPACE]:half",
            value: "top",
          },
        ],
        transformTo: {
          states: [
            {
              state: "[NAMESPACE]:open",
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
        dropItemId: "[NAMESPACE]:${id}_door",
        count: 1,
      },
    ],
  },
});

BlockBehavior.register({
  id: "[NAMESPACE]:${id}_trapdoor",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "[NAMESPACE]:open",
            value: false,
          },
        ],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
            value: true,
          },
        ],
        cancelOnSneak: true,
        transformTo: {
          states: [
            {
              state: "[NAMESPACE]:open",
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
  id: "[NAMESPACE]:${id}_log",
  transform: {
    transforms: [
      {
        transformTo: {
          id: formatStrippedLogId("[NAMESPACE]:${id}_log"),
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
  id: "[NAMESPACE]:${id}_wood",
  transform: {
    transforms: [
      {
        transformTo: {
          id: formatStrippedLogId("[NAMESPACE]:${id}_wood"),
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
