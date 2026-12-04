// Runs before every test file (Create React App picks this file up by name).
// In the app, every page except the landing page waits for the rest of the English lines before
// it renders (lib/lazyPage.js). Tests render those components directly, so load all of English up front.
import { LOADED } from "@/locales";
import en from "@/locales/en";

Object.assign(LOADED.en, en);
