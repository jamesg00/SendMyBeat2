// Every namespace in this language: first.js (ships with the page) plus rest.js (loads on demand).
// Tests and tools that need the whole English dictionary import this file.
import first from "./first";
import rest from "./rest";

const dictionary = { ...first, ...rest };

export default dictionary;
