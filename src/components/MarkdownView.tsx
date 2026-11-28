import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface MarkdownViewProps {
  text: string;
  copyLabel: string;
  copiedLabel: string;
}

interface Segment {
  type: "text" | "code";
  content: string;
  lang?: string;
}

function splitMarkdownSegments(raw: string): Segment[] {
  const segments: Segment[] = [];
  const lines = raw.split(/\r?\n/);
  let inCode = false;
  let codeLang = "code";
  let buffer: string[] = [];

  for (const line of lines) {
    const openMatch = !inCode ? line.match(/^```([a-zA-Z0-9_+-]*)\s*$/) : null;
    if (openMatch) {
      if (buffer.length > 0) {
        segments.push({ type: "text", content: buffer.join("\n") });
        buffer = [];
      }
      inCode = true;
      codeLang = openMatch[1] || "code";
      continue;
    }

    if (inCode && /^```\s*$/.test(line)) {
      segments.push({
        type: "code",
        lang: codeLang,
        content: buffer.join("\n"),
      });
      buffer = [];
      inCode = false;
      codeLang = "code";
      continue;
    }

    buffer.push(line);
  }

  if (buffer.length > 0) {
    segments.push({
      type: inCode ? "code" : "text",
      lang: inCode ? codeLang : undefined,
      content: buffer.join("\n"),
    });
  }

  return segments;
}

function renderInlineTokens(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(`[^`]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*)|(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      nodes.push(
        <code
          key={`ic-${keyIdx++}`}
          className="font-mono-code text-[0.87em] px-1.5 py-0.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
        >
          {match[1].slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[var(--text-primary)]">
          {match[2].slice(2, -2)}
        </strong>
      );
    } else if (match[3]) {
      nodes.push(
        <em key={`i-${keyIdx++}`} className="italic">
          {match[3].slice(1, -1)}
        </em>
      );
    } else if (match[4] && match[5] && match[6]) {
      nodes.push(
        <a
          key={`a-${keyIdx++}`}
          href={match[6]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent)] underline underline-offset-2 hover:opacity-80"
        >
          {match[5]}
        </a>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function CodeCard({
  code,
  lang,
  copyLabel,
  copiedLabel,
}: {
  code: string;
  lang: string;
  copyLabel: string;
  copiedLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[#0d0e11] text-[#e6edf3]">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#17191d] border-b border-white/10 text-xs text-slate-400">
        <span className="font-mono-code">{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? copiedLabel : copyLabel}</span>
        </button>
      </div>
      <pre className="m-0 p-3.5 overflow-x-auto font-mono-code text-[13px] leading-relaxed custom-scroll">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function TextBlocks({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let listType: "ul" | "ol" | null = null;
  let listItems: React.ReactNode[] = [];
  let keyCounter = 0;

  const flushList = () => {
    if (!listType || listItems.length === 0) return;
    if (listType === "ul") {
      elements.push(
        <ul key={`ul-${keyCounter++}`} className="my-2 pl-5 list-disc space-y-1">
          {listItems}
        </ul>
      );
    } else {
      elements.push(
        <ol key={`ol-${keyCounter++}`} className="my-2 pl-5 list-decimal space-y-1">
          {listItems}
        </ol>
      );
    }
    listType = null;
    listItems = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList();
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      flushList();
      elements.push(
        <hr key={`hr-${keyCounter++}`} className="my-3 border-t border-[var(--border-subtle)]" />
      );
      continue;
    }

    if (/^###\s+/.test(trimmed)) {
      flushList();
      elements.push(
        <h3 key={`h3-${keyCounter++}`} className="mt-3.5 mb-1.5 text-[1.06em] font-semibold">
          {renderInlineTokens(trimmed.replace(/^###\s+/, ""))}
        </h3>
      );
      continue;
    }

    if (/^##\s+/.test(trimmed)) {
      flushList();
      elements.push(
        <h2 key={`h2-${keyCounter++}`} className="mt-4 mb-2 text-[1.16em] font-semibold">
          {renderInlineTokens(trimmed.replace(/^##\s+/, ""))}
        </h2>
      );
      continue;
    }

    if (/^#\s+/.test(trimmed)) {
      flushList();
      elements.push(
        <h1 key={`h1-${keyCounter++}`} className="mt-4 mb-2 text-[1.28em] font-semibold">
          {renderInlineTokens(trimmed.replace(/^#\s+/, ""))}
        </h1>
      );
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      flushList();
      elements.push(
        <blockquote
          key={`bq-${keyCounter++}`}
          className="my-2 px-3.5 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
        >
          {renderInlineTokens(trimmed.replace(/^>\s?/, ""))}
        </blockquote>
      );
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      if (listType !== "ul") {
        flushList();
        listType = "ul";
      }
      listItems.push(
        <li key={`li-${keyCounter++}`}>{renderInlineTokens(trimmed.replace(/^[-*•]\s+/, ""))}</li>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      if (listType !== "ol") {
        flushList();
        listType = "ol";
      }
      listItems.push(
        <li key={`li-${keyCounter++}`}>
          {renderInlineTokens(trimmed.replace(/^\d+\.\s+/, ""))}
        </li>
      );
      continue;
    }

    flushList();
    elements.push(
      <p key={`p-${keyCounter++}`} className="my-1.5 leading-relaxed">
        {renderInlineTokens(rawLine)}
      </p>
    );
  }

  flushList();
  return <>{elements}</>;
}

export const MarkdownView: React.FC<MarkdownViewProps> = ({
  text,
  copyLabel,
  copiedLabel,
}) => {
  const segments = splitMarkdownSegments(text);
  return (
    <div className="space-y-1 break-words text-[var(--text-primary)]">
      {segments.map((seg, i) =>
        seg.type === "code" ? (
          <CodeCard
            key={`seg-${i}`}
            code={seg.content}
            lang={seg.lang || "code"}
            copyLabel={copyLabel}
            copiedLabel={copiedLabel}
          />
        ) : (
          <TextBlocks key={`seg-${i}`} content={seg.content} />
        )
      )}
    </div>
  );
};
