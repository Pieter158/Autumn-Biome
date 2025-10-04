//@ts-nocheck
BlockBehavior.register({
  id: "[NAMESPACE]:${id}_glass_door",
  loot: {
    lootTable: [
      {
        dropItemId: "[NAMESPACE]:${id}_glass_door",
        count: 1,
      },
    ],
  },
});
BlockBehavior.register({
  id: "[NAMESPACE]:${id}_chair",
  seat: {
    position: {
      x: 0.5,
      y: 0.45,
      z: 0.5,
    },
  },
});
BlockBehavior.register({
  id: "[NAMESPACE]:${id}_stool",
  seat: {
    position: {
      x: 0.5,
      y: 0.45,
      z: 0.5,
    },
  },
});
BlockBehavior.register({
  id: "[NAMESPACE]:${id}_shutter",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "[NAMESPACE]:open",
            value: false,
          },
        ],
        adjecentUpdate: "vertical",
        cancelOnSneak: true,
        takeItem: false,
        transformTo: {
          states: [
            {
              state: "[NAMESPACE]:open",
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
            state: "[NAMESPACE]:open",
            value: true,
          },
        ],
        adjecentUpdate: "vertical",
        cancelOnSneak: true,
        takeItem: false,
        transformTo: {
          states: [
            {
              state: "[NAMESPACE]:open",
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
  id: "[NAMESPACE]:${id}_special_fence_gate",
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
  id: "[NAMESPACE]:${id}_glass_door",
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
        takeItem: false,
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
        takeItem: false,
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
        takeItem: false,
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
        takeItem: false,
        adjecentUpdate: "below",
        sound: "close.wooden_door",
      },
    ],
  },
});
BlockBehavior.register({
  id: "[NAMESPACE]:${id}_glass_trapdoor",
  transform: {
    transforms: [
      {
        states: [
          {
            state: "[NAMESPACE]:open",
            value: false,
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
        cancelOnSneak: true,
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
        transformTo: {
          states: [
            {
              state: "[NAMESPACE]:open",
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
