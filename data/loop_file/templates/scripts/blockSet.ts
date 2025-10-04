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
        sound: "${slab_sound}",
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
        sound: "${slab_sound}",
      },
    ],
  },
});
