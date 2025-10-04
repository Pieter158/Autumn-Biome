import mainForms, { mainForm as MainForm } from "./main";

export const forms = [
  //{ forms: horrorForms, trigger: "sb_ab:horror_guide", mainForm: HorrorMainForm },
  {
    forms: mainForms,
    trigger: "sb_ab:overhauled_guide",
    mainForm: MainForm,
  },

  // Add other forms or form groups here
];
