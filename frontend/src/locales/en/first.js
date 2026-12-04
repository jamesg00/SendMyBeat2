// The English lines the first screen needs (landing page, sign-in, plans, site shell). These
// ship with the page. Everything else is in rest.js, which loads with the signed-in pages and
// the free tools, so a phone opening the homepage doesn't download and parse the whole app's text.
import common from "./common";
import landing from "./landing";
import auth from "./auth";
import shell from "./shell";
import plans from "./plans";

const first = { common, landing, auth, shell, plans };

export default first;
