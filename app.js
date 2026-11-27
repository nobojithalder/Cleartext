const source = document.querySelector('#source-text');
const cleaned = document.querySelector('#cleaned-text');
const inputCount = document.querySelector('#input-count');
const changeCount = document.querySelector('#change-count');
const pasteButton = document.querySelector('#paste-button');
const copyButton = document.querySelector('#copy-button');
const undoButton = document.querySelector('#undo-button');
const downloadButton = document.querySelector('#download-button');
const cleanButton = document.querySelector('#clean-button');
const clearButton = document.querySelector('#clear-button');
const sampleButton = document.querySelector('#sample-button');
const themeToggle = document.querySelector('#theme-toggle');
const themeMeta = document.querySelector('meta[name="theme-color"]');
const cleanPanel = document.querySelector('#clean-panel');
const signalsPanel = document.querySelector('#signals-panel');
const changeReview = document.querySelector('#change-review');
const reviewCount = document.querySelector('#review-count');
const beforeDiff = document.querySelector('#before-diff');
const afterDiff = document.querySelector('#after-diff');
const markedText = document.querySelector('#marked-text');
const signalCount = document.querySelector('#signal-count');
const signalDensity = document.querySelector('#signal-density');
const signalContext = document.querySelector('#signal-context');
const signalInspector = document.querySelector('#signal-inspector');
const signalUndoEdit = document.querySelector('#signal-undo-edit');
const fixFormattingBtn = document.querySelector('#fix-formatting-button');
const signalFilterReset = document.querySelector('#signal-filter-reset');
const tabCount = document.querySelector('#tab-count');
const signalList = document.querySelector('#signal-list');
const activeRulesHint = document.querySelector('#active-rules-hint');
const toast = document.querySelector('#toast');

const STORAGE_KEY = 'cleartext.options.v1';
const THEME_KEY = 'cleartext.theme.v1';
const STANDARD_RULES = new Set(['hidden', 'nbsp', 'dashes', 'quotes', 'ellipsis', 'trailing']);
const AI_CHAT_RULES = new Set([
  'hidden', 'nbsp', 'dashes', 'quotes', 'ellipsis', 'trailing',
  'markdown', 'bullets', 'citations', 'tracking', 'boilerplate',
]);

let toastTimer;
let copyFeedbackTimer;
let heavyUpdateTimer;
let undoCurrent = false;
let activeSignalFilter = null;
let selectedSignal = null;
let lastResult = '';
let lastChanges = 0;
const sourceEditHistory = [];

const options = Object.fromEntries([...document.querySelectorAll('[data-rule]')].map(input => [input.dataset.rule, input]));

const HIDDEN_CHARS = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;
const LINE_SEPARATORS = /[\u2028\u2029]/g;
const SPECIAL_SPACES = /[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g;

const suspiciousMap = {
  'а':'a','А':'A','е':'e','Е':'E','о':'o','О':'O','р':'p','Р':'P','с':'c','С':'C',
  'х':'x','Х':'X','у':'y','У':'Y','і':'i','І':'I','ј':'j','Ј':'J','ӏ':'l','ѕ':'s',
  'Ѕ':'S','ԁ':'d','Ԁ':'D','В':'B','Н':'H','К':'K','М':'M','Т':'T',
  'Α':'A','Β':'B','Ε':'E','Ζ':'Z','Η':'H','Ι':'I','Κ':'K','Μ':'M','Ν':'N','Ο':'O',
  'Ρ':'P','Τ':'T','Υ':'Y','Χ':'X','ο':'o','ρ':'p','ν':'v','τ':'t','υ':'u','χ':'x',
};
const LOOKALIKE_REGEX = new RegExp(`[${Object.keys(suspiciousMap).join('')}]`, 'g');

const CITATION_PATTERNS = [
  /[\uE200-\uE2FF][^\uE200-\uE2FF\n]*[\uE200-\uE2FF]|[\uE200-\uE2FF]/g,
  /:contentReference\[[^\]]*\](?:\{[^}]*\})?/g,
  /【[^】\n]*†[^】\n]*】/g,
  /(?<![A-Za-z0-9_])\[[1-9]\d{0,2}(?:\s*[-–,]\s*[1-9]\d{0,2})*\](?=[.,;:!?)]?(?:\s|$))|(?<=[.?!,;:"'”’\)])\[[1-9]\d{0,2}(?:\s*[-–,]\s*[1-9]\d{0,2})*\]/g,
];

const URL_REGEX = /https?:\/\/[^\s<>"']+/g;
const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'utm_name',
  'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'mc_cid', 'mc_eid',
  'igshid', 'igsh', 'si', 'yclid', '_hsenc', '_hsmi', 'oly_anon_id', 'oly_enc_id',
]);
const AI_REF_HOSTS = /(chatgpt|openai|perplexity|claude|gemini|copilot)/i;

const BOILERPLATE_OPENERS = [
  /^(?:certainly|absolutely|sure|of course|happy to help)[!.,:]?[ \t]+(?:here(?:'s|’s| is)|below is)[^.\n:]*[:.!][ \t]*(?:\r?\n+|[ \t]+)/i,
  /^(?:as an ai (?:language model|assistant))[^.\n]*[.,][ \t]*(?:\r?\n+|[ \t]*)/i,
];
const BOILERPLATE_CLOSERS = [
  /(?:\r?\n)+[ \t]*(?:i hope this helps[!.]?|let me know if (?:you(?:'d|’d| would) like|you need|i can)[^\n]*|feel free to ask[^\n]*)[ \t]*$/i,
  /(?<=[.!?])[ \t]+(?:I hope this helps[!.]?|Let me know if [^.!\n]+[.!]?)[ \t]*$/i,
];

const rules = [
  ['hidden', HIDDEN_CHARS, ''],
  ['hidden', LINE_SEPARATORS, '\n'],
  ['nbsp', SPECIAL_SPACES, ' '],
  ['dashes', /[\u2012-\u2015]/g, '-'],
  ['quotes', /[\u2018\u2019\u201A\u201B]/g, "'"],
  ['quotes', /[\u201C\u201D\u201E\u201F]/g, '"'],
  ['ellipsis', /\u2026/g, '...'],
];

const phrasePatterns = [
  { label: 'Delve into', group: 'Stock wording', regex: /\bdelv(?:e|es|ed|ing)(?:\s+into)?\b/gi, tip: 'Prefer a plain verb like "explore" or "examine".', replace: 'explore' },
  { label: 'Worth noting', group: 'Stock wording', regex: /\b(?:it is|it['’]s) worth noting(?: that)?\b/gi, tip: 'Cut the filler lead-in and state the point directly.', replace: '' },
  { label: 'Important to note', group: 'Stock wording', regex: /\b(?:it is|it['’]s) (?:also )?(?:important|essential|worthwhile) to note(?: that)?\b/gi, tip: 'Drop the throat-clearing opener.', replace: '' },
  { label: 'It should be noted', group: 'Stock wording', regex: /\bit should be noted(?: that)?\b/gi, tip: 'State the fact directly without passive framing.', replace: '' },
  { label: 'Important to remember', group: 'Stock wording', regex: /\b(?:it is|it['’]s) (?:crucial|important|essential) to (?:remember|understand|recognize|consider)\b/gi, tip: 'Try cutting this opener or keeping only the key point.' },
  { label: 'It goes without saying', group: 'Stock wording', regex: /\bit goes without saying(?: that)?\b/gi, tip: 'If it goes without saying, omit the phrase.', replace: '' },
  { label: 'Needless to say', group: 'Stock wording', regex: /\bneedless to say[, ]*/gi, tip: 'Remove filler phrasing.', replace: '' },
  { label: 'At its core', group: 'Stock wording', regex: /\bat (?:the|its) core\b/gi, tip: 'Try "basically" or state the main idea plainly.' },
  { label: 'A testament to', group: 'Stock wording', regex: /\b(?:a|is a) testament to\b/gi, tip: 'Try "shows" or "proves" for more direct phrasing.' },
  { label: 'Sheds light on', group: 'Stock wording', regex: /\bsheds? light on\b/gi, tip: 'Replace idiom with "explains" or "clarifies".', replace: 'clarifies' },
  { label: 'Cannot be overstated', group: 'Stock wording', regex: /\b(?:cannot|can not|can't) be overstated\b/gi, tip: 'Show why it matters with a concrete detail instead.' },
  { label: 'Increasingly important', group: 'Stock wording', regex: /\bhas become increasingly important\b/gi, tip: 'Explain what changed instead of generic importance.' },
  { label: 'Plays a key role', group: 'Stock wording', regex: /\bplays? (?:a |an )?(?:crucial|vital|pivotal|key|important) role\b/gi, tip: 'Use a sharper verb like "drives" or "matters".' },
  { label: 'Landscape framing', group: 'Stock wording', regex: /\b(?:(?:ever[- ]evolving|ever[- ]changing|rapidly changing|digital|modern) )landscape\b/gi, tip: 'Name the specific industry, market, or field.' },
  { label: 'Tapestry metaphor', group: 'Stock wording', regex: /\b(?:rich |complex |vibrant )?tapestry\b/gi, tip: 'Swap cliché metaphor for concrete description.' },
  { label: 'In the realm of', group: 'Stock wording', regex: /\bin the realm of\b/gi, tip: 'Try "in" for tighter prose.', replace: 'in' },
  { label: 'In today’s world', group: 'Stock wording', regex: /\bin today['’]s (?:(?:fast[- ]paced|digital|modern) )?(?:world|society|landscape|age)\b/gi, tip: 'Try "Today" or cut the generic opener.', replace: 'Today' },
  { label: 'In an era of', group: 'Stock wording', regex: /\bin an era of\b/gi, tip: 'Anchor to the specific trend or omit.' },
  { label: 'In a world where', group: 'Stock wording', regex: /\bin a world where\b/gi, tip: 'Start directly with the situation.' },
  { label: 'As we navigate', group: 'Stock wording', regex: /\bas we navigate\b/gi, tip: 'Try "as we handle" or name the concrete action.' },
  { label: 'As technology evolves', group: 'Stock wording', regex: /\bas (?:technology|the world|society) continues to (?:evolve|advance|change)\b/gi, tip: 'Replace broad filler with the specific shift.' },
  { label: 'In a nutshell', group: 'Stock wording', regex: /\bin a nutshell\b/gi, tip: 'Try "Briefly" or omit.', replace: 'Briefly' },
  { label: 'To put it simply', group: 'Stock wording', regex: /\bto put it simply\b/gi, tip: 'Just state the simple version directly.', replace: '' },
  { label: 'Let’s explore', group: 'Stock wording', regex: /\blet['’]s (?:explore|take a look|delve)\b/gi, tip: 'Skip the transition and present the section.' },
  { label: 'This article explores', group: 'Stock wording', regex: /\bthis (?:article|guide|post) (?:explores|examines|delves into|covers)\b/gi, tip: 'Consider cutting meta-commentary.' },
  { label: 'Not only, but also', group: 'Stock wording', regex: /\bnot only\b[\s\S]{0,220}?\bbut also\b/gi, tip: 'Check if two simpler clauses read cleaner.' },
  { label: 'Whether you are … or', group: 'Stock wording', regex: /\bwhether you(?:['’]re| are)\b[\s\S]{0,180}?\bor\b/gi, tip: 'Ensure the pairing adds real specificity.' },
  { label: 'Imagine a world', group: 'Stock wording', regex: /\bimagine (?:a|the) world where\b/gi, tip: 'Lead with the concrete example instead.' },
  { label: 'By leveraging', group: 'Stock wording', regex: /\bby (?:leveraging|harnessing|embracing|utilizing)\b/gi, tip: 'Prefer plain "by using".', replace: 'by using' },
  { label: 'Unlock potential', group: 'Stock wording', regex: /\bunlock(?:ing)? (?:the )?(?:full )?potential\b/gi, tip: 'Describe the actual benefit or result.' },
  { label: 'Comprehensive overview', group: 'Stock wording', regex: /\b(?:comprehensive|in-depth|detailed) overview\b/gi, tip: 'Try "overview" or "guide".', replace: 'overview' },
  { label: 'As an AI assistant', group: 'Assistant language', regex: /\bas an ai language model\b|\bas an ai assistant\b/gi, tip: 'Remove leftover assistant disclaimer.', replace: '' },
  { label: 'I hope this helps', group: 'Assistant language', regex: /\bi hope this helps[!.]?/gi, tip: 'Remove leftover chat sign-off.', replace: '' },
  { label: 'Let me know if', group: 'Assistant language', regex: /\blet me know if (?:you(?:'d| would) like|you need|i can)[^.\n]*[.!]?/gi, tip: 'Remove leftover chat sign-off.', replace: '' },
  { label: 'Certainly, here is', group: 'Assistant language', regex: /\b(?:certainly|absolutely|of course|sure)[,!]?\s+(?:here(?:'s|’s| is)|below is)\b[^.\n:]*[:.]?/gi, tip: 'Remove leftover chat opener.', replace: '' },
  { label: 'More importantly', group: 'Transitions', regex: /\bmore importantly\b/gi, tip: 'Ensure the next point genuinely escalates.' },
  { label: 'Furthermore', group: 'Transitions', regex: /\bfurthermore\b/gi, tip: 'Try "Also" or link ideas directly.', replace: 'Also' },
  { label: 'Moreover', group: 'Transitions', regex: /\bmoreover\b/gi, tip: 'Try "Also" or omit.', replace: 'Also' },
  { label: 'Additionally', group: 'Transitions', regex: /\badditionally\b/gi, tip: 'Try "Also" or start directly.', replace: 'Also' },
  { label: 'In addition', group: 'Transitions', regex: /\bin addition\b/gi, tip: 'Try "Also" or weave into the sentence.', replace: 'Also' },
  { label: 'Consequently', group: 'Transitions', regex: /\bconsequently\b/gi, tip: 'Try "As a result" or "So".', replace: 'So' },
  { label: 'As such', group: 'Transitions', regex: /\bas such\b/gi, tip: 'Verify clear antecedent, or use "Therefore".' },
  { label: 'In essence', group: 'Transitions', regex: /\bin essence\b/gi, tip: 'Try cutting or using "Essentially".', replace: '' },
  { label: 'Ultimately', group: 'Transitions', regex: /\bultimately\b/gi, tip: 'Overused in wrap-ups; check if needed.' },
  { label: 'That being said', group: 'Transitions', regex: /\bthat being said\b/gi, tip: 'Try "Still" or "However".', replace: 'However' },
  { label: 'On the other hand', group: 'Transitions', regex: /\bon the other hand\b/gi, tip: 'Try "By contrast" or "However".' },
  { label: 'In conclusion', group: 'Conclusion framing', regex: /\bin conclusion\b/gi, tip: 'End with your takeaway rather than announcing it.', replace: '' },
  { label: 'In summary', group: 'Conclusion framing', regex: /\bin summary\b/gi, tip: 'End directly with the summary point.', replace: '' },
  { label: 'To summarize', group: 'Conclusion framing', regex: /\bto summar(?:ize|ise)\b/gi, tip: 'Cut the label and state the summary.', replace: '' },
  { label: 'To conclude', group: 'Conclusion framing', regex: /\bto conclude\b/gi, tip: 'Omit or end directly.', replace: '' },
  { label: 'Key takeaways', group: 'Conclusion framing', regex: /\bkey takeaways\b/gi, tip: 'Consider a specific heading for your topic.' },
  { label: 'Focal vocabulary', group: 'AI-associated vocabulary', regex: /\b(?:intricate|pivotal|meticulous|myriad|multifaceted|nuanced|foster|underscore|underscores|underscored|showcase|showcases|showcased|seamless|seamlessly|robust|leverage|leveraging|holistic|transformative|cutting[- ]edge|groundbreaking|ever[- ]evolving|paramount|vibrant)\b/gi, tip: 'Common in generated prose — swap for a concrete word if it feels generic.' },
];

const phraseByLabel = Object.fromEntries(phrasePatterns.map(p => [p.label, p]));

const formatTips = {
  'Hidden character': 'Invisible character that can break search or identifiers.',
  'Line separator': 'Unicode line/paragraph separator — replace with standard newline.',
  'Special space': 'Non-breaking or thin Unicode space — convert to standard space.',
  'Long dash': 'Em/en dash — convert to a standard hyphen (-).',
  'Smart quote': 'Curly quote — convert to straight ASCII quote.',
  'Ellipsis character': 'Single-glyph ellipsis (…) — convert to three periods.',
  'Fancy bullet': 'Decorative bullet symbol — normalize to "- ".',
  'AI citation': 'AI search citation marker — remove leftover tag.',
  'Tracking URL': 'URL includes tracking query parameters (utm_*, ref, etc.).',
  'Styled Unicode': 'Fullwidth or mathematical Unicode glyphs — normalize via NFKC.',
  'Lookalike letter': 'Greek or Cyrillic homoglyph mixed into Latin text.',
  'Markdown heading': 'Markdown heading prefix (#) — strip prefix.',
  'Asterisk formatting': 'Markdown emphasis markers (*) — unwrap text.',
  'Trailing whitespace': 'Extra spaces or tabs at end of line.',
  'Template-like heading': 'Generic section heading.',
};

const groupDescriptions = {
  'Formatting': 'Character, citation, tracking, and markup artifacts from copied text.',
  'Stock wording': 'Reusable framing phrases. Click a highlight for rewrite suggestions.',
  'Assistant language': 'Chat-style openers or sign-offs left behind when copying an answer.',
  'Transitions': 'Formal signposts. Clusters of these can make prose feel formulaic.',
  'Conclusion framing': 'Common wrap-up language or section labels.',
  'AI-associated vocabulary': 'Words frequent in some generated writing, though normal in human prose too.',
  'Repeated openings': 'The same opening phrase appears at the start of multiple sentences.',
};

function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function visualizeInvisible(text) {
  return text
    .replace(HIDDEN_CHARS, '·')
    .replace(LINE_SEPARATORS, '↵\n')
    .replace(SPECIAL_SPACES, '␣');
}

function cleanTrackingUrl(raw) {
  let urlPart = raw;
  let suffix = '';
  while (/[.,;:!?)]$/.test(urlPart)) {
    const tail = urlPart.slice(-1);
    if (tail === ')' && (urlPart.match(/\(/g)?.length || 0) >= (urlPart.match(/\)/g)?.length || 0)) break;
    suffix = tail + suffix;
    urlPart = urlPart.slice(0, -1);
  }
  try {
    const parsed = new URL(urlPart);
    let modified = false;
    for (const key of [...parsed.searchParams.keys()]) {
      const lower = key.toLowerCase();
      const val = parsed.searchParams.get(key) || '';
      if (TRACKING_PARAMS.has(lower) || lower.startsWith('utm_') || ((lower === 'ref' || lower === 'source') && AI_REF_HOSTS.test(val))) {
        parsed.searchParams.delete(key);
        modified = true;
      }
    }
    return modified ? parsed.toString() + suffix : raw;
  } catch {
    return raw;
  }
}

function normalizePreservingSpaces(text) {
  if (options.nbsp?.checked) return text.normalize('NFKC');
  return text.split(/([\u00A0\u2000-\u200A\u202F\u205F\u3000]+)/).map((part, idx) =>
    idx % 2 === 1 ? part : part.normalize('NFKC')
  ).join('');
}

function countNfkcChanges(before, after) {
  let count = 0;
  for (const ch of before) {
    if (ch.normalize('NFKC') !== ch) count++;
  }
  return count || (before !== after ? 1 : 0);
}

function cleanText(text, overrideActive = null) {
  const isEnabled = key => overrideActive ? overrideActive.has(key) : Boolean(options[key]?.checked);
  let result = text;
  let changes = 0;
  const apply = (regex, replacement) => {
    regex.lastIndex = 0;
    result = result.replace(regex, (...args) => {
      const match = args[0];
      const next = typeof replacement === 'function' ? replacement(...args) : replacement;
      if (next !== match) changes++;
      return next;
    });
  };

  for (const [key, regex, replacement] of rules) {
    if (isEnabled(key)) apply(regex, replacement);
  }

  if (isEnabled('citations')) {
    for (const regex of CITATION_PATTERNS) apply(regex, '');
  }

  if (isEnabled('tracking')) {
    apply(URL_REGEX, match => cleanTrackingUrl(match));
  }

  if (isEnabled('boilerplate')) {
    for (const regex of BOILERPLATE_OPENERS) apply(regex, '');
    for (const regex of BOILERPLATE_CLOSERS) apply(regex, '');
  }

  if (isEnabled('markdown')) {
    apply(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '');
    apply(/^[ \t]*>[ \t]?/gm, '');
    apply(/^[ \t]*\*[ \t]+/gm, '- ');
    for (let pass = 0; pass < 2; pass++) {
      apply(/\*\*([^\n*]+?)\*\*/g, (_, inner) => inner);
      apply(/__([^\n_]+?)__/g, (_, inner) => inner);
      apply(/\*([^\s*\n](?:[^\n*]*?[^\s*\n])?)\*/g, (_, inner) => inner);
      apply(/(^|[^\p{L}\p{N}_])_([^\s_\n](?:[^\n_]*?[^\s_\n])?)_(?=[^\p{L}\p{N}_]|$)/gu, (_, pre, inner) => `${pre}${inner}`);
    }
    apply(/`([^`\n]+)`/g, (_, inner) => inner);
  }

  if (isEnabled('bullets')) {
    apply(/^([ \t]*)[•◦▪▫‣⁃∙][ \t]*/gm, (_, indent) => `${indent}- `);
    apply(/[•◦▪▫‣⁃]/g, '-');
  }

  if (isEnabled('unicode') && typeof result.normalize === 'function') {
    const normalized = isEnabled('nbsp')
      ? result.normalize('NFKC')
      : result.split(/([\u00A0\u2000-\u200A\u202F\u205F\u3000]+)/).map((part, idx) =>
          idx % 2 === 1 ? part : part.normalize('NFKC')
        ).join('');
    if (normalized !== result) {
      changes += countNfkcChanges(result, normalized);
      result = normalized;
    }
  }

  if (isEnabled('lookalikes')) {
    apply(LOOKALIKE_REGEX, char => suspiciousMap[char] || char);
  }

  if (isEnabled('spaces')) {
    apply(/([^ \t\r\n])[ \t]{2,}/g, (_, ch) => `${ch} `);
  }

  if (isEnabled('trailing')) {
    apply(/[ \t]+(?=\r?$)/gm, '');
  }

  if (isEnabled('blanklines')) {
    apply(/(?:\r?\n){3,}/g, '\n\n');
  }

  return { result, changes };
}

function lcsDiff(left, right) {
  const columns = right.length + 1;
  const table = new Uint32Array((left.length + 1) * columns);
  for (let i = left.length - 1; i >= 0; i--) {
    const row = i * columns;
    const nextRow = (i + 1) * columns;
    for (let j = right.length - 1; j >= 0; j--) {
      table[row + j] = left[i] === right[j]
        ? table[nextRow + j + 1] + 1
        : Math.max(table[nextRow + j], table[row + j + 1]);
    }
  }

  const parts = [];
  const append = (type, token) => {
    const last = parts[parts.length - 1];
    if (last?.type === type) last.text += token;
    else parts.push({ type, text: token });
  };
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) { append('same', right[j]); i++; j++; }
    else if (table[(i + 1) * columns + j] >= table[i * columns + j + 1]) { append('removed', left[i]); i++; }
    else { append('added', right[j]); j++; }
  }
  while (i < left.length) append('removed', left[i++]);
  while (j < right.length) append('added', right[j++]);
  return parts;
}

function diffText(before, after) {
  const beforeChars = [...before];
  const afterChars = [...after];
  if ((beforeChars.length + 1) * (afterChars.length + 1) <= 500_000) {
    return lcsDiff(beforeChars, afterChars);
  }

  const beforeWords = before.match(/\s+|[^\s]+/g) || [];
  const afterWords = after.match(/\s+|[^\s]+/g) || [];
  if ((beforeWords.length + 1) * (afterWords.length + 1) <= 1_000_000) {
    return lcsDiff(beforeWords, afterWords);
  }

  let prefix = 0;
  while (prefix < beforeChars.length && prefix < afterChars.length && beforeChars[prefix] === afterChars[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < beforeChars.length - prefix &&
    suffix < afterChars.length - prefix &&
    beforeChars[beforeChars.length - suffix - 1] === afterChars[afterChars.length - suffix - 1]
  ) suffix++;

  return [
    { type: 'same', text: beforeChars.slice(0, prefix).join('') },
    { type: 'removed', text: beforeChars.slice(prefix, beforeChars.length - suffix).join('') },
    { type: 'added', text: afterChars.slice(prefix, afterChars.length - suffix).join('') },
    { type: 'same', text: beforeChars.slice(beforeChars.length - suffix).join('') },
  ].filter(part => part.text);
}

function buildDiffFragment(parts, mode) {
  const frag = document.createDocumentFragment();
  const omitType = mode === 'before' ? 'added' : 'removed';
  const markType = mode === 'before' ? 'removed' : 'added';
  const markClass = mode === 'before' ? 'diff-removed' : 'diff-added';

  for (const part of parts) {
    if (part.type === omitType) continue;
    if (part.type === markType) {
      const visible = mode === 'before'
        ? visualizeInvisible(part.text).replace(/[ \t]+/g, spaces => '·'.repeat(spaces.length))
        : part.text;
      frag.appendChild(makeEl('mark', markClass, visible));
    } else {
      frag.appendChild(document.createTextNode(part.text));
    }
  }
  return frag;
}

function renderDiff(before, after) {
  const parts = diffText(before, after);
  beforeDiff.replaceChildren(buildDiffFragment(parts, 'before'));
  afterDiff.replaceChildren(buildDiffFragment(parts, 'after'));
}

function findSignals(text) {
  const found = [];
  const pushMatches = (regex, label, kind, group = 'Formatting', reason = '') => {
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
      found.push({ start: match.index, end: match.index + match[0].length, text: match[0], label, kind, group, reason });
      if (!match[0].length) regex.lastIndex++;
    }
  };

  pushMatches(HIDDEN_CHARS, 'Hidden character', 'format', 'Formatting');
  pushMatches(LINE_SEPARATORS, 'Line separator', 'format', 'Formatting');
  pushMatches(SPECIAL_SPACES, 'Special space', 'format', 'Formatting');
  pushMatches(/[\u2012-\u2015]/g, 'Long dash', 'format', 'Formatting');
  pushMatches(/[\u2018-\u201F]/g, 'Smart quote', 'format', 'Formatting');
  pushMatches(/\u2026/g, 'Ellipsis character', 'format', 'Formatting');
  pushMatches(/[•◦▪▫‣⁃∙]/g, 'Fancy bullet', 'format', 'Formatting');
  for (const regex of CITATION_PATTERNS) pushMatches(regex, 'AI citation', 'format', 'Formatting');

  URL_REGEX.lastIndex = 0;
  let urlMatch;
  while ((urlMatch = URL_REGEX.exec(text)) !== null) {
    if (cleanTrackingUrl(urlMatch[0]) !== urlMatch[0]) {
      found.push({ start: urlMatch.index, end: urlMatch.index + urlMatch[0].length, text: urlMatch[0], label: 'Tracking URL', kind: 'format', group: 'Formatting', reason: '' });
    }
  }

  pushMatches(/[\uFF01-\uFFEF\u{1D400}-\u{1D7FF}]/gu, 'Styled Unicode', 'format', 'Formatting');
  pushMatches(LOOKALIKE_REGEX, 'Lookalike letter', 'format', 'Formatting');
  pushMatches(/^[ \t]{0,3}#{1,6}[ \t]+.*$/gm, 'Markdown heading', 'format', 'Formatting');
  pushMatches(/\*\*[^\n*]+\*\*|\*[^\n*]+\*/g, 'Asterisk formatting', 'format', 'Formatting');
  pushMatches(/[ \t]+(?=\r?$)/gm, 'Trailing whitespace', 'format', 'Formatting');
  pushMatches(/^[ \t]*(?:introduction|conclusion|key takeaways|final thoughts|in summary)[ \t]*:?[ \t]*$/gim, 'Template-like heading', 'format', 'Formatting');

  for (const pattern of phrasePatterns) {
    pushMatches(pattern.regex, pattern.label, 'phrase', pattern.group, pattern.tip || groupDescriptions[pattern.group]);
  }

  const openings = new Map();
  const sentences = [...text.matchAll(/[^.!?\n]+(?:[.!?]+|$)/g)];
  for (const sentence of sentences) {
    const match = sentence[0].match(/^[ \t]*["'“‘([{]*([A-Za-z][A-Za-z’'-]*[ \t]+[A-Za-z][A-Za-z’'-]*)/);
    if (!match) continue;
    const opening = match[1].replace(/\s+/g, ' ').toLowerCase();
    const wordStart = sentence[0].indexOf(match[1]);
    const entry = { start: sentence.index + wordStart, end: sentence.index + wordStart + match[1].length, text: match[1] };
    if (!openings.has(opening)) openings.set(opening, []);
    openings.get(opening).push(entry);
  }
  if (sentences.length >= 3) {
    for (const [opening, matches] of openings) {
      if (matches.length < 2) continue;
      for (const match of matches) {
        found.push({
          ...match,
          label: 'Repeated opening',
          kind: 'structure',
          group: 'Repeated openings',
          reason: `Multiple sentences start with “${opening}”. Vary openings for smoother flow.`,
        });
      }
    }
  }

  found.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  return { signals: found, sentenceCount: sentences.length };
}

function buildMarkedSegments(text, signals) {
  if (!signals.length) return [];
  const boundaries = new Set([0, text.length]);
  for (const sig of signals) {
    boundaries.add(sig.start);
    boundaries.add(sig.end);
  }
  const points = [...boundaries].sort((a, b) => a - b);
  const kindRank = { format: 3, structure: 2, phrase: 1 };
  const segments = [];

  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];
    if (start >= end) continue;
    const active = signals.filter(sig => sig.start <= start && sig.end >= end);
    if (!active.length) {
      segments.push({ start, end, signal: null });
      continue;
    }
    active.sort((a, b) => (kindRank[b.kind] - kindRank[a.kind]) || ((a.end - a.start) - (b.end - b.start)));
    const labels = [...new Set(active.map(s => s.label))];
    segments.push({ start, end, signal: active[0], tooltip: labels.join(' · ') });
  }
  return segments;
}

function applySourceEdit(nextText, message) {
  if (nextText === source.value) return;
  sourceEditHistory.push(source.value);
  if (sourceEditHistory.length > 20) sourceEditHistory.shift();
  source.value = nextText;
  undoCurrent = false;
  selectedSignal = null;
  update({ immediate: true });
  if (message) notify(message);
}

function fixFormatSpan(label, slice) {
  switch (label) {
    case 'Hidden character': return slice.replace(HIDDEN_CHARS, '');
    case 'Line separator': return slice.replace(LINE_SEPARATORS, '\n');
    case 'Special space': return slice.replace(SPECIAL_SPACES, ' ');
    case 'Long dash': return slice.replace(/[\u2012-\u2015]/g, '-');
    case 'Smart quote': return slice.replace(/[\u2018\u2019\u201A\u201B]/g, "'").replace(/[\u201C\u201D\u201E\u201F]/g, '"');
    case 'Ellipsis character': return slice.replace(/\u2026/g, '...');
    case 'Fancy bullet': return slice.replace(/[•◦▪▫‣⁃∙]/g, '-');
    case 'AI citation': return '';
    case 'Tracking URL': return cleanTrackingUrl(slice);
    case 'Styled Unicode': return slice.normalize('NFKC');
    case 'Lookalike letter': return slice.replace(LOOKALIKE_REGEX, c => suspiciousMap[c] || c);
    case 'Markdown heading': return slice.replace(/^[ \t]{0,3}#{1,6}[ \t]+/, '');
    case 'Asterisk formatting': return slice.replace(/^\*+|\*+$/g, '');
    case 'Trailing whitespace': return '';
    default: return slice;
  }
}

function matchCase(original, replacement) {
  if (!replacement) return '';
  if (original === original.toUpperCase()) return replacement.toUpperCase();
  if (/^[A-Z]/.test(original) && !/^[A-Z]/.test(replacement)) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function spliceEdit(text, start, end, replacement) {
  let left = text.slice(0, start);
  let right = text.slice(end);
  if (replacement === '') {
    if (/[ \t]$/.test(left) && /^[ \t]/.test(right)) right = right.replace(/^[ \t]+/, '');
    else if ((left === '' || /\n$/.test(left)) && /^[ \t]+/.test(right)) right = right.replace(/^[ \t]+/, '');
    if ((left === '' || /[.!?]\s+$/.test(left)) && /^[a-z]/.test(right)) {
      right = right[0].toUpperCase() + right.slice(1);
    }
    return (left + right).replace(/[ \t]+(?=[.,;:!?])/g, '');
  }
  return left + replacement + right;
}

function renderInspector(signals) {
  if (!selectedSignal) {
    signalInspector.hidden = true;
    signalInspector.replaceChildren();
    return;
  }

  const current = signals.find(s => s.start === selectedSignal.start && s.end === selectedSignal.end && s.label === selectedSignal.label)
    || signals.find(s => s.label === selectedSignal.label);
  if (!current) {
    selectedSignal = null;
    signalInspector.hidden = true;
    return;
  }
  selectedSignal = current;

  const info = makeEl('div', 'inspector-info');
  const head = makeEl('div', 'inspector-head');
  head.appendChild(makeEl('strong', '', current.label));
  head.appendChild(makeEl('span', 'inspector-badge', current.group));
  info.appendChild(head);

  const phraseDef = phraseByLabel[current.label];
  const tipText = current.kind === 'format'
    ? (formatTips[current.label] || groupDescriptions.Formatting)
    : (phraseDef?.tip || current.reason || groupDescriptions[current.group] || '');
  info.appendChild(makeEl('span', 'inspector-tip', tipText));

  const actions = makeEl('div', 'inspector-actions');
  if (current.kind === 'format' && current.label !== 'Template-like heading') {
    const fixOne = makeEl('button', 'inspector-action-btn', 'Fix this');
    fixOne.type = 'button';
    fixOne.addEventListener('click', () => {
      const replacement = fixFormatSpan(current.label, source.value.slice(current.start, current.end));
      applySourceEdit(spliceEdit(source.value, current.start, current.end, replacement), `Fixed ${current.label.toLowerCase()}`);
    });
    actions.appendChild(fixOne);

    const sameCount = signals.filter(s => s.label === current.label).length;
    if (sameCount > 1) {
      const fixAll = makeEl('button', 'ghost-button', `Fix all (${sameCount})`);
      fixAll.type = 'button';
      fixAll.addEventListener('click', () => {
        const matches = signals.filter(s => s.label === current.label).sort((a, b) => b.start - a.start);
        let next = source.value;
        for (const m of matches) {
          next = spliceEdit(next, m.start, m.end, fixFormatSpan(m.label, next.slice(m.start, m.end)));
        }
        applySourceEdit(next, `Fixed ${sameCount} ${current.label.toLowerCase()} matches`);
      });
      actions.appendChild(fixAll);
    }
  } else if (phraseDef && phraseDef.replace !== undefined) {
    const isRemoval = phraseDef.replace === '';
    const btnLabel = isRemoval ? 'Remove phrase' : `Replace with “${matchCase(current.text, phraseDef.replace)}”`;
    const actBtn = makeEl('button', 'inspector-action-btn', btnLabel);
    actBtn.type = 'button';
    actBtn.addEventListener('click', () => {
      const rep = isRemoval ? '' : matchCase(current.text, phraseDef.replace);
      applySourceEdit(spliceEdit(source.value, current.start, current.end, rep), isRemoval ? 'Phrase removed' : `Replaced with "${rep}"`);
    });
    actions.appendChild(actBtn);
  }

  const closeBtn = makeEl('button', 'inspector-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close signal inspector');
  closeBtn.addEventListener('click', () => {
    selectedSignal = null;
    renderSignals();
  });
  actions.appendChild(closeBtn);

  signalInspector.replaceChildren(info, actions);
  signalInspector.hidden = false;
}

function renderMarkedHighlights(text, signals) {
  const visibleSignals = activeSignalFilter
    ? signals.filter(item => item.label === activeSignalFilter)
    : signals;

  signalFilterReset.hidden = !activeSignalFilter;

  if (!visibleSignals.length) {
    markedText.textContent = text;
    return;
  }

  const frag = document.createDocumentFragment();
  const segments = buildMarkedSegments(text, visibleSignals);
  for (const seg of segments) {
    const slice = text.slice(seg.start, seg.end);
    if (!seg.signal) {
      frag.appendChild(document.createTextNode(slice));
      continue;
    }
    const visible = visualizeInvisible(slice).replace(/[ \t]+$/g, spaces => '·'.repeat(spaces.length));
    const mark = makeEl('mark', seg.signal.kind, visible);
    mark.title = `${seg.tooltip} — click for actions`;
    mark.tabIndex = 0;
    mark.setAttribute('role', 'button');
    if (selectedSignal && seg.signal.start === selectedSignal.start && seg.signal.end === selectedSignal.end && seg.signal.label === selectedSignal.label) {
      mark.classList.add('is-selected-mark');
    }
    const selectThis = () => {
      selectedSignal = seg.signal;
      renderSignals();
    };
    mark.addEventListener('click', selectThis);
    mark.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectThis(); }
    });
    frag.appendChild(mark);
  }
  markedText.replaceChildren(frag);

  if (activeSignalFilter) {
    const firstMark = markedText.querySelector('mark');
    if (firstMark) firstMark.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function renderSignals() {
  const text = source.value;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  signalUndoEdit.hidden = sourceEditHistory.length === 0;

  if (!text) {
    activeSignalFilter = null;
    selectedSignal = null;
    signalFilterReset.hidden = true;
    fixFormattingBtn.hidden = true;
    signalInspector.hidden = true;
    signalCount.textContent = '0';
    tabCount.textContent = '0';
    signalDensity.textContent = '0 words · 0 sentences';
    signalContext.textContent = '';
    markedText.replaceChildren(makeEl('span', 'empty-marked', 'Paste text in the Clean view to inspect it.'));
    signalList.replaceChildren();
    return;
  }

  const { signals, sentenceCount } = findSignals(text);
  if (activeSignalFilter && !signals.some(item => item.label === activeSignalFilter)) {
    activeSignalFilter = null;
  }

  const formatCount = signals.filter(s => s.kind === 'format' && s.label !== 'Template-like heading').length;
  fixFormattingBtn.hidden = formatCount === 0;
  if (formatCount > 0) fixFormattingBtn.textContent = `Fix formatting (${formatCount})`;

  signalCount.textContent = signals.length.toLocaleString();
  tabCount.textContent = signals.length.toLocaleString();
  signalDensity.textContent = `${words.toLocaleString()} ${words === 1 ? 'word' : 'words'} · ${sentenceCount.toLocaleString()} ${sentenceCount === 1 ? 'sentence' : 'sentences'}`;
  signalContext.textContent = words < 100
    ? `Short sample (${words} words). Treat individual matches as editing prompts.`
    : 'Click any highlighted span or chip to view suggestions or apply inline fixes.';

  if (!signals.length) {
    signalFilterReset.hidden = true;
    signalInspector.hidden = true;
    markedText.textContent = text;
    signalList.replaceChildren(makeEl('div', 'signal-empty', 'No listed patterns found.'));
    return;
  }

  renderMarkedHighlights(text, signals);
  renderInspector(signals);

  const groups = new Map();
  for (const item of signals) {
    if (!groups.has(item.group)) groups.set(item.group, new Map());
    const counts = groups.get(item.group);
    counts.set(item.label, (counts.get(item.label) || 0) + 1);
  }

  const listFrag = document.createDocumentFragment();
  for (const [group, counts] of groups) {
    const section = makeEl('section', 'signal-group');
    const head = makeEl('div', 'signal-group-head');
    head.appendChild(makeEl('b', '', group));
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    head.appendChild(makeEl('span', '', String(total)));
    section.appendChild(head);
    section.appendChild(makeEl('p', '', groupDescriptions[group] || ''));

    const chips = makeEl('div', 'signal-chips');
    for (const [label, count] of counts) {
      const chip = makeEl('button', 'signal-chip');
      chip.type = 'button';
      if (activeSignalFilter === label) chip.classList.add('is-selected');
      chip.setAttribute('aria-pressed', String(activeSignalFilter === label));
      chip.title = `Filter & inspect "${label}"`;
      chip.appendChild(makeEl('b', '', String(count)));
      chip.appendChild(document.createTextNode(label));
      chip.addEventListener('click', () => {
        if (activeSignalFilter === label) {
          activeSignalFilter = null;
          selectedSignal = null;
        } else {
          activeSignalFilter = label;
          selectedSignal = signals.find(s => s.label === label) || null;
        }
        renderSignals();
      });
      chips.appendChild(chip);
    }
    section.appendChild(chips);
    listFrag.appendChild(section);
  }
  signalList.replaceChildren(listFrag);
}

function updatePresetUI() {
  const inputs = Object.entries(options);
  const activeCount = inputs.filter(([, input]) => input.checked).length;
  activeRulesHint.textContent = `${activeCount} of ${inputs.length} active`;

  const isStandard = inputs.every(([key, input]) => input.checked === STANDARD_RULES.has(key));
  const isAiChat = inputs.every(([key, input]) => input.checked === AI_CHAT_RULES.has(key));
  const isStrict = activeCount === inputs.length;
  const isNone = activeCount === 0;

  document.querySelectorAll('.preset-button').forEach(btn => {
    const preset = btn.dataset.preset;
    const active = (preset === 'standard' && isStandard)
      || (preset === 'aichat' && isAiChat)
      || (preset === 'strict' && isStrict)
      || (preset === 'none' && isNone);
    btn.classList.toggle('is-active', active);
  });
}

function saveOptions() {
  try {
    const state = Object.fromEntries(Object.entries(options).map(([key, input]) => [key, input.checked]));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* ignore storage errors */ }
}

function loadOptions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return;
    for (const [key, input] of Object.entries(options)) {
      if (typeof saved[key] === 'boolean') input.checked = saved[key];
    }
  } catch { /* ignore invalid stored state */ }
}

function isDarkModeActive() {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === 'dark') return true;
  if (explicit === 'light') return false;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
}

function applyTheme(theme) {
  if (theme === 'dark' || theme === 'light') {
    document.documentElement.dataset.theme = theme;
  } else {
    delete document.documentElement.dataset.theme;
  }
  const dark = isDarkModeActive();
  themeToggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  themeToggle.setAttribute('aria-pressed', String(dark));
  if (themeMeta) themeMeta.setAttribute('content', dark ? '#0f1512' : '#e9eeeb');
}

function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch { /* ignore */ }
  applyTheme(saved === 'dark' || saved === 'light' ? saved : null);
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!document.documentElement.dataset.theme) applyTheme(null);
  });
}

themeToggle.addEventListener('click', () => {
  const next = isDarkModeActive() ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
});

function update({ immediate = false } = {}) {
  const text = source.value;
  const { result, changes } = undoCurrent ? { result: text, changes: 0 } : cleanText(text);
  lastResult = result;
  lastChanges = changes;
  cleaned.value = result;

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  inputCount.textContent = `${words.toLocaleString()} ${words === 1 ? 'word' : 'words'} · ${text.length.toLocaleString()} ${text.length === 1 ? 'char' : 'chars'}`;
  changeCount.textContent = undoCurrent && text ? 'Original restored' : changes ? `${changes.toLocaleString()} ${changes === 1 ? 'change' : 'changes'}` : 'No changes';

  copyButton.disabled = !result;
  downloadButton.disabled = !result;
  undoButton.disabled = !text || !changes;
  changeReview.hidden = !changes;
  reviewCount.textContent = changes ? `${changes.toLocaleString()} ${changes === 1 ? 'change' : 'changes'}` : '';

  clearTimeout(heavyUpdateTimer);
  const runHeavy = () => {
    if (lastChanges && changeReview.open) renderDiff(source.value, lastResult);
    renderSignals();
  };

  if (immediate || text.length < 3000) {
    runHeavy();
  } else {
    heavyUpdateTimer = setTimeout(runHeavy, 140);
  }
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2000);
}

async function copyCleaned() {
  if (!cleaned.value) return;
  let copied = false;
  try {
    await navigator.clipboard.writeText(cleaned.value);
    copied = true;
  } catch {
    try {
      cleaned.focus();
      cleaned.select();
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
  }

  if (copied) {
    copyButton.textContent = 'Copied ✓';
    copyButton.classList.add('is-copied');
    clearTimeout(copyFeedbackTimer);
    copyFeedbackTimer = setTimeout(() => {
      copyButton.textContent = 'Copy';
      copyButton.classList.remove('is-copied');
    }, 1400);
    notify('Cleaned text copied');
  } else {
    notify('Copy blocked — press Ctrl/Cmd + C');
  }
}

function syncEditorHeight(active, other) {
  if (cleanPanel.hidden) return;
  const height = Math.round(active.getBoundingClientRect().height);
  if (height < 150) return;
  if (Math.abs(Math.round(other.getBoundingClientRect().height) - height) <= 1) return;
  other.style.height = `${height}px`;
}

if (typeof ResizeObserver !== 'undefined') {
  let syncingEditorSizes = false;
  const editorResizeObserver = new ResizeObserver(entries => {
    if (syncingEditorSizes || cleanPanel.hidden) return;
    const entry = entries.find(item => item.target === source || item.target === cleaned);
    if (!entry) return;
    syncingEditorSizes = true;
    syncEditorHeight(entry.target, entry.target === source ? cleaned : source);
    syncingEditorSizes = false;
  });
  editorResizeObserver.observe(source);
  editorResizeObserver.observe(cleaned);
} else {
  source.addEventListener('pointerup', () => syncEditorHeight(source, cleaned));
  cleaned.addEventListener('pointerup', () => syncEditorHeight(cleaned, source));
}

source.addEventListener('input', () => {
  undoCurrent = false;
  update();
});

document.querySelectorAll('[data-rule]').forEach(input => {
  input.addEventListener('change', () => {
    undoCurrent = false;
    saveOptions();
    updatePresetUI();
    update({ immediate: true });
  });
});

document.querySelectorAll('.preset-button').forEach(btn => {
  btn.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    const preset = btn.dataset.preset;
    for (const [key, input] of Object.entries(options)) {
      if (preset === 'strict') input.checked = true;
      else if (preset === 'aichat') input.checked = AI_CHAT_RULES.has(key);
      else if (preset === 'standard') input.checked = STANDARD_RULES.has(key);
      else input.checked = false;
    }
    undoCurrent = false;
    saveOptions();
    updatePresetUI();
    update({ immediate: true });
  });
});

changeReview.addEventListener('toggle', () => {
  if (changeReview.open && lastChanges) renderDiff(source.value, lastResult);
});

cleanButton.addEventListener('click', () => {
  undoCurrent = false;
  update({ immediate: true });
  notify(source.value ? (lastChanges ? `Cleaned (${lastChanges} changes)` : 'Already clean') : 'Paste text to get started');
});

undoButton.addEventListener('click', () => {
  undoCurrent = true;
  update({ immediate: true });
  notify('Original text restored in the output');
});

pasteButton.addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (!text) {
      notify('Clipboard is empty');
      return;
    }
    undoCurrent = false;
    source.value = text;
    update({ immediate: true });
    source.focus();
    notify('Pasted from clipboard');
  } catch {
    source.focus();
    notify('Clipboard access blocked — press Ctrl/Cmd + V');
  }
});

copyButton.addEventListener('click', copyCleaned);

downloadButton.addEventListener('click', () => {
  if (!cleaned.value) return;
  const blob = new Blob([cleaned.value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cleartext.txt';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('Saved cleartext.txt');
});

clearButton.addEventListener('click', () => {
  undoCurrent = false;
  selectedSignal = null;
  sourceEditHistory.length = 0;
  source.value = '';
  update({ immediate: true });
  source.focus();
});

sampleButton.addEventListener('click', () => {
  undoCurrent = false;
  selectedSignal = null;
  source.value = 'Certainly! Here is a draft:\n\nＩｎ ｔｏｄａｙ’s fast-paced world, it’s worth noting that AI tools can help us delve into a robust tapestry of ideas—while hidden\u200B characters quietly disrupt search.[1]\u00A0\n\n## A clearer draft\n• First key takeaway (https://example.com/guide?utm_source=chatgpt.com)\n• This is **just a sample**…\n\nI hope this helps!';
  update({ immediate: true });
  source.focus();
});

fixFormattingBtn.addEventListener('click', () => {
  const formatSet = new Set(['hidden', 'nbsp', 'dashes', 'quotes', 'ellipsis', 'trailing', 'markdown', 'bullets', 'citations', 'tracking', 'unicode', 'lookalikes']);
  const { result, changes } = cleanText(source.value, formatSet);
  if (changes > 0) applySourceEdit(result, `Fixed ${changes} formatting artifacts`);
});

signalUndoEdit.addEventListener('click', () => {
  const prev = sourceEditHistory.pop();
  if (prev === undefined) return;
  source.value = prev;
  undoCurrent = false;
  selectedSignal = null;
  update({ immediate: true });
  notify('Undid inline edit');
});

signalFilterReset.addEventListener('click', () => {
  activeSignalFilter = null;
  selectedSignal = null;
  renderSignals();
});

const modeTabs = [...document.querySelectorAll('.mode-tab')];
function activateTab(tab) {
  modeTabs.forEach(item => {
    const active = item === tab;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
  });
  cleanPanel.hidden = tab.dataset.mode !== 'clean';
  signalsPanel.hidden = tab.dataset.mode !== 'signals';
  if (!signalsPanel.hidden) renderSignals();
}

modeTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activateTab(tab));
  tab.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = modeTabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + modeTabs.length) % modeTabs.length];
    activateTab(next);
    next.focus();
  });
});

document.addEventListener('keydown', event => {
  if (!(event.ctrlKey || event.metaKey)) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    cleanButton.click();
  } else if (event.shiftKey && event.key.toLowerCase() === 'c' && !copyButton.disabled) {
    event.preventDefault();
    copyCleaned();
  }
});

initTheme();
loadOptions();
updatePresetUI();
update({ immediate: true });
