export interface TextChunk {
  index: number;
  text: string;
  score: number;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her',
  'was', 'one', 'our', 'out', 'has', 'have', 'been', 'were', 'they', 'this',
  'that', 'with', 'from', 'what', 'when', 'where', 'which', 'who', 'will',
  'would', 'there', 'their', 'about', 'could', 'should', 'explain', 'analyze',
  'please', 'tell', 'file', 'document', 'files', 'documents', 'based', 'into',
  'these', 'those', 'them', 'then', 'than', 'some', 'more', 'very', 'just',
]);

/**
 * Neutralizes common prompt-injection delimiters/directives inside untrusted uploaded documents
 * while preserving the genuine informational text for analysis.
 */
export function sanitizeDocumentText(rawText: string): string {
  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .trim();

  return normalized.replace(
    /^(system|assistant|developer)\s*:/gim,
    '[document-label $1]:'
  );
}

/**
 * Splits large text into overlapping chunks along paragraph/line boundaries.
 */
export function chunkText(
  text: string,
  chunkSize = 2400,
  overlap = 200
): string[] {
  if (text.length <= chunkSize) {
    return [text];
  }

  const safeChunkSize = Math.max(100, chunkSize);
  const safeOverlap = Math.max(0, Math.min(overlap, Math.floor(safeChunkSize * 0.25)));

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + safeChunkSize, text.length);

    if (end < text.length) {
      const lastNewline = text.lastIndexOf('\n', end);
      const lastPeriod = text.lastIndexOf('. ', end);
      const breakPoint = Math.max(lastNewline, lastPeriod);
      if (breakPoint > start + safeChunkSize * 0.5) {
        end = breakPoint + 1;
      }
    }

    const slice = text.slice(start, end).trim();
    if (slice) {
      chunks.push(slice);
    }

    if (end >= text.length) break;
    start = Math.max(start + 1, end - safeOverlap);
  }

  return chunks;
}

/**
 * Selects the most relevant chunks from a large document given the user's query.
 * - Keeps opening and closing context when space permits.
 * - Uses keyword relevance scoring (filtering stop words) for targeted queries.
 * - Falls back to even stride sampling across the full document for broad overview queries.
 */
export function selectRelevantChunks(
  text: string,
  query: string,
  maxTotalChars = 6000,
  chunkSize = 1800
): { selectedText: string; totalChunks: number; truncated: boolean } {
  if (maxTotalChars <= 0) {
    return { selectedText: '', totalChunks: 1, truncated: text.length > 0 };
  }

  if (text.length <= maxTotalChars) {
    return { selectedText: text, totalChunks: 1, truncated: false };
  }

  const effectiveChunkSize = Math.min(chunkSize, Math.max(300, Math.floor(maxTotalChars * 0.55)));
  const chunks = chunkText(text, effectiveChunkSize, Math.min(180, Math.floor(effectiveChunkSize * 0.12)));

  const queryTerms = Array.from(
    new Set(
      query
        .toLowerCase()
        .split(/[^a-z0-9\u0900-\u097f]+/)
        .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
    )
  );

  let totalKeywordHits = 0;
  const scored: TextChunk[] = chunks.map((chunk, index) => {
    const lower = chunk.toLowerCase();
    let score = index === 0 ? 5 : index === chunks.length - 1 ? 2 : 0;
    let termMatches = 0;

    for (const term of queryTerms) {
      let pos = 0;
      let hits = 0;
      while ((pos = lower.indexOf(term, pos)) !== -1 && hits < 8) {
        hits++;
        pos += term.length;
      }
      if (hits > 0) {
        termMatches++;
        totalKeywordHits += hits;
        score += hits * 3 + 4; // Bonus for matching distinct query concepts
      }
    }

    if (termMatches >= 2) {
      score += termMatches * 5;
    }

    return { index, text: chunk, score };
  });

  const chosen: TextChunk[] = [];
  let charCount = 0;

  if (totalKeywordHits === 0 && chunks.length > 3) {
    // Broad query ("summarize this", "what's in these files"): sample evenly from start, middle, and end
    const maxChunksApprox = Math.max(1, Math.floor(maxTotalChars / Math.max(1, effectiveChunkSize * 0.85)));
    const stride = Math.max(1, Math.floor(chunks.length / maxChunksApprox));
    const indices = new Set<number>([0, chunks.length - 1]);
    for (let i = stride; i < chunks.length - 1 && indices.size < maxChunksApprox; i += stride) {
      indices.add(i);
    }

    for (const idx of Array.from(indices).sort((a, b) => a - b)) {
      const piece = chunks[idx];
      if (charCount + piece.length > maxTotalChars && chosen.length > 0) break;
      chosen.push({ index: idx, text: piece, score: 1 });
      charCount += piece.length;
    }
  } else {
    const ranked = [...scored].sort((a, b) => b.score - a.score || a.index - b.index);
    for (const item of ranked) {
      if (charCount + item.text.length > maxTotalChars && chosen.length > 0) {
        continue;
      }
      if (item.text.length > maxTotalChars && chosen.length === 0) {
        chosen.push({
          index: item.index,
          text: item.text.slice(0, maxTotalChars),
          score: item.score,
        });
        charCount = maxTotalChars;
        break;
      }
      chosen.push(item);
      charCount += item.text.length;
      if (charCount >= maxTotalChars) break;
    }
    chosen.sort((a, b) => a.index - b.index);
  }

  const selectedText = chosen
    .map((c) => `[Chunk ${c.index + 1}/${chunks.length}]\n${c.text}`)
    .join('\n\n---\n\n');

  return {
    selectedText,
    totalChunks: chunks.length,
    truncated: chosen.length < chunks.length,
  };
}
