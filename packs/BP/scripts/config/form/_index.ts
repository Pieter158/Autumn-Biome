import mainForms, { mainForm as MainForm } from "./main";

export const forms = [
  //{ forms: horrorForms, trigger: "[NAMESPACE]:horror_guide", mainForm: HorrorMainForm },
  {
    forms: mainForms,
    trigger: "[NAMESPACE]:overhauled_guide",
    mainForm: MainForm,
  },

  // Add other forms or form groups here
];
