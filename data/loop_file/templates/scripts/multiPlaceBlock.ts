//@ts-nocheck
BlockBehavior.register({
  id: "[NAMESPACE]:${id}",
  multiPlacement: {
    sound: "${multiplacement.sound}",
    states: "${multiplacement.count}",
  },
  loot: {
    lootTable: [
      {
        dropItemId: "[NAMESPACE]:${id}",
        count: 1,
      },
    ],
    countMultiplier: true,
  },
});
