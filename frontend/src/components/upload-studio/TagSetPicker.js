import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Check, ChevronDown, Loader2, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
<<<<<<< HEAD
import { UNDERGROUND_TEMPLATE_SETS } from "@/lib/seoModel";
=======
import { UNDERGROUND_TAG_SETS } from "@/lib/seoModel";
>>>>>>> c41420543b950cf45a813d738417e87605fed60c

// The Tags field of Upload Studio: pick one of your own tag sets, or a ready-made template
// (one per artist or style, the same researched tags as the public type beat tag pages).
// Picking a template copies it into your tag history on the server, so the upload, title helper
// and description builder all get a real tag run id like any other set.

// Templates are the same for everyone, so they load once per page session (per API base).
const templateCache = new Map();
export const resetTagTemplateCache = () => templateCache.clear();

const loadTemplates = (api) => {
  if (!templateCache.has(api)) {
    const request = axios.get(`${api}/tags/templates`).then(
      (response) => ({ year: response.data?.year || null, templates: response.data?.templates || [] }),
      (error) => {
        templateCache.delete(api); // let the next open try again
        throw error;
      },
    );
    templateCache.set(api, request);
  }
  return templateCache.get(api);
};

// The underground wave gets its own group so those templates are easy to find.
<<<<<<< HEAD
const UNDERGROUND = new Set(UNDERGROUND_TEMPLATE_SETS);
=======
const UNDERGROUND = new Set(UNDERGROUND_TAG_SETS);
>>>>>>> c41420543b950cf45a813d738417e87605fed60c

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Whole-word, case-insensitive: "Drake Type Beat - Night" matches Drake, "Drakeo" does not.
// The slug read as words also counts, so "J Cole type beat" matches "J. Cole" (slug j-cole).
const wordPattern = (phrase) => {
  const words = phrase.trim().split(/\s+/).filter(Boolean).map(escapeRegExp);
  if (!words.length) return null;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${words.join("\\s+")}(?=$|[^\\p{L}\\p{N}])`, "iu");
};

export const templateMatchesText = (template, text) => {
  if (!text) return false;
  const phrases = [template.name || "", (template.slug || "").replace(/-+/g, " ")];
  return phrases.some((phrase) => {
    const pattern = phrase.trim() ? wordPattern(phrase) : null;
    return Boolean(pattern && pattern.test(text));
  });
};

const matchesQuery = (template, query) => {
  if (!query) return true;
  const q = query.toLowerCase();
  return (template.name || "").toLowerCase().includes(q) || (template.slug || "").toLowerCase().includes(q);
};

// Arrow keys move between the rows of a list; from the search box, Down goes to the first row.
const moveFocus = (listEl, from, step) => {
  if (!listEl) return;
  const rows = Array.from(listEl.querySelectorAll("button[data-row]:not(:disabled)"));
  if (!rows.length) return;
  const index = rows.indexOf(from);
  let next;
  if (step === "first") next = rows[0];
  else if (step === "last") next = rows[rows.length - 1];
  else next = rows[Math.min(rows.length - 1, Math.max(0, (index < 0 ? -1 : index) + step))];
  next?.focus();
};

// `onTop` runs on Up from the first row (the templates list goes back to the search box).
const rowKeyDown = (listRef, onTop) => (event) => {
  const keys = { ArrowDown: 1, ArrowUp: -1, Home: "first", End: "last" };
  if (!(event.key in keys)) return;
  event.preventDefault();
  const first = listRef.current?.querySelector("button[data-row]:not(:disabled)");
  if (event.key === "ArrowUp" && onTop && event.target === first) {
    onTop();
    return;
  }
  moveFocus(listRef.current, event.target, keys[event.key]);
};

const TagSetPicker = ({
  tagHistory = [],
  selectedTagsId = "",
  onSelect,
  onTagRunAdded,
  api = "",
  uploadTitle = "",
  beatName = "",
  disabled = false,
  formatLabel = (query) => query,
  labelId,
}) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("mine");
  const [templates, setTemplates] = useState(null); // null until loaded
  const [year, setYear] = useState(null);
  const [loadState, setLoadState] = useState("idle"); // idle | loading | error | ready
  const [query, setQuery] = useState("");
  const [busySlug, setBusySlug] = useState("");
  const mineListRef = useRef(null);
  const templateListRef = useRef(null);
  const searchRef = useRef(null);
  const mountedRef = useRef(true);
  const searchId = useId();
  const valueId = useId();

  useEffect(() => () => {
    mountedRef.current = false;
  }, []);

  // Close if the details lock while the list is open (the video is going to YouTube).
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const selectedEntry = tagHistory.find((entry) => entry.id === selectedTagsId);

  const fetchTemplates = () => {
    setLoadState("loading");
    loadTemplates(api).then(
      (data) => {
        if (!mountedRef.current) return;
        setTemplates(data.templates);
        setYear(data.year);
        setLoadState("ready");
      },
      () => {
        if (mountedRef.current) setLoadState("error");
      },
    );
  };

  const openTab = (next) => {
    setTab(next);
    if (next === "templates" && loadState !== "ready" && loadState !== "loading") fetchTemplates();
  };

  const handleOpenChange = (next) => {
    if (next && disabled) return;
    setOpen(next);
    if (next) {
      // Start on your own sets when you have any, otherwise on the templates.
      openTab(tagHistory.length ? "mine" : "templates");
    } else {
      setQuery("");
    }
  };

  // On a desktop, typing should go straight into the template search. On a phone that would pop
  // the keyboard over the list, so only do it with a fine pointer.
  useEffect(() => {
    if (!open || tab !== "templates") return;
    const fine = typeof window !== "undefined" && window.matchMedia?.("(pointer: fine)")?.matches;
    if (fine) window.requestAnimationFrame(() => searchRef.current?.focus());
  }, [open, tab, loadState]);

  const { matched, underground, rest } = useMemo(() => {
    const list = (templates || []).filter((tpl) => matchesQuery(tpl, query.trim()));
    const text = [uploadTitle, beatName].filter(Boolean).join(" \n ");
    const hit = text ? list.filter((tpl) => templateMatchesText(tpl, text)) : [];
    const hitSlugs = new Set(hit.map((tpl) => tpl.slug));
    const others = list.filter((tpl) => !hitSlugs.has(tpl.slug));
    return {
      matched: hit,
      underground: others.filter((tpl) => UNDERGROUND.has(tpl.slug)),
      rest: others.filter((tpl) => !UNDERGROUND.has(tpl.slug)),
    };
  }, [templates, query, uploadTitle, beatName]);

  const pickMine = (id) => {
    onSelect?.(id);
    setOpen(false);
  };

  const pickTemplate = async (template) => {
    if (busySlug || disabled) return;
    setBusySlug(template.slug);
    try {
      const response = await axios.post(`${api}/tags/templates/${encodeURIComponent(template.slug)}`);
      const run = response.data;
      if (!run?.id) throw new Error("missing tag run");
      onTagRunAdded?.(run);
      onSelect?.(run.id);
      if (mountedRef.current) {
        setOpen(false);
        setQuery("");
      }
    } catch (error) {
      toast.error(t("studio.errTemplateAdd", { name: template.name }));
    } finally {
      if (mountedRef.current) setBusySlug("");
    }
  };

  const templateRow = (template) => {
    const busy = busySlug === template.slug;
    const current = selectedEntry?.template_slug === template.slug;
    const count = (template.tags || []).length;
    return (
      <li key={template.slug}>
        <button
          type="button"
          data-row=""
          className={`us-tagpick-row ${current ? "is-current" : ""}`}
          onClick={() => pickTemplate(template)}
          onKeyDown={rowKeyDown(templateListRef, () => searchRef.current?.focus())}
          disabled={Boolean(busySlug) && !busy}
          aria-busy={busy || undefined}
          aria-current={current || undefined}
        >
          <span className="us-tagpick-main">
            <span className="us-tagpick-name">{template.name}</span>
            {" "}
            <span className="us-tagpick-meta">
              {template.kind === "style" ? t("studio.templateKindStyle") : t("studio.templateKindArtist")}
              <span aria-hidden="true"> · </span>
              {busy ? t("studio.templateAdding") : t("studio.tagCount", { count })}
            </span>
          </span>
          {busy ? (
            <Loader2 className="us-tagpick-icon h-4 w-4 animate-spin" aria-hidden="true" />
          ) : current ? (
            <Check className="us-tagpick-icon h-4 w-4" aria-hidden="true" />
          ) : null}
        </button>
      </li>
    );
  };

  const renderTemplates = () => {
    if (loadState === "error") {
      return (
        <div className="us-tagpick-empty" role="alert">
          <span>{t("studio.errTemplatesLoad")}</span>
          <button type="button" className="us-pill-btn" onClick={fetchTemplates}>
            {t("studio.templatesRetry")}
          </button>
        </div>
      );
    }
    if (loadState !== "ready") {
      return (
        <div className="us-tagpick-empty" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>{t("studio.templatesLoading")}</span>
        </div>
      );
    }
    if (!matched.length && !underground.length && !rest.length) {
      return (
        <div className="us-tagpick-empty" role="status">
          {t("studio.templatesNoMatch", { query: query.trim() })}
        </div>
      );
    }
    return (
      <div className="us-tagpick-scroll" ref={templateListRef}>
        {matched.length ? (
          <div role="group" aria-label={t("studio.templatesMatchTitle")} className="us-tagpick-group">
            <div className="us-tagpick-heading" aria-hidden="true">{t("studio.templatesMatchTitle")}</div>
            <ul className="us-tagpick-list" data-testid="template-matches">{matched.map(templateRow)}</ul>
          </div>
        ) : null}
        {underground.length ? (
          <div role="group" aria-label={t("studio.templatesUnderground")} className="us-tagpick-group">
            <div className="us-tagpick-heading" aria-hidden="true">{t("studio.templatesUnderground")}</div>
            <ul className="us-tagpick-list" data-testid="template-underground">{underground.map(templateRow)}</ul>
          </div>
        ) : null}
        {rest.length ? (
          <div role="group" aria-label={t("studio.templatesAll")} className="us-tagpick-group">
            {matched.length || underground.length ? (
              <div className="us-tagpick-heading" aria-hidden="true">{t("studio.templatesAll")}</div>
            ) : null}
            <ul className="us-tagpick-list" data-testid="template-all">{rest.map(templateRow)}</ul>
          </div>
        ) : null}
      </div>
    );
  };

  const selectedLabel = selectedEntry ? formatLabel(selectedEntry.query) : "";

  return (
    <Popover open={open} onOpenChange={handleOpenChange} modal>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="us-input us-tagpick-trigger"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-labelledby={labelId ? `${labelId} ${valueId}` : undefined}
          data-testid="tag-set-trigger"
        >
          <span id={valueId} className={`us-tagpick-value ${selectedEntry ? "" : "is-placeholder"}`}>
            <span className="us-tagpick-text">{selectedEntry ? selectedLabel : t("studio.pickTagRun")}</span>
            {selectedEntry?.template_slug ? <span className="us-tagpick-badge">{t("studio.templateBadge")}</span> : null}
          </span>
          <ChevronDown className="h-4 w-4 opacity-60" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={8}
        className="us-tagpick w-auto p-0"
        aria-label={t("studio.tags")}
        onOpenAutoFocus={(event) => {
          // Focus the active tab rather than the first row, so arrow keys switch tabs first.
          event.preventDefault();
          event.currentTarget?.querySelector?.('[role="tab"][data-state="active"]')?.focus();
        }}
      >
        <Tabs value={tab} onValueChange={openTab} className="us-tagpick-tabs-root">
          <TabsList className="us-seg us-tagpick-tabs" aria-label={t("studio.tags")}>
            <TabsTrigger value="mine">{t("studio.tagSetsMine")}</TabsTrigger>
            <TabsTrigger value="templates">{t("studio.tagSetsTemplates")}</TabsTrigger>
          </TabsList>

          <TabsContent value="mine" className="us-tagpick-panel">
            {tagHistory.length ? (
              <div className="us-tagpick-scroll" ref={mineListRef}>
                <ul className="us-tagpick-list">
                  {tagHistory.map((entry) => {
                    const current = entry.id === selectedTagsId;
                    const count = (entry.tags || []).filter(Boolean).length;
                    return (
                      <li key={entry.id}>
                        <button
                          type="button"
                          data-row=""
                          className={`us-tagpick-row ${current ? "is-current" : ""}`}
                          onClick={() => pickMine(entry.id)}
                          onKeyDown={rowKeyDown(mineListRef)}
                          aria-current={current || undefined}
                        >
                          <span className="us-tagpick-main">
                            <span className="us-tagpick-name">
                              <span className="us-tagpick-text">{formatLabel(entry.query)}</span>
                              {entry.template_slug ? " " : null}
                              {entry.template_slug ? <span className="us-tagpick-badge">{t("studio.templateBadge")}</span> : null}
                            </span>
                            {" "}
                            <span className="us-tagpick-meta">{t("studio.tagCount", { count })}</span>
                          </span>
                          {current ? <Check className="us-tagpick-icon h-4 w-4" aria-hidden="true" /> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <div className="us-tagpick-empty" role="status">
                <span>{t("studio.tagSetsEmpty")}</span>
                <button type="button" className="us-pill-btn" onClick={() => openTab("templates")}>
                  {t("studio.tagSetsBrowseTemplates")}
                </button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="templates" className="us-tagpick-panel">
            <div className="us-tagpick-search">
              <Search className="h-4 w-4" aria-hidden="true" />
              <label htmlFor={searchId} className="sr-only">
                {t("studio.searchTemplates")}
              </label>
              <Input
                id={searchId}
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    moveFocus(templateListRef.current, null, "first");
                  }
                }}
                placeholder={t("studio.searchTemplates")}
                className="us-input"
                autoComplete="off"
                enterKeyHint="search"
              />
            </div>
            {year && loadState === "ready" ? <div className="us-tagpick-hint">{t("studio.templatesYear", { year })}</div> : null}
            {renderTemplates()}
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
};

export default TagSetPicker;
