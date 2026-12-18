// The website's guided tour. Each step points at an element by its data-tour attribute, so the
// tour keeps working when layouts and styles change. A step lists more than one name when the
// thing lives in different places on desktop and phones (sidebar vs. tab bar); the first one
// that's on screen wins. A step with no target shows as a centered card.
//
// `tab` is the Dashboard tab the step's target lives on; the Dashboard switches to it first.
// The words are translation keys ("shell" namespace) that ProductTour looks up at render;
// kickerVars fills placeholders in the kicker. ProductTour still takes plain kicker/title/body.

export const TOUR_STEPS = [
  {
    id: "welcome",
    kickerKey: "shell.tourWelcomeKicker",
    titleKey: "shell.tourWelcomeTitle",
    bodyKey: "shell.tourWelcomeBody",
    tab: "workflow",
  },
  {
    id: "nav",
    kickerKey: "shell.tourNavKicker",
    titleKey: "shell.tourNavTitle",
    bodyKey: "shell.tourNavBody",
    targets: ["nav", "tabbar"],
    tab: "workflow",
  },
  {
    id: "tags",
    kickerKey: "shell.tourStepKicker",
    kickerVars: { n: 1 },
    titleKey: "shell.tourTagsTitle",
    bodyKey: "shell.tourTagsBody",
    targets: ["tags"],
    tab: "workflow",
  },
  {
    id: "descriptions",
    kickerKey: "shell.tourStepKicker",
    kickerVars: { n: 2 },
    titleKey: "shell.tourDescTitle",
    bodyKey: "shell.tourDescBody",
    targets: ["descriptions"],
    tab: "workflow",
  },
  {
    id: "review",
    kickerKey: "shell.tourStepKicker",
    kickerVars: { n: 3 },
    titleKey: "shell.tourReviewTitle",
    bodyKey: "shell.tourReviewBody",
    targets: ["review"],
    tab: "workflow",
  },
  {
    id: "upload",
    kickerKey: "shell.tourStepKicker",
    kickerVars: { n: 4 },
    titleKey: "shell.tourUploadTitle",
    bodyKey: "shell.tourUploadBody",
    targets: ["upload"],
    tab: "workflow",
    align: "start",
  },
  {
    id: "credits",
    kickerKey: "shell.tourCreditsKicker",
    titleKey: "shell.tourCreditsTitle",
    bodyKey: "shell.tourCreditsBody",
    targets: ["credits"],
    tab: "workflow",
  },
  {
    id: "spotlight",
    kickerKey: "shell.tourSpotlightKicker",
    titleKey: "shell.tourSpotlightTitle",
    bodyKey: "shell.tourSpotlightBody",
    targets: ["nav-spotlight", "tab-spotlight"],
    tab: "workflow",
  },
  {
    id: "done",
    kickerKey: "shell.tourDoneKicker",
    titleKey: "shell.tourDoneTitle",
    bodyKey: "shell.tourDoneBody",
    tab: "workflow",
  },
];

export default TOUR_STEPS;
