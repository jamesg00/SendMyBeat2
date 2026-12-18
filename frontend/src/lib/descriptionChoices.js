// What a description picker's value means. The picker lists the producer's saved descriptions
// (by their id), the built-in starter templates ("builtin:<id>") and a blank one ("__new__").
// Only a saved id goes to the server as description_id; for the others the text itself is sent.
import { DESCRIPTION_TEMPLATES } from "@/lib/descriptionTemplates";

export const BUILTIN_DESCRIPTION_PREFIX = "builtin:";
export const NEW_DESCRIPTION = "__new__";

export const builtinDescriptionValue = (templateId) => `${BUILTIN_DESCRIPTION_PREFIX}${templateId}`;

export const isBuiltinDescription = (value) => String(value || "").startsWith(BUILTIN_DESCRIPTION_PREFIX);

/** The value as a saved description id, or "" for a built-in template, a blank one or nothing. */
export const savedDescriptionId = (value) => {
  const safe = String(value || "");
  if (!safe || safe === NEW_DESCRIPTION || isBuiltinDescription(safe)) return "";
  return safe;
};

/** The text a picker value stands for: a saved description's content, a template's, or "". */
export const descriptionContentFor = (value, saved = []) => {
  const safe = String(value || "");
  if (!safe || safe === NEW_DESCRIPTION) return "";
  if (isBuiltinDescription(safe)) {
    const id = safe.slice(BUILTIN_DESCRIPTION_PREFIX.length);
    return DESCRIPTION_TEMPLATES.find((tpl) => tpl.id === id)?.content || "";
  }
  return (saved || []).find((d) => d.id === safe)?.content || "";
};
