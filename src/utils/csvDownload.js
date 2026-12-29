// Keep number cells numeric. Text (including DHIS2 location names) is never a formula.
function csvCell(value) {
    if (value == null) return '';
    if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
    let text = String(value);
    if (/^\s*[=+@-]|^[\t\r\n]/u.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// UTF-8 BOM for spreadsheet apps; CRLF and escaped quotes for CSV readers.
export function encodeCsv(rows) {
    return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function downloadCsv({ filename, csv }) {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    try {
        link.href = url;
        link.download = filename;
        link.hidden = true;
        document.body.appendChild(link);
        link.click();
    } finally {
        link.remove();
        // Let the browser start its download before releasing the object URL.
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}
