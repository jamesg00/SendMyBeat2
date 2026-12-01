// Every translation namespace. Each file exports { en, es, pt, fr, de, hi, ko, ja }.
// Add a namespace by creating the file and listing it here.
import common from "./common";
import landing from "./landing";
import auth from "./auth";
import shell from "./shell";
import plans from "./plans";
import dashboard from "./dashboard";
import workflow from "./workflow";
import analytics from "./analytics";
import settings from "./settings";
import studio from "./studio";
import spotlight from "./spotlight";
import tools from "./tools";

export const DICTIONARIES = {
  common,
  landing,
  auth,
  shell,
  plans,
  dashboard,
  workflow,
  analytics,
  settings,
  studio,
  spotlight,
  tools,
};
