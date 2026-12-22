// Milestone 7 — Admin Portal › Website content. ADMIN only (the API refuses everyone else, the tab is hidden for moderators).
// Edit text per page → Save draft → Preview → Publish (explicit confirmation) → history / restore.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Btn, Alert, LoadingState, ErrorState, EmptyState, Modal, ModalFooter, Badge, ConfirmDialog } from '../../ui';
import Footer from '../../Footer';
import { HelpPage, DisputesPage, ContactPage, TermsPage } from '../../../pages/InfoPages';
import { CmsPreviewProvider } from '../../../lib/cms';
import { apiCmsListPages, apiCmsGetPage, apiCmsSaveDraft, apiCmsRevisions, apiCmsRevision, apiCmsPublish, apiCmsRestore } from '../../../lib/api';
import { contentFromValues, effectiveText, isDirty, changedFields, groupFields, fieldProblem } from '../../../lib/cmsEditor';
import T from '../../../theme';

const when = (d) => (d ? new Date(d).toLocaleString() : '—');
const card = { background: '#fff', border: `1px solid ${T.border}`, borderRadius: T.radiusLg, padding: 16 };
const input = { width: '100%', padding: '9px 12px', border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 14, fontFamily: 'inherit', boxSizing: 'border-box', background: '#fff', color: T.text };

export default function AdminContentSection() {
  const [pages, setPages] = useState(null);
  const [error, setError] = useState(null);
  const [openKey, setOpenKey] = useState(null);

  const load = useCallback(() => {
    setError(null);
    apiCmsListPages().then(r => setPages(Array.isArray(r) ? r : [])).catch(e => setError(e.message || 'Could not load website pages.'));
  }, []);
  useEffect(() => { load(); }, [load]);

  if (openKey) return <PageEditor pageKey={openKey} onBack={() => { setOpenKey(null); load(); }} />;

  return (
    <div>
      <h2 style={{ margin: '0 0 4px', fontSize: 20, color: T.green }}>Website content</h2>
      <p style={{ margin: '0 0 16px', color: T.muted, fontSize: 14, maxWidth: 680 }}>
        Edit the wording of public pages without a redeploy. Changes stay in a draft until you publish them. Blank fields keep the built-in text.
        Layout, links, prices and portal screens are not editable here.
      </p>
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && pages === null && <LoadingState label="Loading pages…" />}
      {pages && pages.length === 0 && <EmptyState icon="inbox" title="No editable pages" />}
      {pages && pages.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 14 }}>
          {pages.map(p => (
            <div key={p.key} style={{ ...card, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 600, color: T.text }}>{p.title}</div>
              <div style={{ fontSize: 13, color: T.muted }}>{p.route} · {p.fieldCount} editable texts</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 12 }}>
                {p.publishedVersion ? <Badge label={`Published v${p.publishedVersion}`} type="green" /> : <Badge label="Built-in text" type="gray" />}
                {p.hasDraft && <Badge label={`Draft v${p.draftVersion}`} type="gold" />}
              </div>
              <div style={{ fontSize: 12, color: T.muted }}>
                {p.publishedAt ? `Last published ${when(p.publishedAt)}` : 'Never published'}
              </div>
              <div style={{ marginTop: 'auto' }}><Btn variant="secondary" size="sm" onClick={() => setOpenKey(p.key)}>Edit</Btn></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PageEditor({ pageKey, onBack }) {
  const [page, setPage] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [values, setValues] = useState({});
  const [saved, setSaved] = useState({});   // what the draft (or live page) currently holds
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);     // { tone, text }
  const [preview, setPreview] = useState(false);
  const [dlg, setDlg] = useState(null);     // 'publish' | 'leave'
  const [tab, setTab] = useState('edit');   // edit | history

  const load = useCallback(() => {
    setLoadError(null);
    return apiCmsGetPage(pageKey).then(p => {
      setPage(p);
      const start = (p.draft?.content ?? p.published?.content) || {};
      setValues({ ...start }); setSaved({ ...start });
    }).catch(e => setLoadError(e.message || 'Could not load this page.'));
  }, [pageKey]);
  useEffect(() => { load(); }, [load]);

  const fields = page?.fields || [];
  const groups = useMemo(() => groupFields(fields), [fields]);
  const problems = useMemo(() => Object.fromEntries(fields.map(f => [f.key, fieldProblem(f, values[f.key])]).filter(([, v]) => v)), [fields, values]);
  const dirty = isDirty(values, saved);
  const hasProblems = Object.keys(problems).length > 0;
  const draftReady = !!page?.draft && !dirty;
  const liveContent = page?.published?.content || {};

  const save = async () => {
    setSaving(true); setMsg(null);
    try {
      const r = await apiCmsSaveDraft(pageKey, { content: contentFromValues(values), baseVersion: page.latestVersion, note: note.trim() });
      setNote('');
      await load();
      setMsg({ tone: 'success', text: r?.unchanged ? 'No changes to save — the draft already matches.' : `Draft saved (v${r?.version}). It is not live until you publish it.` });
    } catch (e) {
      setMsg({ tone: 'danger', text: e.status === 409 ? `${e.message} Reload to see the latest version (your unsaved edits will be replaced).` : (e.message || 'Could not save the draft.'), conflict: e.status === 409 });
    } finally { setSaving(false); }
  };

  if (loadError) return <div><Btn variant="secondary" size="sm" onClick={onBack}>← All pages</Btn><div style={{ marginTop: 12 }}><ErrorState message={loadError} onRetry={load} /></div></div>;
  if (!page) return <LoadingState label="Loading page…" />;

  const publishChanges = changedFields(fields, liveContent, page.draft?.content || {});

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <Btn variant="secondary" size="sm" onClick={() => (dirty ? setDlg('leave') : onBack())}>← All pages</Btn>
        <h2 style={{ margin: 0, fontSize: 20, color: T.green }}>{page.title}</h2>
        <span style={{ fontSize: 13, color: T.muted }}>{page.route}</span>
        {page.published ? <Badge label={`Published v${page.published.version}`} type="green" /> : <Badge label="Built-in text" type="gray" />}
        {page.draft && <Badge label={`Draft v${page.draft.version}`} type="gold" />}
        {dirty && <Badge label="Unsaved changes" type="red" />}
      </div>

      <div role="tablist" aria-label="Page sections" style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        {[['edit', 'Edit text'], ['history', 'History']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            style={{ padding: '8px 14px', borderRadius: 8, border: `1px solid ${tab === id ? T.green : T.border}`, background: tab === id ? T.soft : '#fff', color: T.green, fontWeight: 600, fontSize: 14, fontFamily: 'inherit', cursor: 'pointer' }}>{label}</button>
        ))}
      </div>

      {msg && (
        <Alert tone={msg.tone} style={{ marginBottom: 12 }}>
          {msg.text} {msg.conflict && <Btn size="sm" variant="secondary" onClick={() => { setMsg(null); load(); }}>Reload</Btn>}
        </Alert>
      )}

      {tab === 'edit' && (
        <>
          {groups.map(g => (
            <section key={g.name} aria-label={g.name} style={{ ...card, marginBottom: 14 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15, color: T.green }}>{g.name}</h3>
              <div style={{ display: 'grid', gap: 14 }}>
                {g.fields.map(f => {
                  const v = values[f.key] ?? '';
                  const id = `cms-${pageKey}-${f.key}`;
                  const p = problems[f.key];
                  const Tag = f.multiline ? 'textarea' : 'input';
                  return (
                    <div key={f.key}>
                      <label htmlFor={id} style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{f.label}</label>
                      <Tag id={id} value={v} rows={f.multiline ? 4 : undefined} onChange={e => setValues(s => ({ ...s, [f.key]: e.target.value }))}
                        placeholder={f.default} aria-invalid={!!p} aria-describedby={`${id}-help`} style={{ ...input, ...(f.multiline ? { resize: 'vertical', lineHeight: 1.5 } : {}), borderColor: p ? T.danger || '#B42318' : T.border }} />
                      <div id={`${id}-help`} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', fontSize: 12, color: p ? (T.danger || '#B42318') : T.muted, marginTop: 3 }}>
                        <span>{p || (v.trim() ? 'Custom text' : 'Using the built-in text (shown greyed above)')}</span>
                        <span>
                          {v.length}/{f.max}
                          {v.trim() !== '' && <>{' · '}<button type="button" onClick={() => setValues(s => ({ ...s, [f.key]: '' }))} style={{ background: 'none', border: 'none', padding: 0, color: T.mid, cursor: 'pointer', fontSize: 12, fontFamily: 'inherit', textDecoration: 'underline' }}>Use built-in text</button></>}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          <div style={{ ...card, display: 'grid', gap: 10 }}>
            <label htmlFor="cms-note" style={{ fontSize: 13, fontWeight: 600 }}>Note for the history (optional)</label>
            <input id="cms-note" maxLength={200} value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Updated hero wording" style={input} />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Btn onClick={save} disabled={saving || !dirty || hasProblems}>{saving ? 'Saving…' : 'Save draft'}</Btn>
              <Btn variant="secondary" onClick={() => setPreview(true)}>Preview</Btn>
              <Btn variant="gold" onClick={() => setDlg('publish')} disabled={!draftReady}>Publish…</Btn>
            </div>
            <div style={{ fontSize: 12, color: T.muted }}>
              {hasProblems ? 'Fix the highlighted fields before saving.'
                : dirty ? 'Save the draft first — only a saved draft can be published.'
                : page.draft ? 'The saved draft is ready to review and publish.'
                : 'No draft. Change some text to start one.'}
            </div>
          </div>
        </>
      )}

      {tab === 'history' && <History pageKey={pageKey} page={page} dirty={dirty} onRestored={async () => { await load(); setTab('edit'); setMsg({ tone: 'success', text: 'Restored as a new draft. Review it, then publish when ready.' }); }} />}

      {preview && <PreviewModal pageKey={pageKey} fields={fields} values={values} onClose={() => setPreview(false)} />}

      {dlg === 'publish' && (
        <ConfirmDialog
          title={`Publish ${page.title}?`}
          description="This changes the live website for every visitor straight away."
          rows={[['Page', `${page.title} (${page.route})`], ['Draft', `v${page.draft.version}`], ['Texts changed', String(publishChanges.length)]]}
          consequences={publishChanges.length
            ? publishChanges.slice(0, 12).map(c => `${c.label}: “${c.after.length > 70 ? c.after.slice(0, 70) + '…' : c.after}”`).concat(publishChanges.length > 12 ? [`…and ${publishChanges.length - 12} more`] : [])
            : ['No visible text differs from what is live now.']}
          confirmLabel="Publish to website"
          confirmingLabel="Publishing…"
          onConfirm={async () => { await apiCmsPublish(pageKey, page.draft.id); }}
          success={() => ({ title: 'Published', message: 'The new text is live. You can restore any earlier version from History.' })}
          onClose={() => setDlg(null)}
          onDone={() => { setDlg(null); setMsg({ tone: 'success', text: 'Published. The website now shows this text.' }); load(); }}
        />
      )}
      {dlg === 'leave' && (
        <ConfirmDialog
          title="Discard unsaved changes?"
          description="Your edits to this page have not been saved as a draft."
          danger confirmLabel="Discard and leave" onConfirm={async () => {}} onClose={() => setDlg(null)} onDone={onBack}
          success={() => ({ title: 'Discarded', message: 'Unsaved edits were discarded.' })}
        />
      )}
    </div>
  );
}

function History({ pageKey, page, dirty, onRestored }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [view, setView] = useState(null);
  const [restore, setRestore] = useState(null);
  const load = useCallback(() => { setError(null); apiCmsRevisions(pageKey).then(r => setRows(Array.isArray(r) ? r : [])).catch(e => setError(e.message || 'Could not load history.')); }, [pageKey]);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!rows) return <LoadingState label="Loading history…" />;
  if (rows.length === 0) return <EmptyState icon="inbox" title="No history yet" subtitle="Saved drafts and published versions will appear here." />;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {dirty && <Alert tone="warn">You have unsaved edits. Restoring creates a new draft and replaces them.</Alert>}
      {rows.map(r => (
        <div key={r.id} style={{ ...card, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <div style={{ fontWeight: 600 }}>Version {r.version} {r.restoredFromId && <span style={{ fontWeight: 400, color: T.muted }}>(restored)</span>}</div>
            <div style={{ fontSize: 12, color: T.muted }}>Saved {when(r.createdAt)}{r.createdBy ? ` by ${r.createdBy}` : ''}{r.publishedAt ? ` · Published ${when(r.publishedAt)}${r.publishedBy ? ` by ${r.publishedBy}` : ''}` : ''}</div>
            {r.note && <div style={{ fontSize: 13, marginTop: 2, overflowWrap: 'anywhere' }}>{r.note}</div>}
          </div>
          <Badge label={r.status === 'PUBLISHED' ? 'Live' : r.status === 'DRAFT' ? 'Draft' : 'Earlier'} type={r.status === 'PUBLISHED' ? 'green' : r.status === 'DRAFT' ? 'gold' : 'gray'} />
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn variant="secondary" size="sm" onClick={() => setView(r)}>View</Btn>
            {r.status !== 'DRAFT' && r.status !== 'PUBLISHED' && <Btn variant="secondary" size="sm" onClick={() => setRestore(r)}>Restore</Btn>}
          </div>
        </div>
      ))}
      {view && <RevisionModal pageKey={pageKey} fields={page.fields} rev={view} onClose={() => setView(null)} />}
      {restore && (
        <ConfirmDialog
          title={`Restore version ${restore.version}?`}
          description="This copies that version into a new draft. Nothing changes on the live website until you publish it."
          confirmLabel="Restore as draft" confirmingLabel="Restoring…"
          onConfirm={async () => { await apiCmsRestore(pageKey, restore.id); }}
          onClose={() => setRestore(null)}
          success={() => ({ title: 'Restored as a draft', message: 'Review it on the Edit tab, then publish when ready.' })}
          onDone={() => { setRestore(null); onRestored(); }}
        />
      )}
    </div>
  );
}

function RevisionModal({ pageKey, fields, rev, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { apiCmsRevision(pageKey, rev.id).then(setData).catch(e => setError(e.message || 'Could not load this version.')); }, [pageKey, rev.id]);
  const custom = data ? fields.filter(f => typeof data.content?.[f.key] === 'string' && data.content[f.key].trim()) : [];
  return (
    <Modal title={`Version ${rev.version}`} onClose={onClose} width={640}>
      {error && <ErrorState message={error} />}
      {!error && !data && <LoadingState />}
      {data && (custom.length === 0
        ? <p style={{ color: T.muted, fontSize: 14 }}>This version uses the built-in text everywhere.</p>
        : <div style={{ display: 'grid', gap: 10, maxHeight: '60vh', overflowY: 'auto' }}>
            {custom.map(f => (
              <div key={f.key}>
                <div style={{ fontSize: 12, color: T.muted }}>{f.group} › {f.label}</div>
                <div style={{ fontSize: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{data.content[f.key]}</div>
              </div>
            ))}
          </div>)}
      <ModalFooter><Btn variant="secondary" onClick={onClose}>Close</Btn></ModalFooter>
    </Modal>
  );
}

// Preview shows the text as it will read, including unsaved edits. Pages made only of text are rendered by the real
// page components; the home page and menu show the text without live data (listings, figures) or layout chrome.
const REAL = { help: HelpPage, disputes: DisputesPage, contact: ContactPage, terms: TermsPage };

function PreviewModal({ pageKey, fields, values, onClose }) {
  const text = effectiveText(fields, values);
  const Real = REAL[pageKey];
  return (
    <Modal title="Preview (not live)" onClose={onClose} width={860}>
      <Alert tone="info" style={{ marginBottom: 12 }}>This is a preview of your current edits. Nothing is published until you confirm.</Alert>
      <div style={{ border: `1px solid ${T.border}`, borderRadius: 8, maxHeight: '62vh', overflow: 'auto', background: T.bg || '#fff' }}>
        {Real && <CmsPreviewProvider content={{ [pageKey]: text }}><Real /></CmsPreviewProvider>}
        {pageKey === 'footer' && <CmsPreviewProvider content={{ footer: text }}><Footer /></CmsPreviewProvider>}
        {!Real && pageKey !== 'footer' && <TextPreview fields={fields} text={text} note={pageKey === 'home' ? 'Listings, live figures, icons and layout are not shown in this text preview.' : 'Shown as it appears in the Services menu.'} />}
      </div>
      <ModalFooter><Btn variant="secondary" onClick={onClose}>Close preview</Btn></ModalFooter>
    </Modal>
  );
}

function TextPreview({ fields, text, note }) {
  return (
    <div style={{ padding: 16 }}>
      <p style={{ margin: '0 0 12px', fontSize: 12, color: T.muted }}>{note}</p>
      {groupFields(fields).map(g => (
        <div key={g.name} style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: T.mid, marginBottom: 6 }}>{g.name}</div>
          {g.fields.map(f => <div key={f.key} style={{ fontSize: 14, marginBottom: 4, overflowWrap: 'anywhere' }}>{text[f.key]}</div>)}
        </div>
      ))}
    </div>
  );
}
