import { Fragment } from 'react';

// One table for every list: a real <table> on desktop, and on phones each row
// becomes a labelled card (CSS only, see .ac-table--stack in global.css).
//
// columns: [{ key, header, render?(row), align?, nowrap?, noLabel?, hideHeader? }]
//   - `header` doubles as the mobile label; set noLabel for action columns.
// expandedId / renderExpanded: optional full-width detail row under a row.
// rowProps(row): extra attributes for the <tr> (e.g. data-focus-id for deep links).
export default function DataTable({ columns, rows, rowKey = (r) => r.id, ariaLabel, expandedId, renderExpanded, rowProps }) {
  return (
    <div className="ac-table-wrap" role="region" aria-label={ariaLabel} tabIndex={0}>
      <table className="ac-table ac-table--stack">
        <thead>
          <tr>
            {columns.map(c => (
              <th key={c.key} scope="col" style={c.align ? { textAlign: c.align } : undefined}>
                {c.hideHeader ? <span className="ac-sr-only">{c.header}</span> : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const id = rowKey(row);
            const open = expandedId !== undefined && expandedId === id && renderExpanded;
            return (
              <Fragment key={id}>
                <tr {...(rowProps ? rowProps(row) : {})} className={open ? 'ac-row-open' : undefined}>
                  {columns.map(c => (
                    <td key={c.key} data-label={c.noLabel || c.hideHeader ? '' : c.header} style={c.align || c.nowrap ? { ...(c.align && { textAlign: c.align }), ...(c.nowrap && { whiteSpace: 'nowrap' }) } : undefined}>
                      {c.render ? c.render(row) : row[c.key]}
                    </td>
                  ))}
                </tr>
                {open && (
                  <tr className="ac-row-expanded"><td colSpan={columns.length} data-label="">{renderExpanded(row)}</td></tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
