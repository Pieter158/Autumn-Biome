import {
  AchievementForm,
  ActionForm,
  Behavior,
  ModalForm,
} from "../../modules/class/form";

export const mainForm = "main"; // Define the broom form ID here

export default [
  new ActionForm("main", {
    title: "sb_ab.form.main.title",
    description: [],
    iconPath: "",
  }),

  // MAIN CATEGORIES

  new ActionForm("foliage", {
    title: "sb_ab.form.foliage.title",
    iconPath: "",
    description: ["sb_ab.form.foliage.description.1"],
    references: ["main"],
  }),

  // PAGES
  new ActionForm("item", {
    title: "sb_ab.form.item.title",
    description: ["sb_ab.form.item.description"],
    iconPath: "",
    references: ["foliage"],
  }),
];
