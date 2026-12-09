import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n } from "@/lib/i18n";
import { localizedDescriptionTemplates } from "@/lib/descriptionTemplates";
import { NEW_DESCRIPTION, builtinDescriptionValue } from "@/lib/descriptionChoices";

// Group headings read as headings, not as items you can pick.
const GROUP_LABEL = "pt-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground";

// One picker for a video's description: start blank, the producer's own saved descriptions, or
// one of the built-in templates. Whatever is picked lands in an editable box beside it, so a
// brand-new account (no saved descriptions yet) is never stuck. Values: see lib/descriptionChoices.
const DescriptionTemplateSelect = ({ value, onChange, descriptions = [], disabled = false, className = "us-input", id }) => {
  const { t } = useI18n();
  const builtins = localizedDescriptionTemplates(t);
  return (
    <Select value={value || undefined} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className={className} id={id}>
        <SelectValue placeholder={t("studio.pickTemplate")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NEW_DESCRIPTION}>{t("studio.descNew")}</SelectItem>
        {descriptions.length ? (
          <>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel className={GROUP_LABEL}>{t("studio.descYourSaved")}</SelectLabel>
              {descriptions.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.title || t("studio.untitled")}
                </SelectItem>
              ))}
            </SelectGroup>
          </>
        ) : null}
        <SelectSeparator />
        <SelectGroup>
          <SelectLabel className={GROUP_LABEL}>{t("studio.descBuiltIn")}</SelectLabel>
          {builtins.map((tpl) => (
            <SelectItem key={tpl.id} value={builtinDescriptionValue(tpl.id)}>
              {tpl.name}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
};

export default DescriptionTemplateSelect;
