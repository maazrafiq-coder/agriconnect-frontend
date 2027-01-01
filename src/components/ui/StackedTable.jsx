import { useLayoutEffect, useRef } from 'react';

// Drop-in for <table className="ac-table"> where the rows are already written as
// JSX: on phones (<=640px) each row becomes a labelled card (see .ac-table--stack
// in global.css). The labels are copied from the header cells, so the markup does
// not have to repeat them on every <td>. For new lists prefer <DataTable>.
const label = (th) => {
  if (!th || th.querySelector('.ac-sr-only')) return '';
  const t = (th.textContent || '').trim();
  return t && t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t; // "WHEN" -> "When"
};

export default function StackedTable({ className = '', children, ...rest }) {
  const ref = useRef(null);
  // Runs after every render so rows added later (paging, filters) are labelled too.
  useLayoutEffect(() => {
    const table = ref.current;
    if (!table) return;
    const heads = [...table.querySelectorAll('thead th')].map(label);
    table.querySelectorAll('tbody tr').forEach(tr => {
      const cells = [...tr.children];
      const aligned = cells.length === heads.length;
      cells.forEach((td, i) => td.setAttribute('data-label', aligned ? heads[i] : ''));
    });
  });
  return <table ref={ref} className={`ac-table ac-table--stack ${className}`.trim()} {...rest}>{children}</table>;
}
