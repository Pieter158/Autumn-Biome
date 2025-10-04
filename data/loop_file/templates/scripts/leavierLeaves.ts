//@ts-nocheck
BlockBehavior.register({
  id: "${parent_leaf_type}",
  leavierLeaf: {
    parentLeafType: "${parent_leaf_type}",
    leavierLeafType: "[NAMESPACE]:${id}_leavier_leaves",
  },
});
