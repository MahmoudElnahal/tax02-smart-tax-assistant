import { KNOWLEDGE_CHUNKS } from '../data/knowledgeChunks.ts';
import type { KnowledgeChunk } from './types.ts';

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[^\p{L}\p{N}\s.%]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface RetrievedChunk {
  chunk: KnowledgeChunk;
  keywordScore: number;
  semanticScore: number;
  combinedScore: number;
}

export function retrieveKnowledgeChunks(
  query: string,
  options?: {
    queryEmbedding?: number[];
    chunkEmbeddings?: Record<string, number[]>;
    topK?: number;
  }
): RetrievedChunk[] {
  const normQuery = normalizeText(query);
  const queryTokens = normQuery.split(' ').filter((t) => t.length >= 2);
  const topK = options?.topK ?? 4;

  const scored: RetrievedChunk[] = KNOWLEDGE_CHUNKS.map((chunk) => {
    const searchable = normalizeText(
      `${chunk.titleAr} ${chunk.titleEn} ${chunk.keywords.join(' ')} ${chunk.textAr} ${chunk.textEn}`
    );

    let hits = 0;
    for (const kw of chunk.keywords) {
      const normKw = normalizeText(kw);
      if (normKw && normQuery.includes(normKw)) {
        hits += 2.5;
      }
    }
    for (const token of queryTokens) {
      if (searchable.includes(token)) {
        hits += 1;
      }
    }

    const keywordScore = Math.min(1, hits / Math.max(4, queryTokens.length + 2));

    let semanticScore = 0;
    if (options?.queryEmbedding && options?.chunkEmbeddings?.[chunk.id]) {
      semanticScore = Math.max(
        0,
        cosineSimilarity(options.queryEmbedding, options.chunkEmbeddings[chunk.id])
      );
    }

    const combinedScore = options?.queryEmbedding
      ? keywordScore * 0.55 + semanticScore * 0.45
      : keywordScore;

    return {
      chunk,
      keywordScore,
      semanticScore,
      combinedScore,
    };
  });

  return scored
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .slice(0, topK);
}
