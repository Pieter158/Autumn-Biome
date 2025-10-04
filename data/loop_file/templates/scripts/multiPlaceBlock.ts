//@ts-nocheck
BlockBehavior.register({
  id: "sb_ab:${id}",
  multiPlacement: {
    sound: "${multiplacement.sound}",
    states: "${multiplacement.count}",
  },
  loot: {
    lootTable: [
      {
        dropItemId: "sb_ab:${id}",
        count: 1,
      },
    ],
    countMultiplier: true,
  },
});
