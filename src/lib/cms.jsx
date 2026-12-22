// Milestone 7 — website text from the CMS, with the built-in text as the fallback.
//
// `useCms(pageKey)` returns a getter `c(key)`. It gives the published value when there is one, otherwise the
// built-in text from cmsDefaults.js, so a page renders correctly with an empty CMS, while the bundle is loading,
// and when the CMS cannot be reached (any error or timeout keeps the built-in text and shows nothing to visitors).
// The bundle is fetched once per page load and shared by every component.
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CMS_DEFAULTS } from './cmsDefaults';
import { apiGetCmsBundle } from './api';

const FETCH_TIMEOUT_MS = 4000;

// Built-in text for (page, key); '' for an unknown key.
export const cmsDefault = (page, key) => CMS_DEFAULTS[page]?.[key] ?? '';

// A non-empty string overrides the built-in text; anything else (missing, blank, wrong type) does not.
export function cmsValue(overrides, page, key) {
  const v = overrides?.[page]?.[key];
  return typeof v === 'string' && v.trim() !== '' ? v : cmsDefault(page, key);
}

const CmsContext = createContext({ pages: {} });

export function CmsProvider({ children }) {
  const [pages, setPages] = useState({});
  useEffect(() => {
    let alive = true;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl?.abort(), FETCH_TIMEOUT_MS);
    apiGetCmsBundle(ctrl ? { signal: ctrl.signal } : {})
      .then(r => { if (alive && r && typeof r.pages === 'object' && r.pages) setPages(r.pages); })
      .catch(() => { /* keep the built-in text */ })
      .finally(() => clearTimeout(timer));
    return () => { alive = false; clearTimeout(timer); ctrl?.abort(); };
  }, []);
  const value = useMemo(() => ({ pages }), [pages]);
  return <CmsContext.Provider value={value}>{children}</CmsContext.Provider>;
}

// Admin preview: shows the real page components with a draft in place of the published text.
// `content` is { [pageKey]: { [key]: text } } and replaces the live bundle for everything inside.
export function CmsPreviewProvider({ content, children }) {
  const value = useMemo(() => ({ pages: content || {} }), [content]);
  return <CmsContext.Provider value={value}>{children}</CmsContext.Provider>;
}

export function useCms(page) {
  const { pages } = useContext(CmsContext);
  return useMemo(() => (key) => cmsValue(pages, page, key), [pages, page]);
}
