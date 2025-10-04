//@ts-nocheck
BlockBehavior.register({
  id: "sb_ab:${id}_glass_door",
  loot: {
    lootTable: [
      {
        dropItemId: "sb_ab:${id}_glass_door",
        count: 1,
      },
    ],
  },
});
BlockBehavior.register({
  id: "sb_ab:${id}_chair",
  seat: {
    position: {
      x: 0.5,
      y: 0.45,
      z: 0.5,
    },
  },
});
BlockBehavior.register({
  id: "sb_ab:${id}_stool",
  seat: {
    position: {
      x: 0.5,
      y: 0.45,
      z: 0.5,
    },
  },
});
BlockBehavior.register({
  id: "sb_ab:${id}_shutter",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "sb_ab:open",
            value: false,
          },
        ],
        adjecentUpdate: "vertical",
        cancelOnSneak: true,
        takeItem: false,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: true,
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
        ],
        adjecentUpdate: "vertical",
        cancelOnSneak: true,
        takeItem: false,
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: false,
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
  id: "sb_ab:${id}_special_fence_gate",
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
  id: "sb_ab:${id}_glass_door",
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
        takeItem: false,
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
        takeItem: false,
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
        takeItem: false,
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
        takeItem: false,
        adjecentUpdate: "below",
        sound: "close.wooden_door",
      },
    ],
  },
});
BlockBehavior.register({
  id: "sb_ab:${id}_glass_trapdoor",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "sb_ab:open",
            value: false,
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
        cancelOnSneak: true,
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
        transformTo: {
          states: [
            {
              state: "sb_ab:open",
              value: false,
            },
          ],
        },
        cancelOnSneak: true,
        item: "all",
        sound: "close.wooden_trapdoor",
      },
    ],
  },
});
