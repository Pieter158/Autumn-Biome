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
        sound: "${slab_sound}",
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
        sound: "${slab_sound}",
      },
    ],
  },
});
