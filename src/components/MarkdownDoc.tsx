import React from 'react';

interface MarkdownDocProps {
  content: string;
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={keyIdx++} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={keyIdx++}
          className="font-mono text-[0.85em] bg-slate-100 text-slate-800 px-1 py-0.5 rounded"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={keyIdx++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

/**
 * Safe React-element markdown renderer for legal policy drafts.
 * Avoids innerHTML / dangerouslySetInnerHTML entirely.
 */
export function MarkdownDoc({ content }: MarkdownDocProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let orderedItems: string[] = [];
  let blockKey = 0;

  const flushLists = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={blockKey++} className="list-disc pl-6 space-y-1.5 my-3 text-slate-700">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      listItems = [];
    }
    if (orderedItems.length > 0) {
      elements.push(
        <ol key={blockKey++} className="list-decimal pl-6 space-y-1.5 my-3 text-slate-700">
          {orderedItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      orderedItems = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      flushLists();
      continue;
    }

    if (/^---+$/.test(line)) {
      flushLists();
      elements.push(<hr key={blockKey++} className="my-6 border-slate-200" />);
      continue;
    }

    if (line.startsWith('### ')) {
      flushLists();
      elements.push(
        <h3
          key={blockKey++}
          className="font-sans text-base font-semibold text-slate-900 mt-6 mb-2"
        >
          {renderInline(line.slice(4))}
        </h3>
      );
      continue;
    }

    if (line.startsWith('## ')) {
      flushLists();
      elements.push(
        <h2
          key={blockKey++}
          className="font-sans text-lg font-semibold text-slate-900 mt-7 mb-2.5 pb-1.5 border-b border-slate-200"
        >
          {renderInline(line.slice(3))}
        </h2>
      );
      continue;
    }

    if (line.startsWith('# ')) {
      flushLists();
      elements.push(
        <h1
          key={blockKey++}
          className="font-sans text-2xl font-bold text-slate-900 mt-2 mb-4"
        >
          {renderInline(line.slice(2))}
        </h1>
      );
      continue;
    }

    const bulletMatch = line.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      if (orderedItems.length > 0) flushLists();
      listItems.push(bulletMatch[1]);
      continue;
    }

    const numMatch = line.match(/^\d+\.\s+(.*)$/);
    if (numMatch) {
      if (listItems.length > 0) flushLists();
      orderedItems.push(numMatch[1]);
      continue;
    }

    flushLists();
    elements.push(
      <p key={blockKey++} className="my-3 leading-[1.7] text-slate-800">
        {renderInline(line)}
      </p>
    );
  }

  flushLists();

  return (
    <article className="font-serif text-[15.5px] max-w-[72ch] text-slate-800">
      {elements}
    </article>
  );
}
