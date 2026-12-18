import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import * as api from '@/api/endpoints';
import type { Description, ScoredTag, TagLevel, TagRun } from '@/api/endpoints';
import { Button, Card, ListGroup, ListRow, Meter, Segmented, SwipeToDelete, TopLight, confirmAction } from '@/components/ui';
import { DESCRIPTION_TEMPLATES } from '@/data/templates';
import { useT } from '@/i18n';
import { useDraft, type DraftDescription } from '@/state/draft';
import { F, R, font, makeStyles, useColors } from '@/theme';

// The description and tag editors, shared by Workflow and Upload Studio.

// YouTube rejects tag lists longer than this. It joins tags with commas and wraps a tag that
// has a space in quotes, which count too (the server counts the same way).
export const TAG_CHAR_LIMIT = 500;
const tagCost = (t: string) => t.length + (t.includes(' ') ? 2 : 0);
export const tagChars = (tags: string[]) => (tags.length ? tags.reduce((n, t) => n + tagCost(t), 0) + tags.length - 1 : 0);

type Editing = { id?: string; title: string; content: string };
type TFn = ReturnType<typeof useT>;

// Pick, write, edit and delete descriptions, like the website's description manager.
export function DescriptionEditor({
  saved,
  onSaved,
  onDeleted,
}: {
  saved: Description[];
  onSaved: (d: Description) => void;
  onDeleted: (id: string) => void;
}) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const { description, setDescription } = useDraft();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options: DraftDescription[] = [
    ...saved.map((d) => ({ id: d.id, title: d.title, content: d.content, saved: true })),
    ...DESCRIPTION_TEMPLATES.map((tpl) => ({ id: tpl.id, title: tpl.name, content: tpl.content, saved: false })),
  ];
  const current = options.find((o) => o.id === description.id) ?? options[0];

  const edit = (d: DraftDescription) =>
    // Templates aren't editable on the server, so editing one saves your own copy.
    setEditing(d.saved ? { id: d.id, title: d.title, content: d.content } : { title: `${d.title} (mine)`, content: d.content });

  const save = async () => {
    if (!editing || !editing.title.trim() || !editing.content.trim()) {
      setError(t('studio.descNeedText'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const d = editing.id
        ? await api.updateDescription(editing.id, editing.title.trim(), editing.content)
        : await api.createDescription(editing.title.trim(), editing.content);
      onSaved(d);
      setDescription({ id: d.id, title: d.title, content: d.content, saved: true });
      setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('studio.descSaveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const deleteSaved = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await api.deleteDescription(id);
      onDeleted(id);
      if (description.id === id) {
        const tpl = DESCRIPTION_TEMPLATES[0];
        setDescription({ id: tpl.id, title: tpl.name, content: tpl.content, saved: false });
      }
      if (editing?.id === id) setEditing(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('studio.descDeleteFailed'));
    } finally {
      setBusy(false);
    }
  };
  const askToDelete = (d: { id?: string; title: string }) => {
    const id = d.id;
    if (!id) return;
    confirmAction(t('studio.descDeleteTitle', { title: d.title }), t('studio.descDeleteBody'), t('studio.delete'), () => void deleteSaved(id));
  };

  if (editing) {
    return (
      <Card>
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>{editing.id ? t('studio.editDescription') : t('studio.newDescription')}</Text>
          <Text style={[s.muted, { fontFamily: F.mono }]}>{t('studio.chars', { count: editing.content.length })}</Text>
        </View>
        <TextInput
          value={editing.title}
          onChangeText={(title) => setEditing({ ...editing, title })}
          placeholder={t('studio.descNamePlaceholder')}
          placeholderTextColor={C.t3}
          style={s.input}
          accessibilityLabel={t('studio.descTitleA11y')}
        />
        <TextInput
          value={editing.content}
          onChangeText={(content) => setEditing({ ...editing, content })}
          placeholder={t('studio.descTextPlaceholder')}
          placeholderTextColor={C.t3}
          style={[s.input, s.textArea]}
          multiline
          textAlignVertical="top"
          accessibilityLabel={t('studio.descTextA11y')}
        />
        {error ? <Text style={s.error}>{error}</Text> : null}
        <View style={s.row}>
          <Button title={t('studio.cancel')} variant="secondary" size="md" style={{ flex: 1 }} onPress={() => setEditing(null)} />
          {editing.id ? (
            <Button title={t('studio.delete')} variant="secondary" size="md" style={{ flex: 1 }} onPress={busy ? undefined : () => askToDelete(editing)} />
          ) : null}
          <Button title={busy ? t('studio.saving') : t('studio.save')} size="md" style={{ flex: 1 }} onPress={busy ? undefined : save} />
        </View>
      </Card>
    );
  }

  return (
    <Card>
      <View style={s.cardHead}>
        <Text style={s.cardTitle}>{t('studio.description')}</Text>
        <Button title={t('studio.newShort')} variant="secondary" size="sm" onPress={() => setEditing({ title: '', content: '' })} />
      </View>
      <ListGroup>
        {options.map((o, i) => {
          const row = (
            <ListRow
              title={o.title}
              subtitle={o.saved ? undefined : t('studio.template')}
              last={i === options.length - 1}
              onPress={() => setDescription(o)}
              right={o.id === current.id ? <Text style={{ color: C.acc, fontSize: 16, ...font() }}>✓</Text> : <View />}
            />
          );
          return o.saved ? (
            <SwipeToDelete key={o.id} onDelete={() => askToDelete(o)} label={t('studio.delete')} radius={0}>
              <View style={{ backgroundColor: C.card }}>{row}</View>
            </SwipeToDelete>
          ) : (
            <View key={o.id}>{row}</View>
          );
        })}
      </ListGroup>
      {saved.length ? <Text style={s.hint}>{t('studio.swipeToDelete')}</Text> : null}
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Text style={s.description} numberOfLines={6}>
        {current.content}
      </Text>
      <Button title={current.saved ? t('studio.editDescription') : t('studio.customizeTemplate')} variant="secondary" size="md" onPress={() => edit(current)} />
    </Card>
  );
}

const keyOf = (t: string) => t.trim().toLowerCase();

// Translation keys ('' = say nothing).
const DEMAND: Record<TagLevel, string> = { high: 'studio.demandHigh', medium: 'studio.demandMedium', low: 'studio.demandLow', unknown: '' };
const COMPETITION: Record<TagLevel, string> = { low: 'studio.competitionLow', medium: 'studio.competitionMedium', high: 'studio.competitionHigh', unknown: '' };
const LEGEND: Record<'high' | 'medium' | 'low', string> = { high: 'studio.legendHigh', medium: 'studio.legendMedium', low: 'studio.legendLow' };
// High demand is the good-news status, so it gets the mint dot; some demand is grey, low is a ring.
function DemandDot({ level }: { level: TagLevel }) {
  const C = useColors();
  const s = useStyles();
  if (level === 'unknown') return null;
  return <View style={[s.dot, level === 'high' && { backgroundColor: C.acc }, level === 'medium' && { backgroundColor: C.t2 }, level === 'low' && s.dotLow]} />;
}

const record = (t: TFn, entry: ScoredTag) => {
  const n = entry.signals?.record_videos ?? 0;
  if (entry.signals?.record === 'proven') return t('studio.recordProven', { count: n });
  if (entry.signals?.record === 'weak') return t('studio.recordWeak', { count: n });
  return '';
};
const tk = (t: TFn, key: string) => (key ? t(key) : '');
const levels = (t: TFn, entry: ScoredTag) =>
  [tk(t, DEMAND[entry.signals?.demand ?? 'unknown']), tk(t, COMPETITION[entry.signals?.competition ?? 'unknown']), record(t, entry)].filter(Boolean).join(' · ');

// Remove tags with a tap, add your own, and save back to the run (the server learns from removals).
export function TagEditor({ run, onSaved }: { run: TagRun; onSaved: (r: TagRun) => void }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const [tags, setTags] = useState(run.tags);
  const [input, setInput] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [detail, setDetail] = useState<ScoredTag | null>(null);
  const [view, setView] = useState<'tags' | 'ranking'>('tags');

  const original = new Set(run.tags.map(keyOf));
  const scores = new Map((run.scored_tags ?? []).map((e) => [keyOf(e.tag), e]));
  const demandCounts = (['high', 'medium', 'low'] as const)
    .map((level) => [level, tags.filter((tag) => scores.get(keyOf(tag))?.signals?.demand === level).length] as const)
    .filter(([, n]) => n > 0);
  const current = new Set(tags.map(keyOf));
  const removed = run.tags.filter((tag) => !current.has(keyOf(tag)));
  const added = tags.filter((tag) => !original.has(keyOf(tag)));
  const dirty = removed.length > 0 || added.length > 0;
  const chars = tagChars(tags);
  const over = chars > TAG_CHAR_LIMIT;
  const visible = showAll ? tags : tags.slice(0, 24);

  // Tags that would push the list past YouTube's limit aren't added.
  const add = () => {
    const next = [...tags];
    const seen = new Set(next.map(keyOf));
    let used = tagChars(next);
    const skipped: string[] = [];
    for (const part of input.split(',')) {
      const tag = part.trim();
      if (!tag || seen.has(keyOf(tag))) continue;
      const cost = tagCost(tag) + (next.length ? 1 : 0);
      if (used + cost > TAG_CHAR_LIMIT) {
        skipped.push(tag);
        continue;
      }
      next.push(tag);
      seen.add(keyOf(tag));
      used += cost;
    }
    setTags(next);
    setInput(skipped.join(', '));
    setNote(
      skipped.length
        ? { text: skipped.length === 1 ? t('studio.tagDoesntFit', { limit: TAG_CHAR_LIMIT }) : t('studio.tagsDontFit', { count: skipped.length, limit: TAG_CHAR_LIMIT }), error: true }
        : null,
    );
  };

  const save = async () => {
    if (!dirty || saving || tags.length === 0) return;
    if (over) {
      setNote({ text: t('studio.removeUntilUnder', { limit: TAG_CHAR_LIMIT }), error: true });
      return;
    }
    setSaving(true);
    setNote(null);
    try {
      const updated = await api.updateTags(run.id, tags, removed, added);
      onSaved(updated);
      setNote({ text: t('studio.tagsSaved') });
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : t('studio.tagsSaveFailed'), error: true });
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    await Clipboard.setStringAsync(tags.join(', '));
    setNote({ text: t('studio.copiedCheck') });
  };

  const counts = [
    tags.length === 1 ? t('studio.tagsOne') : t('studio.tagsOther', { count: tags.length }),
    removed.length && t('studio.removedCount', { count: removed.length }),
    added.length && t('studio.addedCount', { count: added.length }),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={{ gap: 16 }}>
      <View style={s.reviewHead}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.reviewTitle} numberOfLines={1}>
            {run.query}
          </Text>
          <Text style={s.sub}>{counts}</Text>
        </View>
        <Pressable onPress={copy} accessibilityRole="button" hitSlop={8}>
          <Text style={s.sub}>{t('studio.copyAll')}</Text>
        </Pressable>
      </View>

      <View style={{ gap: 6 }}>
        <Meter value={Math.min(1, chars / TAG_CHAR_LIMIT)} color={over ? C.warn : C.text} gradient={!over} />
        <View style={s.meterHead}>
          <Text style={[s.muted, over && { color: C.warn }]}>
            {over ? t('studio.overLimit') : t('studio.tagLimit')}
          </Text>
          <Text style={[s.mono, over && { color: C.warn }]}>
            {chars} / {TAG_CHAR_LIMIT}
          </Text>
        </View>
      </View>

      {scores.size ? (
        <Segmented
          compact
          value={view}
          onChange={setView}
          options={[
            { value: 'tags', label: t('studio.tags') },
            { value: 'ranking', label: t('studio.ranking') },
          ]}
        />
      ) : null}

      {view === 'ranking' && scores.size ? (
        <Ranking tags={tags} scores={scores} />
      ) : null}

      {view === 'tags' && demandCounts.length ? (
        <View style={s.legend}>
          {demandCounts.map(([level, n]) => (
            <View key={level} style={s.legendItem}>
              <DemandDot level={level} />
              <Text style={s.muted}>{t(LEGEND[level], { count: n })}</Text>
            </View>
          ))}
          <Text style={s.muted}>{t('studio.holdToSeeWhy')}</Text>
        </View>
      ) : null}

      <TagDetail
        entry={detail}
        rank={detail ? rankOf(tags, scores, detail.tag) : 0}
        onClose={() => setDetail(null)}
        onRemove={(tag) => {
          setTags((cur) => cur.filter((x) => keyOf(x) !== keyOf(tag)));
          setDetail(null);
        }}
      />

      <View style={[s.chips, view === 'ranking' && { display: 'none' }]}>
        {visible.map((tag) => {
          const isNew = !original.has(keyOf(tag));
          const scored = scores.get(keyOf(tag));
          return (
            <Pressable
              key={tag}
              onPress={() => setTags(tags.filter((x) => x !== tag))}
              onLongPress={scored ? () => setDetail(scored) : undefined}
              style={({ pressed }) => [s.chip, isNew && s.chipNew, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={t('studio.removeTagA11y', { tag })}
              accessibilityHint={scored ? t('studio.tagHintA11y', { score: scored.score, demand: tk(t, DEMAND[scored.signals?.demand ?? 'unknown']) }) : undefined}>
              {scored ? <DemandDot level={scored.signals?.demand ?? 'unknown'} /> : null}
              <Text style={[s.chipText, isNew && { color: C.acc }]}>{isNew ? `+ ${tag}` : tag}</Text>
              {scored ? <Text style={s.chipScore}>{scored.score}</Text> : null}
              <Text style={[s.chipX, isNew && { color: C.acc }]}>×</Text>
            </Pressable>
          );
        })}
        {tags.length > 24 ? (
          <Pressable onPress={() => setShowAll(!showAll)} style={s.chipMore} accessibilityRole="button">
            <Text style={s.sub}>{showAll ? t('studio.showLess') : t('studio.showMore', { count: tags.length - 24 })}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={s.inputRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={t('studio.addTagsPlaceholder')}
          placeholderTextColor={C.t3}
          style={s.inputBare}
          returnKeyType="done"
          onSubmitEditing={add}
          autoCapitalize="none"
          accessibilityLabel={t('studio.addTags')}
        />
        <Pressable onPress={add} accessibilityRole="button" accessibilityLabel={t('studio.addTags')}>
          <Text style={s.kbd}>{t('studio.returnKey')}</Text>
        </Pressable>
      </View>

      {note ? <Text style={[s.muted, { color: note.error ? C.danger : C.acc }]}>{note.text}</Text> : null}

      <View style={s.row}>
        <Button title={t('studio.undo')} variant="secondary" size="md" style={{ flex: 1 }} onPress={dirty ? () => setTags(run.tags) : undefined} />
        <Button
          title={saving ? t('studio.saving') : t('studio.saveTags')}
          variant={dirty && !over ? 'primary' : 'secondary'}
          size="md"
          style={{ flex: 2 }}
          onPress={dirty && !saving ? save : undefined}
        />
      </View>
    </View>
  );
}

// Where a tag sits in the ranking (1 = best), counting only scored tags.
const rankOf = (tags: string[], scores: Map<string, ScoredTag>, tag: string) =>
  tags
    .map((tag) => scores.get(keyOf(tag)))
    .filter((e): e is ScoredTag => !!e)
    .sort((a, b) => b.score - a.score)
    .findIndex((e) => keyOf(e.tag) === keyOf(tag)) + 1;

const verdict = (t: TFn, score: number) =>
  t(score >= 80 ? 'studio.verdictStrong' : score >= 60 ? 'studio.verdictGood' : score >= 40 ? 'studio.verdictOkay' : 'studio.verdictWeak');
// Translation keys.
const LEVEL_WORD: Record<TagLevel, string> = { high: 'studio.levelHigh', medium: 'studio.levelMedium', low: 'studio.levelLow', unknown: 'studio.levelUnknown' };

// Hold a tag on the Tags screen: a sheet with its score, what the score is made of, and why.
function TagDetail({
  entry,
  rank,
  onClose,
  onRemove,
}: {
  entry: ScoredTag | null;
  rank: number;
  onClose: () => void;
  onRemove: (tag: string) => void;
}) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);
  const demand = entry?.signals?.demand ?? 'unknown';
  const competition = entry?.signals?.competition ?? 'unknown';
  const strong = (entry?.score ?? 0) >= 60;

  const close = () => {
    setCopied(false);
    onClose();
  };
  const copy = async () => {
    if (!entry) return;
    await Clipboard.setStringAsync(entry.tag);
    setCopied(true);
  };

  return (
    <Modal visible={!!entry} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable style={s.sheetBackdrop} onPress={close} accessibilityLabel={t('studio.close')} accessibilityRole="button" />
      {entry ? (
        <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
          <TopLight />
          <View style={s.grabber} />

          <View style={{ gap: 6 }}>
            <Text style={s.sheetKicker}>{rank ? t('studio.rankInRun', { rank }) : t('studio.tagKicker')}</Text>
            <Text style={s.sheetTag} selectable>
              {entry.tag}
            </Text>
          </View>

          <View style={s.scoreRow}>
            <Text style={[s.scoreBig, strong && { color: C.acc }]}>{entry.score}</Text>
            <View style={{ flex: 1, gap: 8 }}>
              <View style={s.meterHead}>
                <Text style={s.verdict}>{verdict(t, entry.score)}</Text>
                <Text style={s.mono}>/100</Text>
              </View>
              <Meter value={entry.score / 100} color={strong ? C.acc : C.text} height={4} gradient={strong} />
            </View>
          </View>

          <View style={s.signals}>
            <Signal label={t('studio.searchDemand')} value={t(LEVEL_WORD[demand])} good={demand === 'high'} bad={demand === 'low'} hint={t('studio.searchDemandHint')} />
            <Signal
              label={t('studio.competition')}
              value={t(LEVEL_WORD[competition])}
              good={competition === 'low'}
              bad={competition === 'high'}
              hint={t('studio.competitionHint')}
            />
            {entry.signals?.record ? (
              <Signal
                label={t('studio.onRealUploads')}
                value={record(t, entry)}
                good={entry.signals.record === 'proven'}
                bad={entry.signals.record === 'weak'}
                hint={t('studio.onRealUploadsHint')}
                last
              />
            ) : (
              <Signal label={t('studio.onRealUploads')} value={t('studio.notEnoughUploads')} hint={t('studio.notEnoughUploadsHint')} last />
            )}
          </View>

          {entry.reason ? (
            <View style={{ gap: 6 }}>
              <Text style={s.sheetKicker}>{t('studio.whyThisScore')}</Text>
              <Text style={s.reason}>{entry.reason}</Text>
            </View>
          ) : null}

          <View style={s.row}>
            <Button title={copied ? t('studio.copied') : t('studio.copyTag')} variant="secondary" size="md" style={{ flex: 1 }} onPress={() => void copy()} />
            <Button title={t('studio.removeTag')} variant="secondary" size="md" style={{ flex: 1 }} onPress={() => onRemove(entry.tag)} />
          </View>
          <Button title={t('studio.done')} size="md" onPress={close} />
        </View>
      ) : null}
    </Modal>
  );
}

function Signal({ label, value, hint, good, bad, last }: { label: string; value: string; hint: string; good?: boolean; bad?: boolean; last?: boolean }) {
  const C = useColors();
  const s = useStyles();
  return (
    <View style={[s.signal, last && { borderBottomWidth: 0 }]} accessible accessibilityLabel={`${label}: ${value}. ${hint}`}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.signalLabel}>{label}</Text>
        <Text style={s.muted}>{hint}</Text>
      </View>
      <View style={s.signalValue}>
        <View style={[s.signalDot, good && { backgroundColor: C.acc }, bad && { backgroundColor: C.danger }]} />
        <Text style={[s.signalText, good && { color: C.acc }]}>{value}</Text>
      </View>
    </View>
  );
}

const RANK_ROW_H = 68;
const RANK_VISIBLE = 10;

// Every tag best to worst: rank, score bar and what the score is made of. The top 10 first, then
// "Show all" for the rest. They're part of the page, so scrolling never gets stuck in the list.
function Ranking({ tags, scores }: { tags: string[]; scores: Map<string, ScoredTag> }) {
  const C = useColors();
  const s = useStyles();
  const t = useT();
  const [all, setAll] = useState(false);
  const rows = tags
    .map((tag) => ({ tag, entry: scores.get(keyOf(tag)) }))
    .sort((a, b) => (b.entry?.score ?? -1) - (a.entry?.score ?? -1));
  const more = rows.length > RANK_VISIBLE;
  return (
    <View style={{ gap: 8 }}>
      {more ? (
        <Text style={s.muted}>
          {t('studio.tagsOther', { count: rows.length })} · {all ? t('studio.allShown') : t('studio.topShown', { count: RANK_VISIBLE })}
        </Text>
      ) : null}
      <View style={s.rankBox}>
        {(all ? rows : rows.slice(0, RANK_VISIBLE)).map(({ tag, entry }, i) => (
          <View
            key={tag}
            style={[s.rankRow, i === 0 && { borderTopWidth: 0 }]}
            accessible
            accessibilityLabel={entry ? t('studio.rankRowA11y', { n: i + 1, tag, score: entry.score, levels: levels(t, entry) }) : t('studio.notScoredA11y', { tag })}>
            <Text style={s.rankNum}>{entry ? i + 1 : '–'}</Text>
            <View style={{ flex: 1, gap: 5 }}>
              <View style={s.meterHead}>
                <Text style={s.rankTag} numberOfLines={1}>
                  {tag}
                </Text>
                <Text style={s.rankScore}>{entry ? entry.score : '–'}</Text>
              </View>
              {entry ? <Meter value={entry.score / 100} color={entry.signals?.demand === 'high' ? C.acc : C.text} /> : null}
              <Text style={s.muted} numberOfLines={1}>
                {entry ? levels(t, entry) || t('studio.scoredOnRelevance') : t('studio.saveToScore')}
              </Text>
            </View>
          </View>
        ))}
      </View>
      {more ? (
        <Pressable onPress={() => setAll((v) => !v)} hitSlop={6} style={s.rankMore} accessibilityRole="button">
          <Text style={s.rankMoreText}>{all ? t('studio.showTop', { count: RANK_VISIBLE }) : t('studio.showAllTags', { count: rows.length })}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 18,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: C.line,
    backgroundColor: C.card,
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: C.line, marginBottom: 2 },
  sheetKicker: { color: C.t3, fontSize: 11, letterSpacing: 0.8, fontFamily: F.monoMedium },
  sheetTag: { color: C.text, fontSize: 20, lineHeight: 26, fontFamily: F.mono },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  scoreBig: { color: C.text, fontSize: 44, lineHeight: 48, fontFamily: F.monoMedium, minWidth: 64 },
  verdict: { color: C.text, fontSize: 15, ...font('600') },
  signals: { borderRadius: R.card, borderWidth: 1, borderColor: C.lineSoft, backgroundColor: C.card2, paddingHorizontal: 14 },
  signal: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  signalLabel: { color: C.text, fontSize: 14, ...font('500') },
  signalValue: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '45%' },
  signalDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.t3 },
  signalText: { color: C.t2, fontSize: 13, textAlign: 'right', flexShrink: 1, ...font('600') },
  reason: { color: C.t2, fontSize: 14, lineHeight: 20, ...font() },
  rankBox: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.lineSoft },
  rankRow: { height: RANK_ROW_H, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: C.lineSoft },
  rankMore: { alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 12 },
  rankMoreText: { color: C.t2, fontSize: 13.5, ...font('500') },
  rankNum: { width: 22, color: C.t2, fontSize: 13, fontFamily: F.monoMedium },
  rankTag: { flex: 1, color: C.text, fontSize: 13.5, fontFamily: F.mono },
  rankScore: { color: C.text, fontSize: 13.5, fontFamily: F.monoMedium },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.card2,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.t2, fontSize: 13, ...font('600') },
  usage: { flexDirection: 'row', gap: 20 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  meterValue: { color: C.text, fontSize: 13, fontFamily: F.mono },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  cardTitle: { color: C.text, fontSize: 17, flexShrink: 1, ...font('600') },
  muted: { color: C.t3, fontSize: 12, lineHeight: 17, flexShrink: 1, ...font() },
  error: { color: C.danger, fontSize: 13, ...font() },
  hint: { color: C.t3, fontSize: 11.5, fontFamily: F.mono },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: R.ctl,
    backgroundColor: C.card2,
    borderWidth: 1,
    borderColor: C.line,
  },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  sub: { color: C.t2, fontSize: 13, ...font() },
  mono: { color: C.t2, fontSize: 12.5, fontFamily: F.mono },
  kbd: {
    color: C.t2,
    fontSize: 12,
    fontFamily: F.mono,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: R.chip,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card2,
    overflow: 'hidden',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    paddingLeft: 14,
    paddingRight: 7,
    borderRadius: R.ctl,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
  },
  inputBare: { flex: 1, height: '100%', color: C.text, fontSize: 15, ...font() },
  hairRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 52,
    borderTopWidth: 1,
    borderTopColor: C.lineSoft,
  },
  hairLast: { borderBottomWidth: 1, borderBottomColor: C.lineSoft },
  hairTitle: { flex: 1, color: C.text, fontSize: 15, ...font() },
  hairDate: { width: 64, textAlign: 'right', color: C.t3, fontSize: 13, ...font() },
  reviewHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  reviewTitle: { color: C.text, fontSize: 20, letterSpacing: -0.4, ...font('600') },
  chipMore: {
    height: 30,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: R.chip,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.line,
  },
  input: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: R.ctl,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.card,
    color: C.text,
    fontSize: 15,
    ...font(),
  },
  textArea: { height: 220, paddingTop: 12, paddingBottom: 12, lineHeight: 21 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 30,
    paddingLeft: 10,
    paddingRight: 8,
    borderRadius: R.chip,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  chipNew: { borderColor: C.accLine, backgroundColor: C.accSoft },
  chipText: { color: C.text, fontFamily: F.mono, fontSize: 12.5 },
  chipX: { color: C.t3, fontSize: 14, marginTop: -1, ...font() },
  chipScore: { color: C.t3, fontFamily: F.mono, fontSize: 11 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotLow: { borderWidth: 1, borderColor: C.t3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  description: {
    padding: 14,
    borderRadius: R.ctl,
    overflow: 'hidden',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.lineSoft,
    color: C.t2,
    fontSize: 14,
    lineHeight: 21,
    ...font(),
  },
}));
