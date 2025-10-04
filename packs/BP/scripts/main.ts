import BlockModule from "./modules/blockModule";
import DebugModule from "./modules/debugModule";
import FormModule from "./modules/formModule";
import { GlobalIntervals } from "./modules/helper/globalIntervals";
import ItemModule from "./modules/itemModule";
import ScriptingModule from "./modules/scriptingModule";
import PlayerJoinModule from "./modules/playerJoinModule";

const modules: ScriptingModule[] = [
  new BlockModule(),
  new PlayerJoinModule(),
  new DebugModule(),
  new ItemModule(),
  new FormModule(),
  GlobalIntervals,
];

modules.forEach((module) => {
  module.initialize();
});
