#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs';

const TARGETS = {
  maxSentenceWords: 25,
  maxParagraphSentences: 4,
};

const ABBREVIATION_BEFORE_PERIOD = /(?:^|[\s(])(?:e\.g|i\.e|vs|cf|approx)$/;

function main() {
  const paths = process.argv.slice(2);
  if (paths.length === 0) {
    fail('no file paths given. Usage: docs-stats.mjs <file.md|file.mdx>...');
  }
  const sources = paths.map(readSource);
  const reports = sources.map((source) => formatReport(source.path, analyze(source.text)));
  console.log(reports.join('\n\n'));
}

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

function readSource(path) {
  let stats;
  try {
    stats = statSync(path);
  } catch {
    return fail(`file not found: ${path}`);
  }
  if (!stats.isFile()) {
    return fail(`not a file: ${path}`);
  }
  try {
    return { path, text: readFileSync(path, 'utf8') };
  } catch (error) {
    return fail(`cannot read ${path}: ${error.message}`);
  }
}

function analyze(text) {
  const lines = text.replace(/^﻿/, '').split(/\r\n|\r|\n/);
  const proseLines = blankIgnoredLines(lines);
  const cleanLines = stripMarkup(proseLines);
  const blocks = splitBlocks(cleanLines);
  return summarize(blocks);
}

function summarize(blocks) {
  const result = {
    words: 0,
    headingDepth: 0,
    longSentences: [],
    longParagraphs: [],
  };
  for (const block of blocks) {
    result.words += countWords(block.text);
    if (block.kind === 'heading') {
      result.headingDepth = Math.max(result.headingDepth, block.depth);
    }
    if (block.kind === 'paragraph') {
      checkParagraph(block, result);
    }
  }
  return result;
}

function checkParagraph(paragraph, result) {
  const sentences = splitSentences(paragraph.text);
  if (sentences.length > TARGETS.maxParagraphSentences) {
    result.longParagraphs.push({ line: paragraph.line, sentences: sentences.length });
  }
  for (const sentence of sentences) {
    if (sentence.words > TARGETS.maxSentenceWords) {
      result.longSentences.push({
        line: lineAtOffset(paragraph, sentence.offset),
        words: sentence.words,
      });
    }
  }
}

function formatReport(path, result) {
  const lines = [
    path,
    `  words: ${result.words}`,
    `  heading depth: ${result.headingDepth}`,
    `  sentences over ${TARGETS.maxSentenceWords} words: ${result.longSentences.length}`,
  ];
  for (const item of result.longSentences) {
    lines.push(`    line ${item.line}: ${item.words} words`);
  }
  lines.push(
    `  paragraphs over ${TARGETS.maxParagraphSentences} sentences: ${result.longParagraphs.length}`,
  );
  for (const item of result.longParagraphs) {
    lines.push(`    line ${item.line}: ${item.sentences} sentences`);
  }
  return lines.join('\n');
}

function blankIgnoredLines(lines) {
  const frontmatterEnd = findFrontmatterEnd(lines);
  const result = [];
  let fence = null;
  let statementDepth = 0;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (index <= frontmatterEnd) {
      result.push('');
    } else if (fence) {
      if (closesFence(line, fence)) {
        fence = null;
      }
      result.push('');
    } else if (openFence(line)) {
      fence = openFence(line);
      result.push('');
    } else if (statementDepth > 0) {
      statementDepth += bracketBalance(line);
      result.push('');
    } else if (/^(?:import|export)\s/.test(line)) {
      statementDepth = Math.max(0, bracketBalance(line));
      result.push('');
    } else {
      result.push(line);
    }
  }
  return result;
}

function findFrontmatterEnd(lines) {
  if (lines[0] === undefined || lines[0].trimEnd() !== '---') {
    return -1;
  }
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index].trimEnd() === '---') {
      return index;
    }
  }
  return -1;
}

function openFence(line) {
  const match = line.match(/^\s*(`{3,}(?=[^`]*$)|~{3,})/);
  if (!match) {
    return null;
  }
  return { char: match[1][0], length: match[1].length };
}

function closesFence(line, fence) {
  const match = line.match(/^\s*(`+|~+)\s*$/);
  return match !== null && match[1][0] === fence.char && match[1].length >= fence.length;
}

function bracketBalance(line) {
  let balance = 0;
  for (const char of line) {
    if ('{[('.includes(char)) {
      balance += 1;
    } else if ('}])'.includes(char)) {
      balance -= 1;
    }
  }
  return balance;
}

function stripMarkup(lines) {
  const withoutInlineCode = lines.map((line) => line.replace(/(`+)(.+?)\1/g, 'code'));
  const joined = withoutInlineCode.join('\n');
  const withoutComments = joined
    .replace(/<!--[\s\S]*?-->/g, replaceKeepingNewlines)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, replaceKeepingNewlines);
  const withoutTags = withoutComments.replace(
    /<\/?[A-Za-z][\w.:-]*(?:"[^"]*"|'[^']*'|\{[^{}]*\}|[^>"'{}])*>/g,
    replaceKeepingNewlines,
  );
  return withoutTags.split('\n');
}

function replaceKeepingNewlines(match) {
  return ` ${match.replace(/[^\n]/g, '')}`;
}

function splitBlocks(lines) {
  const blocks = [];
  let paragraph = null;
  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    let text = rawLine.trim();
    if (text === '' || isSkippedLine(text)) {
      paragraph = null;
      return;
    }
    const heading = text.match(/^(#{1,6})\s+(.*?)(?:\s+#+)?$/);
    if (heading) {
      blocks.push({
        kind: 'heading',
        line: lineNumber,
        depth: heading[1].length,
        text: cleanInline(heading[2]),
      });
      paragraph = null;
      return;
    }
    if (text.startsWith('|')) {
      blocks.push({ kind: 'table', line: lineNumber, text: cleanInline(text) });
      paragraph = null;
      return;
    }
    text = text.replace(/^(?:>\s?)+/, '').trim();
    if (text === '') {
      paragraph = null;
      return;
    }
    const item = text.match(/^(?:[-*+]|\d+[.)])\s+(.*)$/);
    if (item) {
      paragraph = startParagraph(blocks, lineNumber, cleanInline(item[1]));
    } else if (paragraph) {
      addToParagraph(paragraph, lineNumber, cleanInline(text));
    } else {
      paragraph = startParagraph(blocks, lineNumber, cleanInline(text));
    }
  });
  return blocks;
}

function isSkippedLine(text) {
  return text.startsWith(':::') || /^(?:-{3,}|\*{3,}|_{3,})$/.test(text.replace(/\s/g, ''));
}

function cleanInline(text) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/\*\*|\*|~~/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function startParagraph(blocks, lineNumber, text) {
  const paragraph = {
    kind: 'paragraph',
    line: lineNumber,
    text,
    lineStarts: [{ offset: 0, lineNumber }],
  };
  blocks.push(paragraph);
  return paragraph;
}

function addToParagraph(paragraph, lineNumber, text) {
  paragraph.text += ` ${text}`;
  paragraph.lineStarts.push({ offset: paragraph.text.length - text.length, lineNumber });
}

function lineAtOffset(paragraph, offset) {
  let lineNumber = paragraph.line;
  for (const start of paragraph.lineStarts) {
    if (start.offset <= offset) {
      lineNumber = start.lineNumber;
    }
  }
  return lineNumber;
}

function splitSentences(text) {
  const segments = [];
  const boundary = /[.!?]+["'’”)\]]*(?=\s|$)/g;
  let start = 0;
  let match;
  while ((match = boundary.exec(text)) !== null) {
    const before = text.slice(0, match.index).toLowerCase();
    if (match[0] === '.' && ABBREVIATION_BEFORE_PERIOD.test(before)) {
      continue;
    }
    const end = match.index + match[0].length;
    segments.push({ start, text: text.slice(start, end) });
    start = end;
  }
  segments.push({ start, text: text.slice(start) });
  return segments
    .map((segment) => {
      const leading = segment.text.length - segment.text.trimStart().length;
      return { offset: segment.start + leading, words: countWords(segment.text) };
    })
    .filter((sentence) => sentence.words > 0);
}

function countWords(text) {
  return text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

main();
