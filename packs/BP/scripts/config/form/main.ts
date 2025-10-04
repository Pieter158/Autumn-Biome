import {
  AchievementForm,
  ActionForm,
  Behavior,
  ModalForm,
} from "../../modules/class/form";

export const mainForm = "main"; // Define the broom form ID here

export default [
  new ActionForm("main", {
    title: "[NAMESPACE].form.main.title",
    description: [],
    iconPath: "",
  }),

  // MAIN CATEGORIES

  new ActionForm("foliage", {
    title: "[NAMESPACE].form.foliage.title",
    iconPath: "",
    description: ["[NAMESPACE].form.foliage.description.1"],
    references: ["main"],
  }),

  // PAGES
  new ActionForm("item", {
    title: "[NAMESPACE].form.item.title",
    description: ["[NAMESPACE].form.item.description"],
    iconPath: "",
    references: ["foliage"],
  }),
];
