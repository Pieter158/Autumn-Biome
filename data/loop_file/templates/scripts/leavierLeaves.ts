//@ts-nocheck
BlockBehavior.register({
  id: "${parent_leaf_type}",
  leavierLeaf: {
    parentLeafType: "${parent_leaf_type}",
    leavierLeafType: "sb_ab:${id}_leavier_leaves",
  },
});
