(() => {
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(raw) {
    const url = String(raw || '').trim();
    if (/^(https?:\/\/|tel:|\/)/i.test(url)) {
      return url;
    }
    return '';
  }

  function renderInline(escaped) {
    // Store inline code spans so formatting doesn't touch them
    const codes = [];
    let out = escaped.replace(/`([^`]+)`/g, (_, code) => {
      const idx = codes.length;
      codes.push(`<code>${code}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });

    // Safe links [label](url)
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, rawUrl) => {
      const clean = sanitizeUrl(rawUrl.replace(/&amp;/g, '&'));
      if (!clean) return label;
      const isTel = /^tel:/i.test(clean);
      const extra = isTel ? '' : ' target="_blank" rel="noopener noreferrer"';
      return `<a href="${escapeHtml(clean)}"${extra}>${label}</a>`;
    });

    // Bold and italic
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

    // Restore inline code
    out = out.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codes[Number(idx)] || '');
    return out;
  }

  function renderMarkdown(rawText) {
    const text = String(rawText || '').replace(/\r\n/g, '\n');
    const escaped = escapeHtml(text);

    // Extract fenced code blocks first
    const blocks = [];
    const withPlaceholders = escaped.replace(/```[^\n]*\n([\s\S]*?)```/g, (_, code) => {
      const idx = blocks.length;
      blocks.push(`<pre><code>${code.trimEnd()}</code></pre>`);
      return `\n\u0000BLOCK${idx}\u0000\n`;
    });

    const lines = withPlaceholders.split('\n');
    const html = [];
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) { html.push('</ul>'); inUl = false; }
      if (inOl) { html.push('</ol>'); inOl = false; }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        closeLists();
        continue;
      }

      const blockMatch = trimmed.match(/^\u0000BLOCK(\d+)\u0000$/);
      if (blockMatch) {
        closeLists();
        html.push(blocks[Number(blockMatch[1])] || '');
        continue;
      }

      if (/^---+$/.test(trimmed)) {
        closeLists();
        html.push('<hr>');
        continue;
      }

      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        closeLists();
        const level = headingMatch[1].length;
        html.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
        continue;
      }

      const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
      if (ulMatch) {
        if (inOl) { html.push('</ol>'); inOl = false; }
        if (!inUl) { html.push('<ul>'); inUl = true; }
        html.push(`<li>${renderInline(ulMatch[1])}</li>`);
        continue;
      }

      const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
      if (olMatch) {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (!inOl) { html.push('<ol>'); inOl = true; }
        html.push(`<li>${renderInline(olMatch[1])}</li>`);
        continue;
      }

      closeLists();
      html.push(`<p>${renderInline(trimmed)}</p>`);
    }

    closeLists();
    return html.join('');
  }

  window.MindCareMarkdown = { escapeHtml, renderMarkdown };
})();
