function isNonSentenceLine(line: string): boolean {
  const normalized = line.trim().toLowerCase();

  if (!normalized) {
    return true;
  }

  return (
    /^(hi|hello)\b/.test(normalized) ||
    /^(best|thanks|regards|warm regards|warmly)\b/.test(normalized) ||
    normalized === "conduet"
  );
}

export function splitIntoParagraphs(text: string): string[] {
  return normalizeWhitespacePreservingParagraphs(text)
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

export function normalizeWhitespacePreservingParagraphs(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function splitIntoSentences(text: string): string[] {
  const lines = splitIntoParagraphs(text)
    .flatMap((paragraph) => paragraph.split("\n"))
    .map((line) => line.trim())
    .filter((line) => !isNonSentenceLine(line));

  return lines
    .flatMap((line) => line.split(/(?<=[.!?])\s+/))
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

export function countWords(text: string): number {
  return text.match(/[A-Za-z0-9']+/g)?.length ?? 0;
}

export function getSentenceStartWord(sentence: string): string | undefined {
  const match = sentence.replace(/^[^A-Za-z0-9]+/, "").match(/[A-Za-z0-9']+/);
  return match?.[0]?.toLowerCase();
}

export function normalizeForComparison(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
