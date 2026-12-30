import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Btn, Modal, ModalFooter, LoadingState } from './index';
import T from '../../theme';
import Icon from './Icon';

// 'image' | 'pdf' | null (no in-page preview). Matches what the server accepts for uploads: JPG, PNG and PDF.
export function previewKind(name = '', type = '') {
  if (/^image\/(jpeg|png)$/.test(type) || /\.(jpe?g|png)$/i.test(name)) return 'image';
  if (type === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  return null;
}
const pathOf = (url) => { try { return new URL(url, window.location.origin).pathname; } catch { return ''; } };

// Shows an attachment without downloading it. Give it either `file` (chosen but not uploaded yet) or `load`, which
// returns { url, fileName } with a fresh private link. Anything that cannot be shown keeps an "open in a new tab" link.
export default function AttachmentPreview({ file, load, fileName, onClose }) {
  const [src, setSrc] = useState(null); // { url, name }
  const [err, setErr] = useState(''); const [broken, setBroken] = useState(false);
  useEffect(() => {
    let live = true; let objectUrl;
    setSrc(null); setErr(''); setBroken(false);
    if (file) { objectUrl = URL.createObjectURL(file); setSrc({ url: objectUrl, name: file.name }); }
    else load().then(r => live && setSrc({ url: r.url, name: r.fileName })).catch(e => live && setErr(e?.message || 'Could not open the file.'));
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = src?.name || fileName || 'Attachment';
  // Older uploads can have a display name without an extension; the stored path still has it.
  const kind = src && (previewKind(name, file?.type) || (file ? null : previewKind(pathOf(src.url))));
  const canOpen = src && (!file || kind);
  return createPortal(
    <Modal title={name} onClose={onClose} width={860}>
      {!src && !err && <LoadingState label="Opening the file…" />}
      {err && <div role="alert" style={{ color: T.dangerText, fontSize: 13 }}>{err}</div>}
      {src && kind === 'image' && !broken && <img src={src.url} alt={name} onError={() => setBroken(true)} style={{ display: 'block', maxWidth: '100%', maxHeight: '65vh', margin: '0 auto', borderRadius: 8 }} />}
      {src && kind === 'pdf' && <iframe src={src.url} title={`Preview of ${name}`} style={{ width: '100%', height: '65vh', border: `1px solid ${T.border}`, borderRadius: 8 }} />}
      {src && (!kind || broken) && <p style={{ fontSize: 13, color: T.muted }}>This file cannot be previewed here.{canOpen ? ' Open it in a new tab to view or download it.' : ' Choose a PDF, JPG or PNG file.'}</p>}
      {src && kind === 'pdf' && <p style={{ fontSize: 12, color: T.muted, margin: '8px 0 0' }}>Some phones cannot show a PDF inside the page. If it stays blank, open it in a new tab.</p>}
      <ModalFooter style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {canOpen && <a href={src.url} target="_blank" rel="noopener noreferrer" className="ac-btn ac-btn--md ac-btn--secondary" style={{ textDecoration: 'none' }}>Open in a new tab</a>}
        <Btn onClick={onClose}>Close</Btn>
      </ModalFooter>
    </Modal>,
    document.body,
  );
}

// The attachment's name as a button that opens the preview.
export function AttachmentLink({ file, load, fileName, label }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} style={{ background: 'none', border: 0, padding: 0, color: T.tealText, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', textDecoration: 'underline', overflowWrap: 'anywhere' }}>
        <Icon name="document" /> {label || `Preview ${file?.name || fileName || 'file'}`}
      </button>
      {open && <AttachmentPreview file={file} load={load} fileName={fileName} onClose={() => setOpen(false)} />}
    </>
  );
}
