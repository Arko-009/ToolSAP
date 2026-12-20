/**
 * Standards-Compliant W3C XML Schema (XSD 1.0) Generator
 * 100% Client-Side / Browser-Only Execution
 * Engineered for Enterprise & SAP Integrations (CPI, Integration Suite, IDocs, BAPI/RFC, SOAP Web Services).
 */

import * as prettier from 'prettier/standalone';
import xmlPlugin from '@prettier/plugin-xml';
import {
  validateXmlStructure,
  validateAgainstXsd,
  offsetToLineCol,
  generateSnippet,
  type XsdValidationResult,
} from './xmlValidator';

const XSD_NS = 'http://www.w3.org/2001/XMLSchema';
const XSI_NS = 'http://www.w3.org/2001/XMLSchema-instance';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/';
const PRETTIER_SIZE_LIMIT_CHARS = 500_000;

export interface XsdGeneratorOptions {
  /** Target XML Schema namespace prefix (default 'xs') */
  schemaPrefix?: string;
  /** Whether to format output with Prettier (default true) */
  formatOutput?: boolean;
  /**
   * Schema design style:
   * - 'russian-doll' (default): nested inline complexTypes (auto-extracts named complexType when self-recursion occurs)
   * - 'venetian-blind': reusable named global complexTypes (recommended for SAP CPI / PI/PO Message Mapping)
   */
  designPattern?: 'russian-doll' | 'venetian-blind';
  /**
   * How to type an element that has both empty non-nil tags (<Qty/>) and typed values (<Qty>10</Qty>):
   * - 'string-fallback' (default): widens to xs:string so strict W3C validators accept empty tags without xsi:nil
   * - 'nillable': preserves inferred numeric/date/boolean type with nillable="true"
   */
  emptyElementStrategy?: 'string-fallback' | 'nillable';
  /** Reject XML documents containing <!ENTITY> declarations to guard against XXE/DTD bombs (default true) */
  rejectDtdEntities?: boolean;
}

export interface XsdGenerationMetrics {
  elementCount: number;
  attributeCount: number;
  complexTypeCount: number;
  simpleTypeCount: number;
  namespacesDetected: { prefix: string; uri: string }[];
  targetNamespace: string | null;
  executionTimeMs: number;
}

export type XsdAdvisorySeverity = 'info' | 'warning';

export interface XsdAdvisory {
  code:
    | 'INFO_SAP_UNQUALIFIED_FORM'
    | 'INFO_FACTORED_FIELD_ORDER'
    | 'INFO_MULTI_NAMESPACE_HANDLED'
    | 'WARN_SCOPED_CHOICE_RELAXATION'
    | 'WARN_TYPE_WIDENED_TO_STRING'
    | 'WARN_NILLABLE_STRICT_XSI'
    | 'WARN_CIRCULAR_NS_IMPORT';
  severity: XsdAdvisorySeverity;
  /** Plain-English title for everyday users */
  title: string;
  /** Plain-English explanation without intimidating jargon */
  summary: string;
  /** Exact technical detail for SAP & enterprise developers */
  technicalDetail: string;
}

export interface XsdGenerationResult {
  success: boolean;
  xsd: string;
  schemaSet?: Record<
    string,
    {
      targetNamespace: string;
      prefix?: string;
      xsd: string;
      filename: string;
    }
  >;
  metrics?: XsdGenerationMetrics;
  warnings?: string[];
  advisories?: XsdAdvisory[];
  validationResult?: XsdValidationResult;
  error?: {
    message: string;
    line?: number;
    column?: number;
    snippet?: string;
    code?: string;
    category?: string;
    suggestion?: string;
  };
}

/** Validates actual calendar date (including leap years) */
function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const daysInMonth = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

const IDENTIFIER_EXACT_RE =
  /^(id|ids|uuid|guid|code|codes|postal|zip|zipcode|phone|tel|fax|mobile|ssn|ein|iban|swift|bic|sku|ean|upc|gtin|isin|account|acct|tax|vat|serial|ref|reference|number|no|num|nr|key|org|matnr|kunnr|lifnr|belnr|ebeln|vbeln|bukrs|werks|lgort|ekorg|ekgrp|vkorg|vtweg|spart|aufnr|kostl|prctr|pernr|bsart|blart|gsber|kokrs)$/i;

const IDENTIFIER_BOUNDARY_RE =
  /(^|[_.\-\s])(id|ids|uuid|guid|code|codes|postal|zip|zipcode|phone|tel|fax|mobile|ssn|ein|iban|swift|bic|sku|ean|upc|gtin|isin|account|acct|tax|vat|serial|ref|reference|number|no|num|nr|key|org)s?$/i;

const IDENTIFIER_CAMEL_RE =
  /[a-z0-9](Id|ID|Ids|IDs|Uuid|UUID|Guid|GUID|Code|Codes|Postal|Zip|ZipCode|Phone|Tel|Fax|Mobile|Ssn|SSN|Ein|EIN|Iban|IBAN|Swift|SWIFT|Bic|BIC|Sku|SKU|Ean|EAN|Upc|UPC|Gtin|GTIN|Account|Acct|Tax|Vat|VAT|Serial|Ref|Reference|Number|No|Num|Key|Org)$/;

const IDENTIFIER_UPPER_SUFFIX_RE =
  /[A-Z0-9]{2,}(ID|IDS|UUID|GUID|CODE|CODES|REF|NO|NUM|KEY|ACCT|VAT|SKU|EAN|PIN)$/;

/**
 * Infer XML Schema simple type from observed string value and element/attribute name.
 * Conservative and deterministic rules conforming to W3C XSD 1.0.
 */
export function inferSimpleType(
  value: string,
  elementOrAttrName = ''
): 'xs:string' | 'xs:integer' | 'xs:decimal' | 'xs:date' | 'xs:dateTime' | 'xs:time' | 'xs:boolean' | 'xs:anyURI' {
  const trimmed = value.trim();
  if (!trimmed) return 'xs:string';

  // 1. Identifiers, SAP technical keys, postal codes, and phone numbers MUST stay xs:string
  const cleanName = elementOrAttrName.trim();
  const isIdentifierOrCodeName =
    cleanName.length > 0 &&
    (IDENTIFIER_EXACT_RE.test(cleanName) ||
      IDENTIFIER_BOUNDARY_RE.test(cleanName) ||
      IDENTIFIER_CAMEL_RE.test(cleanName) ||
      IDENTIFIER_UPPER_SUFFIX_RE.test(cleanName));

  if (isIdentifierOrCodeName) {
    return 'xs:string';
  }

  // 2. Exact boolean check
  if (trimmed === 'true' || trimmed === 'false') {
    return 'xs:boolean';
  }

  // 3. Leading zero rule (preserve business codes like "00123", "01")
  if (/^0\d+$/.test(trimmed) || /^-0\d+$/.test(trimmed)) {
    return 'xs:string';
  }

  // 4. ISO 8601 Date with optional timezone: YYYY-MM-DD(Z|+/-HH:mm)?
  const dateMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$/);
  if (
    dateMatch &&
    isValidCalendarDate(parseInt(dateMatch[1], 10), parseInt(dateMatch[2], 10), parseInt(dateMatch[3], 10))
  ) {
    return 'xs:date';
  }

  // 5. ISO 8601 DateTime: YYYY-MM-DDTHH:mm:ss(.fff)?(Z|+/-HH:mm)?
  const dtMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)?$/
  );
  if (
    dtMatch &&
    isValidCalendarDate(parseInt(dtMatch[1], 10), parseInt(dtMatch[2], 10), parseInt(dtMatch[3], 10))
  ) {
    return 'xs:dateTime';
  }

  // 6. ISO 8601 Time: HH:mm:ss(.fff)?(Z|+/-HH:mm)?
  if (
    /^(([01]\d|2[0-3]):[0-5]\d:[0-5]\d|24:00:00)(\.\d+)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)?$/.test(trimmed)
  ) {
    return 'xs:time';
  }

  // 7. Integer: 0 or non-zero starting integer
  if (/^-?(0|[1-9]\d*)$/.test(trimmed)) {
    return 'xs:integer';
  }

  // 8. Decimal: e.g. 42.75, 0.99, -15.5
  if (/^-?(0|[1-9]\d*)\.\d+$/.test(trimmed)) {
    return 'xs:decimal';
  }

  // 9. Standard URI
  if (/^https?:\/\/[^\s$.?#].[^\s]*$/i.test(trimmed) && !trimmed.includes(' ')) {
    return 'xs:anyURI';
  }

  return 'xs:string';
}

/**
 * Merges two observed simple types according to the W3C XSD type lattice.
 * If conflicting, widens to a common parent type (ultimately xs:string).
 */
export function mergeSimpleTypes(t1: string, t2: string): string {
  if (!t1) return t2 || 'xs:string';
  if (!t2) return t1 || 'xs:string';
  if (t1 === t2) return t1;

  // Numeric hierarchy: integer widens to decimal
  const numericSet = new Set(['xs:integer', 'xs:decimal']);
  if (numericSet.has(t1) && numericSet.has(t2)) {
    return 'xs:decimal';
  }

  return 'xs:string';
}

/**
 * Replaces the 'xs:' prefix on a built-in type with the active schema prefix.
 */
function formatBuiltinType(xsType: string, sp: string): string {
  if (!xsType.startsWith('xs:')) return xsType;
  return `${sp}${xsType.slice(3)}`;
}

/**
 * Determines whether a given namespace URI is foreign relative to the current target namespace.
 */
export function isForeignNamespace(
  itemNs: string | null | undefined,
  currentTargetNs: string | null
): boolean {
  if (!itemNs) return false;
  if (itemNs === XSD_NS || itemNs === XSI_NS || itemNs === XML_NS || itemNs === XMLNS_NS) return false;
  if (!currentTargetNs) {
    return true;
  }
  return itemNs !== currentTargetNs;
}

interface AttributeRecord {
  key: string;
  name: string;
  localName: string;
  prefix: string | null;
  namespaceURI: string | null;
  type: string;
  presenceCount: number;
}

interface ChildEdge {
  key: string;
  target: ElementAnalysisNode;
  parentInstancesPresentCount: number;
  maxOccurrencesInParent: number;
}

interface SequenceTrieEdge {
  key: string;
  minOccurs: number;
  maxRepeated: boolean;
  child: SequenceTrieNode;
}

interface SequenceTrieNode {
  terminalCount: number;
  edges: SequenceTrieEdge[];
}

interface CompositorGroup {
  keys: string[];
  isCyclicChoice: boolean;
  minOccurs: number;
  sequenceTrie?: SequenceTrieNode;
}

/** Internal schema node representation for element tree analysis */
interface ElementAnalysisNode {
  key: string; // Clarke key: `${ns || ''}::${localName}`
  name: string;
  localName: string;
  prefix: string | null;
  namespaceURI: string | null;
  isRoot: boolean;
  isSelfRecursive: boolean;

  // Sibling children grouping & ordering (keyed by Clarke key)
  childEdges: Map<string, ChildEdge>;
  compositorKind: 'sequence' | 'all' | 'choice';
  compositorGroups: CompositorGroup[];
  childrenOrder: string[];

  // Deduplicated child sequence signatures & counts for O(1) memory on repeated payloads
  observedSeqCounts: Map<string, { seq: string[]; count: number }>;
  totalInstancesObserved: number;

  // Attributes keyed by Clarke key `${ns || ''}::${localName}`
  attributesMap: Map<string, AttributeRecord>;

  // Incremental text & content classification
  inferredTextType: string | null;
  hasChildElements: boolean;
  hasText: boolean;
  hasEmptyNonNilInstance: boolean;
  isMixed: boolean;
  isNillable: boolean;
}

function makeClarkeKey(nsUri: string | null | undefined, localName: string): string {
  return `${nsUri || ''}::${localName}`;
}

function createAnalysisNode(
  localName: string,
  prefix: string | null,
  namespaceURI: string | null,
  isRoot = false
): ElementAnalysisNode {
  return {
    key: makeClarkeKey(namespaceURI, localName),
    name: prefix ? `${prefix}:${localName}` : localName,
    localName,
    prefix,
    namespaceURI,
    isRoot,
    isSelfRecursive: false,
    childEdges: new Map(),
    compositorKind: 'sequence',
    compositorGroups: [],
    childrenOrder: [],
    observedSeqCounts: new Map(),
    totalInstancesObserved: 0,
    attributesMap: new Map(),
    inferredTextType: null,
    hasChildElements: false,
    hasText: false,
    hasEmptyNonNilInstance: false,
    isMixed: false,
    isNillable: false,
  };
}

/** Safe DOM child elements helper across browser DOMParser and xmldom */
function getElementChildren(el: Element): Element[] {
  const result: Element[] = [];
  for (let i = 0; i < el.childNodes.length; i++) {
    const child = el.childNodes[i];
    if (child && child.nodeType === 1) {
      result.push(child as Element);
    }
  }
  return result;
}

/**
 * Resolves child ordering using Tarjan's Strongly Connected Components (SCC) + topological sort.
 * - Acyclic DAG -> clean <xs:sequence>
 * - Cycle without repeated siblings -> <xs:all>
 * - Cycle WITH repeated siblings -> isolates ONLY cyclic group(s) into <xs:choice>, preserving mandatory singletons
 */
function resolveChildOrderAndCompositor(node: ElementAnalysisNode): {
  compositorKind: 'sequence' | 'all' | 'choice';
  groups: CompositorGroup[];
  order: string[];
} {
  const allKeys = Array.from(node.childEdges.keys());
  if (allKeys.length === 0) {
    return { compositorKind: 'sequence', groups: [], order: [] };
  }
  if (allKeys.length === 1) {
    const onlyKey = allKeys[0];
    return {
      compositorKind: 'sequence',
      groups: [{ keys: [onlyKey], isCyclicChoice: false, minOccurs: 1 }],
      order: [onlyKey],
    };
  }

  const hasRepeated = Array.from(node.childEdges.values()).some((e) => e.maxOccurrencesInParent > 1);
  const firstIndex = new Map<string, number>();
  allKeys.forEach((k, idx) => firstIndex.set(k, idx));

  // Build precedence graph u -> v
  const adj = new Map<string, Set<string>>();
  for (const k of allKeys) adj.set(k, new Set());

  for (const { seq } of node.observedSeqCounts.values()) {
    for (let i = 0; i < seq.length; i++) {
      for (let j = i + 1; j < seq.length; j++) {
        if (seq[i] !== seq[j]) {
          adj.get(seq[i])!.add(seq[j]);
        }
      }
    }
  }

  // Tarjan's Strongly Connected Components
  let tarjanIndex = 0;
  const indices = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const rawSccs: string[][] = [];

  function strongConnect(v: string) {
    indices.set(v, tarjanIndex);
    lowlink.set(v, tarjanIndex);
    tarjanIndex++;
    stack.push(v);
    onStack.add(v);

    for (const w of adj.get(v) || []) {
      if (!indices.has(w)) {
        strongConnect(w);
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, indices.get(w)!));
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const component: string[] = [];
      while (true) {
        const w = stack.pop()!;
        onStack.delete(w);
        component.push(w);
        if (w === v) break;
      }
      component.sort((a, b) => (firstIndex.get(a) ?? 0) - (firstIndex.get(b) ?? 0));
      rawSccs.push(component);
    }
  }

  for (const k of allKeys) {
    if (!indices.has(k)) strongConnect(k);
  }

  // Map key -> SCC id & topologically sort SCC DAG with document-order tie-breaking
  const keyToScc = new Map<string, number>();
  rawSccs.forEach((comp, sccIdx) => comp.forEach((k) => keyToScc.set(k, sccIdx)));

  const sccAdj = new Map<number, Set<number>>();
  const sccInDeg = new Map<number, number>();
  for (let i = 0; i < rawSccs.length; i++) {
    sccAdj.set(i, new Set());
    sccInDeg.set(i, 0);
  }

  for (const [u, neighbors] of adj) {
    const su = keyToScc.get(u)!;
    for (const v of neighbors) {
      const sv = keyToScc.get(v)!;
      if (su !== sv && !sccAdj.get(su)!.has(sv)) {
        sccAdj.get(su)!.add(sv);
        sccInDeg.set(sv, (sccInDeg.get(sv) || 0) + 1);
      }
    }
  }

  const ready: number[] = [];
  for (let i = 0; i < rawSccs.length; i++) {
    if (sccInDeg.get(i) === 0) ready.push(i);
  }
  const sccOrder: number[] = [];
  while (ready.length > 0) {
    ready.sort((a, b) => (firstIndex.get(rawSccs[a][0]) ?? 0) - (firstIndex.get(rawSccs[b][0]) ?? 0));
    const u = ready.shift()!;
    sccOrder.push(u);
    for (const v of sccAdj.get(u) || []) {
      const nextDeg = (sccInDeg.get(v) || 0) - 1;
      sccInDeg.set(v, nextDeg);
      if (nextDeg === 0) ready.push(v);
    }
  }

function buildPrefixTrieFromRuns(
  subPatterns: { runs: { key: string; min: number; max: number }[] }[],
  childEdges: Map<string, ChildEdge>
): SequenceTrieNode {
  const terminalCount = subPatterns.filter((p) => p.runs.length === 0).length;
  const nonEmpty = subPatterns.filter((p) => p.runs.length > 0);
  const grouped = new Map<string, { runs: { key: string; min: number; max: number }[] }[]>();

  for (const p of nonEmpty) {
    const firstKey = p.runs[0].key;
    const list = grouped.get(firstKey) || [];
    list.push({ runs: p.runs.slice(1) });
    grouped.set(firstKey, list);
  }

  const edges: SequenceTrieEdge[] = [];
  for (const [firstKey, tails] of grouped) {
    const globalEdge = childEdges.get(firstKey);
    const matchingPatterns = nonEmpty.filter((p) => p.runs[0].key === firstKey);
    const maxRunLen = Math.max(...matchingPatterns.map((p) => p.runs[0].max));
    const maxRepeated = (globalEdge?.maxOccurrencesInParent ?? 1) > 1 || maxRunLen > 1;
    edges.push({
      key: firstKey,
      minOccurs: 1,
      maxRepeated,
      child: buildPrefixTrieFromRuns(tails, childEdges),
    });
  }

  return { terminalCount, edges };
}

function tryBuildSequenceTrie(
  node: ElementAnalysisNode,
  keys: string[]
): { trie: SequenceTrieNode; minOccurs: number } | null {
  const keySet = new Set(keys);
  const patternMap = new Map<string, { runs: { key: string; min: number; max: number }[] }>();
  let coveredInstances = 0;

  for (const { seq, count } of node.observedSeqCounts.values()) {
    const sub = seq.filter((k) => keySet.has(k));
    if (sub.length === 0) continue;
    coveredInstances += count;

    const runs: { key: string; len: number }[] = [];
    const seenKeys = new Set<string>();
    for (const k of sub) {
      const last = runs[runs.length - 1];
      if (last && last.key === k) {
        last.len++;
      } else {
        if (seenKeys.has(k)) {
          // Non-contiguous interleaving like [A, B, A] cannot be represented deterministically via finite trie
          return null;
        }
        seenKeys.add(k);
        runs.push({ key: k, len: 1 });
      }
    }

    const sig = runs.map((r) => r.key).join('\u0002');
    const existing = patternMap.get(sig);
    if (existing) {
      runs.forEach((r, idx) => {
        existing.runs[idx].min = Math.min(existing.runs[idx].min, r.len);
        existing.runs[idx].max = Math.max(existing.runs[idx].max, r.len);
      });
    } else {
      patternMap.set(sig, {
        runs: runs.map((r) => ({ key: r.key, min: r.len, max: r.len })),
      });
    }
  }

  const patterns = Array.from(patternMap.values());
  if (patterns.length < 2 || patterns.length > 6) return null;

  const trie = buildPrefixTrieFromRuns(patterns, node.childEdges);
  // Require genuine deterministic factoring (> 1 root branch) or clean single factored root with sub-choice
  if (trie.edges.length === 0) return null;

  const minOccurs = coveredInstances >= node.totalInstancesObserved ? 1 : 0;
  return { trie, minOccurs };
}

  const orderedGroups: CompositorGroup[] = [];
  const flatOrder: string[] = [];
  let hasCycle = false;

  for (const sccIdx of sccOrder) {
    const keys = rawSccs[sccIdx];
    const isCyclic = keys.length > 1;
    if (isCyclic) hasCycle = true;

    let minOccurs = 1;
    let sequenceTrie: SequenceTrieNode | undefined;
    if (isCyclic) {
      const keySet = new Set(keys);
      let presentParentInstances = 0;
      for (const { seq, count } of node.observedSeqCounts.values()) {
        if (seq.some((k) => keySet.has(k))) {
          presentParentInstances += count;
        }
      }
      minOccurs = presentParentInstances >= node.totalInstancesObserved ? 1 : 0;

      if (hasRepeated) {
        const triePlan = tryBuildSequenceTrie(node, keys);
        if (triePlan) {
          sequenceTrie = triePlan.trie;
          minOccurs = triePlan.minOccurs;
        }
      }
    }

    orderedGroups.push({ keys, isCyclicChoice: isCyclic, minOccurs, sequenceTrie });
    flatOrder.push(...keys);
  }

  if (!hasCycle) {
    return { compositorKind: 'sequence', groups: orderedGroups, order: flatOrder };
  }

  if (!hasRepeated) {
    return { compositorKind: 'all', groups: orderedGroups, order: allKeys };
  }

  // Has cycle AND repeated child(ren)
  if (orderedGroups.length === 1 && orderedGroups[0].isCyclicChoice) {
    return { compositorKind: 'choice', groups: orderedGroups, order: flatOrder };
  }

  // Mix of deterministic ordered fields + cyclic sub-group -> sequence with nested choice
  return { compositorKind: 'sequence', groups: orderedGroups, order: flatOrder };
}

function finalizeNodeAnalysis(node: ElementAnalysisNode, visited = new Set<ElementAnalysisNode>()): void {
  if (visited.has(node)) return;
  visited.add(node);

  if (node.hasChildElements) {
    const res = resolveChildOrderAndCompositor(node);
    node.compositorKind = res.compositorKind;
    node.compositorGroups = res.groups;
    node.childrenOrder = res.order;
  }
  for (const [, edge] of node.childEdges) {
    finalizeNodeAnalysis(edge.target, visited);
  }
}

/**
 * Recursively analyzes an XML DOM Element and merges it into the schema analysis graph.
 * Detects self-recursive ancestors so recursive structures (e.g. SAP BOM) stay valid at any depth.
 */
function analyzeElement(
  xmlEl: Element,
  node: ElementAnalysisNode,
  ancestorMap = new Map<string, ElementAnalysisNode>()
): void {
  node.totalInstancesObserved++;

  // 1. Analyze attributes (filter xmlns and xsi metadata by namespace URI or prefix)
  let instanceIsNilled = false;
  const attrs = Array.from(xmlEl.attributes);
  for (const attr of attrs) {
    const attrName = attr.name;
    const attrValue = attr.value;
    const attrLocal = attr.localName || attrName.split(':').pop() || attrName;
    const attrPrefix = attr.prefix || (attrName.includes(':') ? attrName.split(':')[0] : null);
    const attrNs =
      attr.namespaceURI || (attrPrefix && attrPrefix !== 'xmlns' ? xmlEl.lookupNamespaceURI(attrPrefix) : null);

    if (attrNs === XMLNS_NS || attrName === 'xmlns' || attrName.startsWith('xmlns:')) {
      continue;
    }

    if (attrNs === XSI_NS || (!attrNs && attrName.startsWith('xsi:'))) {
      if (attrLocal === 'nil' && (attrValue.trim() === 'true' || attrValue.trim() === '1')) {
        instanceIsNilled = true;
        node.isNillable = true;
      }
      continue;
    }

    const attrKey = makeClarkeKey(attrNs, attrLocal);
    const existingAttr = node.attributesMap.get(attrKey);
    const inferredType = inferSimpleType(attrValue, attrLocal);

    if (existingAttr) {
      existingAttr.presenceCount++;
      existingAttr.type = mergeSimpleTypes(existingAttr.type, inferredType);
    } else {
      node.attributesMap.set(attrKey, {
        key: attrKey,
        name: attrPrefix ? `${attrPrefix}:${attrLocal}` : attrLocal,
        localName: attrLocal,
        prefix: attrPrefix,
        namespaceURI: attrNs,
        type: inferredType,
        presenceCount: 1,
      });
    }
  }

  // 2. Inspect child nodes for text and elements (trim combined text once to preserve inter-comment spacing)
  const childElements: Element[] = [];
  let combinedText = '';

  for (let i = 0; i < xmlEl.childNodes.length; i++) {
    const childNode = xmlEl.childNodes[i];
    if (childNode.nodeType === 1) {
      childElements.push(childNode as Element);
    } else if (childNode.nodeType === 3 || childNode.nodeType === 4) {
      combinedText += childNode.nodeValue || '';
    }
  }

  const trimmedText = combinedText.trim();
  if (trimmedText) {
    node.hasText = true;
    const t = inferSimpleType(trimmedText, node.localName);
    node.inferredTextType = node.inferredTextType ? mergeSimpleTypes(node.inferredTextType, t) : t;
  } else if (childElements.length === 0 && !instanceIsNilled) {
    node.hasEmptyNonNilInstance = true;
  }

  if (childElements.length > 0) {
    node.hasChildElements = true;
  }

  if (node.hasChildElements && node.hasText) {
    node.isMixed = true;
  }

  // 3. Analyze child elements
  const nextAncestors = new Map(ancestorMap);
  nextAncestors.set(node.key, node);

  const siblingCounts = new Map<string, number>();
  const instanceChildKeys: string[] = [];
  const seenInThisInstance = new Set<string>();

  for (const childEl of childElements) {
    const childLocal = childEl.localName || childEl.nodeName.split(':').pop() || childEl.nodeName;
    const childPrefix = childEl.prefix || (childEl.nodeName.includes(':') ? childEl.nodeName.split(':')[0] : null);
    const childNs = childEl.namespaceURI || (childPrefix ? childEl.lookupNamespaceURI(childPrefix) : null);
    const childKey = makeClarkeKey(childNs, childLocal);

    instanceChildKeys.push(childKey);

    const currentCount = (siblingCounts.get(childKey) || 0) + 1;
    siblingCounts.set(childKey, currentCount);

    let edge = node.childEdges.get(childKey);
    if (!edge) {
      const recursiveAncestor = nextAncestors.get(childKey);
      if (recursiveAncestor) {
        recursiveAncestor.isSelfRecursive = true;
        edge = {
          key: childKey,
          target: recursiveAncestor,
          parentInstancesPresentCount: 0,
          maxOccurrencesInParent: 1,
        };
      } else {
        edge = {
          key: childKey,
          target: createAnalysisNode(childLocal, childPrefix, childNs, false),
          parentInstancesPresentCount: 0,
          maxOccurrencesInParent: 1,
        };
      }
      node.childEdges.set(childKey, edge);
    }

    if (!seenInThisInstance.has(childKey)) {
      seenInThisInstance.add(childKey);
      edge.parentInstancesPresentCount++;
    }

    if (currentCount > edge.maxOccurrencesInParent) {
      edge.maxOccurrencesInParent = currentCount;
    }

    analyzeElement(childEl, edge.target, nextAncestors);
  }

  if (instanceChildKeys.length > 0) {
    const sig = instanceChildKeys.join('\u0001');
    const existing = node.observedSeqCounts.get(sig);
    if (existing) {
      existing.count++;
    } else {
      node.observedSeqCounts.set(sig, { seq: instanceChildKeys, count: 1 });
    }
  }
}

/** Merges source node analysis into target (used for multiple occurrences of same foreign global element) */
function mergeAnalysisNodes(
  target: ElementAnalysisNode,
  source: ElementAnalysisNode,
  visitedPairs = new Set<string>()
): void {
  const pairId = `${target.key}::${source.key}`;
  if (visitedPairs.has(pairId) || target === source) return;
  visitedPairs.add(pairId);

  target.totalInstancesObserved += source.totalInstancesObserved;
  target.hasChildElements = target.hasChildElements || source.hasChildElements;
  target.hasText = target.hasText || source.hasText;
  target.hasEmptyNonNilInstance = target.hasEmptyNonNilInstance || source.hasEmptyNonNilInstance;
  target.isMixed = target.isMixed || source.isMixed;
  target.isNillable = target.isNillable || source.isNillable;
  target.isSelfRecursive = target.isSelfRecursive || source.isSelfRecursive;

  if (source.inferredTextType) {
    target.inferredTextType = target.inferredTextType
      ? mergeSimpleTypes(target.inferredTextType, source.inferredTextType)
      : source.inferredTextType;
  }

  for (const [k, sAttr] of source.attributesMap) {
    const tAttr = target.attributesMap.get(k);
    if (tAttr) {
      tAttr.presenceCount += sAttr.presenceCount;
      tAttr.type = mergeSimpleTypes(tAttr.type, sAttr.type);
    } else {
      target.attributesMap.set(k, { ...sAttr });
    }
  }

  for (const [sig, entry] of source.observedSeqCounts) {
    const existing = target.observedSeqCounts.get(sig);
    if (existing) existing.count += entry.count;
    else target.observedSeqCounts.set(sig, { seq: [...entry.seq], count: entry.count });
  }

  for (const [cKey, sEdge] of source.childEdges) {
    const tEdge = target.childEdges.get(cKey);
    if (tEdge) {
      tEdge.parentInstancesPresentCount += sEdge.parentInstancesPresentCount;
      tEdge.maxOccurrencesInParent = Math.max(tEdge.maxOccurrencesInParent, sEdge.maxOccurrencesInParent);
      mergeAnalysisNodes(tEdge.target, sEdge.target, visitedPairs);
    } else {
      target.childEdges.set(cKey, {
        key: sEdge.key,
        target: sEdge.target,
        parentInstancesPresentCount: sEdge.parentInstancesPresentCount,
        maxOccurrencesInParent: sEdge.maxOccurrencesInParent,
      });
    }
  }
}

function escapeXmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

interface NamespacePlan {
  schemaPrefix: string;
  tnsPrefix: string | null;
  uriToPrefix: Map<string, string>;
  documentNamespaces: { prefix: string; uri: string }[];
}

function isValidNcName(prefix: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9._-]*$/.test(prefix);
}

/**
 * Builds a collision-free namespace registry across the entire document.
 * Handles xs: collisions, duplicate prefixes for different URIs, and unprefixed foreign namespaces.
 */
function buildNamespacePlan(
  xmlDoc: Document,
  rootNsUri: string | null,
  rootPrefix: string | null,
  requestedSchemaPrefix: string
): NamespacePlan {
  const discoveredPairs: { prefix: string; uri: string }[] = [];
  const seenUris = new Set<string>();
  const uriPreferredPrefixes = new Map<string, string[]>();

  function recordBinding(prefix: string, uri: string) {
    if (!uri || uri === XMLNS_NS) return;
    if (!seenUris.has(uri)) {
      seenUris.add(uri);
      discoveredPairs.push({ prefix, uri });
    }
    if (prefix) {
      const list = uriPreferredPrefixes.get(uri) || [];
      if (!list.includes(prefix)) list.push(prefix);
      uriPreferredPrefixes.set(uri, list);
    }
  }

  function walk(el: Element) {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name === 'xmlns') {
        recordBinding('', attr.value.trim());
      } else if (attr.name.startsWith('xmlns:')) {
        recordBinding(attr.name.substring(6), attr.value.trim());
      }
    }
    if (el.namespaceURI) {
      recordBinding(el.prefix || '', el.namespaceURI);
    }
    for (const child of getElementChildren(el)) {
      walk(child);
    }
  }

  if (xmlDoc.documentElement) walk(xmlDoc.documentElement);

  // Pick a schemaPrefix that doesn't collide with an XML non-XSD namespace using that prefix
  let schemaPrefix = isValidNcName(requestedSchemaPrefix.trim()) ? requestedSchemaPrefix.trim() : 'xs';
  const nonXsdPrefixesInDoc = new Set<string>();
  for (const [uri, prefixes] of uriPreferredPrefixes) {
    if (uri !== XSD_NS) {
      prefixes.forEach((p) => nonXsdPrefixesInDoc.add(p));
    }
  }

  if (nonXsdPrefixesInDoc.has(schemaPrefix)) {
    if (!nonXsdPrefixesInDoc.has('xsd')) {
      schemaPrefix = 'xsd';
    } else {
      let idx = 1;
      while (nonXsdPrefixesInDoc.has(`xs${idx}`)) idx++;
      schemaPrefix = `xs${idx}`;
    }
  }

  const usedPrefixes = new Set<string>([schemaPrefix, 'xml', 'xsi']);
  const uriToPrefix = new Map<string, string>();

  function allocatePrefix(preferredList: string[] | undefined, fallbackBase = 'ns'): string {
    if (preferredList) {
      for (const candidate of preferredList) {
        if (candidate && isValidNcName(candidate) && !usedPrefixes.has(candidate)) {
          usedPrefixes.add(candidate);
          return candidate;
        }
      }
    }
    let counter = 1;
    while (usedPrefixes.has(`${fallbackBase}${counter}`)) counter++;
    const assigned = `${fallbackBase}${counter}`;
    usedPrefixes.add(assigned);
    return assigned;
  }

  let tnsPrefix: string | null = null;
  if (rootNsUri) {
    const preferred = rootPrefix ? [rootPrefix, ...(uriPreferredPrefixes.get(rootNsUri) || [])] : uriPreferredPrefixes.get(rootNsUri);
    // Reserve tnsPrefix only if rootPrefix exists or we allocate 'tns'
    if (preferred && preferred.some((p) => p && !usedPrefixes.has(p))) {
      tnsPrefix = allocatePrefix(preferred, 'tns');
    } else {
      let c = 0;
      const base = 'tns';
      while (usedPrefixes.has(c === 0 ? base : `${base}${c}`)) c++;
      tnsPrefix = c === 0 ? base : `${base}${c}`;
      usedPrefixes.add(tnsPrefix);
    }
    uriToPrefix.set(rootNsUri, tnsPrefix);
  }

  for (const { uri } of discoveredPairs) {
    if (uri === XSD_NS || uri === XSI_NS || uri === XML_NS || uri === rootNsUri) continue;
    const assigned = allocatePrefix(uriPreferredPrefixes.get(uri), 'ns');
    uriToPrefix.set(uri, assigned);
  }

  const documentNamespaces = discoveredPairs.map((d) => ({
    prefix: d.uri === rootNsUri ? d.prefix : (uriToPrefix.get(d.uri) ?? d.prefix),
    uri: d.uri,
  }));

  return { schemaPrefix, tnsPrefix, uriToPrefix, documentNamespaces };
}

/**
 * Determines elementFormDefault ('qualified' vs 'unqualified') for a schema scope
 * by inspecting all local elements within currentTargetNs.
 */
function resolveElementFormDefault(
  roots: ElementAnalysisNode[],
  currentTargetNs: string | null
): 'qualified' | 'unqualified' | null {
  if (!currentTargetNs) return null;

  let qualifiedLocalCount = 0;
  let unqualifiedLocalCount = 0;
  const visited = new Set<ElementAnalysisNode>();

  function inspectChildren(node: ElementAnalysisNode) {
    if (visited.has(node)) return;
    visited.add(node);

    for (const [, edge] of node.childEdges) {
      const child = edge.target;
      if (isForeignNamespace(child.namespaceURI, currentTargetNs)) continue;
      if (child.namespaceURI === currentTargetNs) {
        qualifiedLocalCount++;
      } else if (!child.namespaceURI) {
        unqualifiedLocalCount++;
      }
      inspectChildren(child);
    }
  }

  for (const r of roots) inspectChildren(r);

  if (unqualifiedLocalCount > 0 && qualifiedLocalCount === 0) {
    return 'unqualified';
  }
  if (qualifiedLocalCount >= unqualifiedLocalCount) {
    return 'qualified';
  }
  return 'unqualified';
}

interface BuildContext {
  schemaPrefix: string;
  currentTargetNs: string | null;
  elementFormDefault: 'qualified' | 'unqualified' | null;
  tnsPrefix: string | null;
  uriToPrefix: Map<string, string>;
  designPattern: 'russian-doll' | 'venetian-blind';
  emptyElementStrategy: 'string-fallback' | 'nillable';
  warnings: string[];
  advisories: XsdAdvisory[];
  namedComplexTypes: Map<string, string>;
  assignedTypeNames: Map<ElementAnalysisNode, string>;
  usedTypeNames: Set<string>;
}

function recordAdvisory(
  advisories: XsdAdvisory[],
  warnings: string[],
  advisory: XsdAdvisory,
  includeInLegacyWarnings = true
): void {
  if (includeInLegacyWarnings && !warnings.includes(advisory.technicalDetail)) {
    warnings.push(advisory.technicalDetail);
  }
  const exists = advisories.some(
    (a) => a.code === advisory.code && a.title === advisory.title && a.technicalDetail === advisory.technicalDetail
  );
  if (!exists) {
    advisories.push(advisory);
  }
}

function getOrAssignNamedType(node: ElementAnalysisNode, ctx: BuildContext): string {
  const existing = ctx.assignedTypeNames.get(node);
  if (existing) return existing;

  const cleanBase = node.localName.replace(/[^A-Za-z0-9_.-]/g, '_') || 'Element';
  let candidate = `${cleanBase}Type`;
  let idx = 2;
  while (ctx.usedTypeNames.has(candidate)) {
    candidate = `${cleanBase}Type${idx++}`;
  }
  ctx.usedTypeNames.add(candidate);
  ctx.assignedTypeNames.set(node, candidate);
  return candidate;
}

function qualifyTypeRef(typeName: string, ctx: BuildContext): string {
  if (ctx.currentTargetNs && ctx.tnsPrefix) {
    return `${ctx.tnsPrefix}:${typeName}`;
  }
  return typeName;
}

function buildAttributesXsd(
  node: ElementAnalysisNode,
  ctx: BuildContext,
  indent: string
): { xsd: string; attrCount: number } {
  const sp = `${ctx.schemaPrefix}:`;
  let xsd = '';
  for (const [, attr] of node.attributesMap) {
    const isForeignAttr = isForeignNamespace(attr.namespaceURI, ctx.currentTargetNs);
    const isRequired = node.totalInstancesObserved > 0 && attr.presenceCount === node.totalInstancesObserved;
    const useAttr = isRequired ? 'use="required"' : 'use="optional"';
    const xsdType = formatBuiltinType(attr.type, sp);

    if (attr.namespaceURI === XML_NS || attr.prefix === 'xml') {
      xsd += `${indent}<${sp}attribute ref="xml:${escapeXmlAttr(attr.localName)}" ${useAttr} />\n`;
    } else if (isForeignAttr && attr.namespaceURI) {
      const mappedPrefix = ctx.uriToPrefix.get(attr.namespaceURI) || attr.prefix || 'ns';
      xsd += `${indent}<${sp}attribute ref="${escapeXmlAttr(`${mappedPrefix}:${attr.localName}`)}" ${useAttr} />\n`;
    } else {
      xsd += `${indent}<${sp}attribute name="${escapeXmlAttr(attr.localName)}" type="${xsdType}" ${useAttr} />\n`;
    }
  }
  return { xsd, attrCount: node.attributesMap.size };
}

function computeOccurrenceAttrs(
  edge: ChildEdge | null,
  parentInstancesCount: number,
  parentCompositorKind: 'sequence' | 'all' | 'choice' | 'nested-choice',
  isTopLevelDeclaration: boolean
): string {
  if (isTopLevelDeclaration || !edge) return '';
  const isReq = parentInstancesCount > 0 && edge.parentInstancesPresentCount === parentInstancesCount;

  if (parentCompositorKind === 'all') {
    return isReq ? ' minOccurs="1"' : ' minOccurs="0"';
  }
  if (parentCompositorKind === 'choice' || parentCompositorKind === 'nested-choice') {
    // Enclosing <xs:choice maxOccurs="unbounded"> already permits repeating any branch;
    // omitting maxOccurs="unbounded" on inner elements prevents Xerces/SAP CPI UPA violations.
    return '';
  }
  const minOcc = isReq ? ' minOccurs="1"' : ' minOccurs="0"';
  const maxOcc = edge.maxOccurrencesInParent > 1 ? ' maxOccurs="unbounded"' : '';
  return `${minOcc}${maxOcc}`;
}

function buildNodeXsd(
  node: ElementAnalysisNode,
  edge: ChildEdge | null,
  ctx: BuildContext,
  indent = '  ',
  isTopLevelDeclaration = false,
  parentCompositorKind: 'sequence' | 'all' | 'choice' | 'nested-choice' = 'sequence',
  parentInstancesCount = 1,
  explicitOccAttrs?: string,
  forceNamedComplexType = false
): { xsd: string; complexCount: number; simpleCount: number; elementCount: number; attrCount: number } {
  let complexCount = 0;
  let simpleCount = 0;
  let elementCount = 1;
  let attrCount = 0;

  const sp = `${ctx.schemaPrefix}:`;
  const occAttrs =
    explicitOccAttrs !== undefined
      ? explicitOccAttrs
      : computeOccurrenceAttrs(edge, parentInstancesCount, parentCompositorKind, isTopLevelDeclaration);

  // Per-element form override if this local element differs from elementFormDefault
  let formAttr = '';
  if (edge !== null && !isTopLevelDeclaration && ctx.currentTargetNs && ctx.elementFormDefault) {
    if (ctx.elementFormDefault === 'qualified' && !node.namespaceURI) {
      formAttr = ' form="unqualified"';
    } else if (ctx.elementFormDefault === 'unqualified' && node.namespaceURI === ctx.currentTargetNs) {
      formAttr = ' form="qualified"';
    }
  }

  // Case A or Self-Recursive Complex Type (or Venetian Blind complex node)
  const isComplex = node.hasChildElements || node.attributesMap.size > 0;
  const shouldExtractNamedComplexType =
    isComplex && (node.isSelfRecursive || forceNamedComplexType || ctx.designPattern === 'venetian-blind');

  const nillableAttr = node.isNillable ? ' nillable="true"' : '';

  // Helper to emit a child particle inside a compositor
  const emitChildParticle = (
    childEdge: ChildEdge,
    childIndent: string,
    enclosingKind: 'sequence' | 'all' | 'choice' | 'nested-choice',
    customOcc?: string,
    forceNamed = false
  ): string => {
    const childNode = childEdge.target;
    if (isForeignNamespace(childNode.namespaceURI, ctx.currentTargetNs) && childNode.namespaceURI) {
      const mappedPrefix = ctx.uriToPrefix.get(childNode.namespaceURI) || childNode.prefix || 'ns';
      const qName = `${mappedPrefix}:${childNode.localName}`;
      const occ =
        customOcc !== undefined
          ? customOcc
          : computeOccurrenceAttrs(childEdge, node.totalInstancesObserved, enclosingKind, false);
      const nillable = childNode.isNillable ? ' nillable="true"' : '';
      elementCount++;
      return `${childIndent}<${sp}element ref="${escapeXmlAttr(qName)}"${occ}${nillable} />\n`;
    }

    const res = buildNodeXsd(
      childNode,
      childEdge,
      ctx,
      childIndent,
      false,
      enclosingKind,
      node.totalInstancesObserved,
      customOcc,
      forceNamed
    );
    complexCount += res.complexCount;
    simpleCount += res.simpleCount;
    elementCount += res.elementCount;
    attrCount += res.attrCount;
    return res.xsd;
  };

  const emitTrieItems = (trie: SequenceTrieNode, baseIndent: string, outerChoiceMinZero = false): string => {
    if (trie.edges.length === 0) return '';
    if (trie.edges.length === 1 && trie.terminalCount === 0 && !outerChoiceMinZero) {
      const e = trie.edges[0];
      const cEdge = node.childEdges.get(e.key);
      let out = '';
      if (cEdge) {
        const occ = ` minOccurs="${e.minOccurs}"${e.maxRepeated ? ' maxOccurs="unbounded"' : ''}`;
        out += emitChildParticle(cEdge, baseIndent, 'sequence', occ, true);
      }
      out += emitTrieItems(e.child, baseIndent, false);
      return out;
    }
    if (trie.edges.length === 1 && (trie.terminalCount > 0 || outerChoiceMinZero)) {
      const e = trie.edges[0];
      const cEdge = node.childEdges.get(e.key);
      if (e.child.edges.length === 0 && cEdge) {
        const occ = ` minOccurs="0"${e.maxRepeated ? ' maxOccurs="unbounded"' : ''}`;
        return emitChildParticle(cEdge, baseIndent, 'sequence', occ, true);
      }
      let out = `${baseIndent}<${sp}sequence minOccurs="0">\n`;
      if (cEdge) {
        const occ = ` minOccurs="${e.minOccurs}"${e.maxRepeated ? ' maxOccurs="unbounded"' : ''}`;
        out += emitChildParticle(cEdge, `${baseIndent}  `, 'sequence', occ, true);
      }
      out += emitTrieItems(e.child, `${baseIndent}  `, false);
      out += `${baseIndent}</${sp}sequence>\n`;
      return out;
    }

    const choiceMinAttr = outerChoiceMinZero || trie.terminalCount > 0 ? ' minOccurs="0"' : '';
    let out = `${baseIndent}<${sp}choice${choiceMinAttr}>\n`;
    for (const e of trie.edges) {
      const cEdge = node.childEdges.get(e.key);
      out += `${baseIndent}  <${sp}sequence>\n`;
      if (cEdge) {
        const occ = ` minOccurs="${e.minOccurs}"${e.maxRepeated ? ' maxOccurs="unbounded"' : ''}`;
        out += emitChildParticle(cEdge, `${baseIndent}    `, 'sequence', occ, true);
      }
      out += emitTrieItems(e.child, `${baseIndent}    `, false);
      out += `${baseIndent}  </${sp}sequence>\n`;
    }
    out += `${baseIndent}</${sp}choice>\n`;
    return out;
  };

  const emitChoiceGroupXml = (grp: CompositorGroup, baseIndent: string): string => {
    const names = grp.keys.map((k) => node.childEdges.get(k)?.target.localName || k).join(', ');
    if (grp.sequenceTrie && grp.sequenceTrie.edges.length > 0) {
      const out = emitTrieItems(grp.sequenceTrie, baseIndent, grp.minOccurs === 0);
      recordAdvisory(ctx.advisories, ctx.warnings, {
        code: 'INFO_FACTORED_FIELD_ORDER',
        severity: 'info',
        title: `Flexible field ordering under <${node.localName}>`,
        summary: `Different field orders were detected (${names}). The generated schema automatically supports all observed orders while keeping required fields mandatory and limits intact.`,
        technicalDetail: `Under <${node.localName}>, elements [${names}] vary in order across samples; generated factored UPA-safe ordered sequence alternatives enforcing exact field cardinality.`,
      });
      return out;
    }

    let out = `${baseIndent}<${sp}choice minOccurs="${grp.minOccurs}" maxOccurs="unbounded">\n`;
    for (const k of grp.keys) {
      const cEdge = node.childEdges.get(k);
      if (cEdge) out += emitChildParticle(cEdge, `${baseIndent}  `, 'nested-choice');
    }
    out += `${baseIndent}</${sp}choice>\n`;
    recordAdvisory(ctx.advisories, ctx.warnings, {
      code: 'WARN_SCOPED_CHOICE_RELAXATION',
      severity: 'warning',
      title: `Relaxed ordering group under <${node.localName}>`,
      summary: `The fields [${names}] change order in complex ways that cannot be written as strict ordered pairs in XSD 1.0, so a repeating choice was used while keeping surrounding required fields strict. Review min/max limits before strict production enforcement.`,
      technicalDetail: `Under <${node.localName}>, unordered repeatable group [${names}] uses a scoped <${sp}choice> while preserving strict <${sp}sequence> ordering for surrounding mandatory elements.`,
    });
    return out;
  };

  if (isComplex && shouldExtractNamedComplexType && ctx.assignedTypeNames.has(node)) {
    const typeName = ctx.assignedTypeNames.get(node)!;
    return {
      xsd: `${indent}<${sp}element name="${escapeXmlAttr(node.localName)}" type="${escapeXmlAttr(
        qualifyTypeRef(typeName, ctx)
      )}"${occAttrs}${formAttr}${nillableAttr} />\n`,
      complexCount: 0,
      simpleCount: 0,
      elementCount: 1,
      attrCount: 0,
    };
  }

  if (node.hasChildElements) {
    const namedTypeName = shouldExtractNamedComplexType ? getOrAssignNamedType(node, ctx) : null;
    complexCount++;
    const mixedAttr = node.isMixed ? ' mixed="true"' : '';
    const ctIndent = namedTypeName ? '  ' : `${indent}  `;
    const compIndent = `${ctIndent}  `;
    const childIndent = `${compIndent}  `;

    let bodyXml = '';
    if (node.compositorKind === 'choice') {
      const grp = node.compositorGroups[0];
      if (grp?.sequenceTrie && grp.sequenceTrie.edges.length > 0) {
        bodyXml += emitChoiceGroupXml(grp, compIndent);
      } else {
        const cMin = grp?.minOccurs ?? 0;
        bodyXml += `${compIndent}<${sp}choice minOccurs="${cMin}" maxOccurs="unbounded">\n`;
        for (const k of node.childrenOrder) {
          const cEdge = node.childEdges.get(k);
          if (cEdge) bodyXml += emitChildParticle(cEdge, childIndent, 'choice');
        }
        bodyXml += `${compIndent}</${sp}choice>\n`;
        recordAdvisory(ctx.advisories, ctx.warnings, {
          code: 'WARN_SCOPED_CHOICE_RELAXATION',
          severity: 'warning',
          title: `Relaxed repeating choice under <${node.localName}>`,
          summary: `Fields under <${node.localName}> repeat and vary in order in ways that require a flexible choice model in XSD 1.0. Verify individual element counts if strict enforcement is required.`,
          technicalDetail: `Element <${node.localName}> has both order variation and repeated siblings; generated <${sp}choice minOccurs="${cMin}" maxOccurs="unbounded"> to preserve schema compatibility.`,
        });
      }
    } else if (node.compositorKind === 'all') {
      bodyXml += `${compIndent}<${sp}all>\n`;
      for (const k of node.childrenOrder) {
        const cEdge = node.childEdges.get(k);
        if (cEdge) bodyXml += emitChildParticle(cEdge, childIndent, 'all');
      }
      bodyXml += `${compIndent}</${sp}all>\n`;
    } else {
      bodyXml += `${compIndent}<${sp}sequence>\n`;
      for (const grp of node.compositorGroups) {
        if (grp.isCyclicChoice && grp.keys.length > 1) {
          bodyXml += emitChoiceGroupXml(grp, childIndent);
        } else {
          for (const k of grp.keys) {
            const cEdge = node.childEdges.get(k);
            if (cEdge) bodyXml += emitChildParticle(cEdge, childIndent, 'sequence');
          }
        }
      }
      bodyXml += `${compIndent}</${sp}sequence>\n`;
    }

    const attrRes = buildAttributesXsd(node, ctx, compIndent);
    attrCount += attrRes.attrCount;

    if (namedTypeName) {
      const ctDef =
        `${ctIndent}<${sp}complexType name="${escapeXmlAttr(namedTypeName)}"${mixedAttr}>\n` +
        bodyXml +
        attrRes.xsd +
        `${ctIndent}</${sp}complexType>\n`;
      ctx.namedComplexTypes.set(namedTypeName, ctDef);

      const elXsd = `${indent}<${sp}element name="${escapeXmlAttr(node.localName)}" type="${escapeXmlAttr(
        qualifyTypeRef(namedTypeName, ctx)
      )}"${occAttrs}${formAttr}${nillableAttr} />\n`;
      return { xsd: elXsd, complexCount, simpleCount, elementCount, attrCount };
    }

    const inlineXsd =
      `${indent}<${sp}element name="${escapeXmlAttr(node.localName)}"${occAttrs}${formAttr}${nillableAttr}>\n` +
      `${ctIndent}<${sp}complexType${mixedAttr}>\n` +
      bodyXml +
      attrRes.xsd +
      `${ctIndent}</${sp}complexType>\n` +
      `${indent}</${sp}element>\n`;
    return { xsd: inlineXsd, complexCount, simpleCount, elementCount, attrCount };
  }

  if (node.attributesMap.size > 0 && node.hasText) {
    // Case B: Element with text AND attributes -> complexType with simpleContent extension
    const namedTypeName = shouldExtractNamedComplexType ? getOrAssignNamedType(node, ctx) : null;
    complexCount++;
    simpleCount++;
    let inferredBase = node.inferredTextType || 'xs:string';
    let effectiveNillable = nillableAttr;

    if (node.hasEmptyNonNilInstance && inferredBase !== 'xs:string') {
      if (ctx.emptyElementStrategy === 'nillable') {
        effectiveNillable = ' nillable="true"';
        recordAdvisory(ctx.advisories, ctx.warnings, {
          code: 'WARN_NILLABLE_STRICT_XSI',
          severity: 'warning',
          title: `<${node.localName}> requires xsi:nil="true" when empty`,
          summary: `Keeping ${formatBuiltinType(inferredBase, sp)} with nillable="true" preserves strict numeric/date typing, so XML senders must include xsi:nil="true" on empty <${node.localName}/> tags.`,
          technicalDetail: `Element <${node.localName}> has empty tags alongside ${inferredBase}; marked nillable="true" (strict XML requires xsi:nil="true" on empty tags).`,
        });
      } else {
        recordAdvisory(ctx.advisories, ctx.warnings, {
          code: 'WARN_TYPE_WIDENED_TO_STRING',
          severity: 'warning',
          title: `<${node.localName}> widened from ${formatBuiltinType(inferredBase, sp)} to ${sp}string`,
          summary: `Your XML contains both typed values and empty <${node.localName}/> tags. To accept empty tags cleanly without xsi:nil="true", the type was widened to text—meaning non-numeric values would also be accepted.`,
          technicalDetail: `Element <${node.localName}> contains both typed values (${inferredBase}) and empty tags; widened base type to ${sp}string for strict W3C compliance.`,
        });
        inferredBase = 'xs:string';
      }
    }

    const ctIndent = namedTypeName ? '  ' : `${indent}  `;
    const attrIndent = `${ctIndent}      `;
    const attrRes = buildAttributesXsd(node, ctx, attrIndent);
    attrCount += attrRes.attrCount;

    if (namedTypeName) {
      const ctDef =
        `${ctIndent}<${sp}complexType name="${escapeXmlAttr(namedTypeName)}">\n` +
        `${ctIndent}  <${sp}simpleContent>\n` +
        `${ctIndent}    <${sp}extension base="${formatBuiltinType(inferredBase, sp)}">\n` +
        attrRes.xsd +
        `${ctIndent}    </${sp}extension>\n` +
        `${ctIndent}  </${sp}simpleContent>\n` +
        `${ctIndent}</${sp}complexType>\n`;
      ctx.namedComplexTypes.set(namedTypeName, ctDef);

      const elXsd = `${indent}<${sp}element name="${escapeXmlAttr(node.localName)}" type="${escapeXmlAttr(
        qualifyTypeRef(namedTypeName, ctx)
      )}"${occAttrs}${formAttr}${effectiveNillable} />\n`;
      return { xsd: elXsd, complexCount, simpleCount, elementCount, attrCount };
    }

    const xsd =
      `${indent}<${sp}element name="${escapeXmlAttr(node.localName)}"${occAttrs}${formAttr}${effectiveNillable}>\n` +
      `${ctIndent}<${sp}complexType>\n` +
      `${ctIndent}  <${sp}simpleContent>\n` +
      `${ctIndent}    <${sp}extension base="${formatBuiltinType(inferredBase, sp)}">\n` +
      attrRes.xsd +
      `${ctIndent}    </${sp}extension>\n` +
      `${ctIndent}  </${sp}simpleContent>\n` +
      `${ctIndent}</${sp}complexType>\n` +
      `${indent}</${sp}element>\n`;
    return { xsd, complexCount, simpleCount, elementCount, attrCount };
  }

  if (isComplex) {
    // Case C: Element with attributes only (no child elements, no text)
    const namedTypeName = shouldExtractNamedComplexType ? getOrAssignNamedType(node, ctx) : null;
    complexCount++;
    const ctIndent = namedTypeName ? '  ' : `${indent}  `;
    const attrRes = buildAttributesXsd(node, ctx, `${ctIndent}  `);
    attrCount += attrRes.attrCount;

    if (namedTypeName) {
      const ctDef =
        `${ctIndent}<${sp}complexType name="${escapeXmlAttr(namedTypeName)}">\n` +
        attrRes.xsd +
        `${ctIndent}</${sp}complexType>\n`;
      ctx.namedComplexTypes.set(namedTypeName, ctDef);

      const elXsd = `${indent}<${sp}element name="${escapeXmlAttr(node.localName)}" type="${escapeXmlAttr(
        qualifyTypeRef(namedTypeName, ctx)
      )}"${occAttrs}${formAttr}${nillableAttr} />\n`;
      return { xsd: elXsd, complexCount, simpleCount, elementCount, attrCount };
    }

    const xsd =
      `${indent}<${sp}element name="${escapeXmlAttr(node.localName)}"${occAttrs}${formAttr}${nillableAttr}>\n` +
      `${ctIndent}<${sp}complexType>\n` +
      attrRes.xsd +
      `${ctIndent}</${sp}complexType>\n` +
      `${indent}</${sp}element>\n`;
    return { xsd, complexCount, simpleCount, elementCount, attrCount };
  }

  // Case D: Simple element with text only or empty
  simpleCount++;
  let inferredType = node.inferredTextType || 'xs:string';
  let effectiveNillable = nillableAttr;

  if (node.hasEmptyNonNilInstance && node.hasText && inferredType !== 'xs:string') {
    if (ctx.emptyElementStrategy === 'nillable') {
      effectiveNillable = ' nillable="true"';
      recordAdvisory(ctx.advisories, ctx.warnings, {
        code: 'WARN_NILLABLE_STRICT_XSI',
        severity: 'warning',
        title: `<${node.localName}> requires xsi:nil="true" when empty`,
        summary: `Keeping ${formatBuiltinType(inferredType, sp)} with nillable="true" preserves strict typing, so production XML payloads must send xsi:nil="true" on empty <${node.localName}/> tags (or switch Empty Tags to "Widen to String").`,
        technicalDetail: `Element <${node.localName}> has empty tags alongside ${inferredType}; marked nillable="true" (strict XML requires xsi:nil="true" on empty tags).`,
      });
    } else {
      recordAdvisory(ctx.advisories, ctx.warnings, {
        code: 'WARN_TYPE_WIDENED_TO_STRING',
        severity: 'warning',
        title: `<${node.localName}> widened from ${formatBuiltinType(inferredType, sp)} to ${sp}string`,
        summary: `Your XML contains both ${formatBuiltinType(inferredType, sp)} values and empty <${node.localName}/> tags. To accept both safely without xsi:nil="true", the schema allows text—so non-numeric values are also accepted.`,
        technicalDetail: `Element <${node.localName}> has both ${inferredType} values and empty non-nil tags; widened to ${sp}string for strict W3C XSD validation.`,
      });
      inferredType = 'xs:string';
    }
  }

  const xsd = `${indent}<${sp}element name="${escapeXmlAttr(node.localName)}" type="${formatBuiltinType(
    inferredType,
    sp
  )}"${occAttrs}${formAttr}${effectiveNillable} />\n`;
  return { xsd, complexCount, simpleCount, elementCount, attrCount };
}

/**
 * Recursively collects & merges foreign namespace elements and attributes.
 */
function collectForeignDeclarations(
  node: ElementAnalysisNode,
  rootNsUri: string | null,
  foreignElements: Map<string, Map<string, ElementAnalysisNode>>,
  foreignAttributes: Map<string, Map<string, AttributeRecord>>,
  parentNsUri: string | null = rootNsUri,
  visited = new Set<ElementAnalysisNode>()
): void {
  if (visited.has(node)) return;
  visited.add(node);

  if (node.namespaceURI && isForeignNamespace(node.namespaceURI, rootNsUri)) {
    if (parentNsUri !== node.namespaceURI) {
      let elMap = foreignElements.get(node.namespaceURI);
      if (!elMap) {
        elMap = new Map();
        foreignElements.set(node.namespaceURI, elMap);
      }
      const existing = elMap.get(node.localName);
      if (!existing) {
        elMap.set(node.localName, node);
      } else if (existing !== node) {
        mergeAnalysisNodes(existing, node);
      }
    }
  }

  for (const [, attr] of node.attributesMap) {
    if (attr.namespaceURI && isForeignNamespace(attr.namespaceURI, rootNsUri)) {
      let attrMap = foreignAttributes.get(attr.namespaceURI);
      if (!attrMap) {
        attrMap = new Map();
        foreignAttributes.set(attr.namespaceURI, attrMap);
      }
      const existingAttr = attrMap.get(attr.localName);
      if (!existingAttr) {
        attrMap.set(attr.localName, { ...attr });
      } else {
        existingAttr.type = mergeSimpleTypes(existingAttr.type, attr.type);
      }
    }
  }

  for (const [, edge] of node.childEdges) {
    collectForeignDeclarations(edge.target, rootNsUri, foreignElements, foreignAttributes, node.namespaceURI, visited);
  }
}

/** Finds all external namespaces directly referenced (elements or attributes) within a set of schema roots */
function collectReferencedNamespacesInScope(
  roots: ElementAnalysisNode[],
  scopeTargetNs: string | null
): { foreignUris: Set<string>; usesXmlNs: boolean } {
  const foreignUris = new Set<string>();
  let usesXmlNs = false;
  const visited = new Set<ElementAnalysisNode>();

  function walk(node: ElementAnalysisNode) {
    if (visited.has(node)) return;
    visited.add(node);

    for (const [, attr] of node.attributesMap) {
      if (attr.namespaceURI === XML_NS || attr.prefix === 'xml') {
        usesXmlNs = true;
      } else if (attr.namespaceURI && isForeignNamespace(attr.namespaceURI, scopeTargetNs)) {
        foreignUris.add(attr.namespaceURI);
      }
    }

    for (const [, edge] of node.childEdges) {
      const child = edge.target;
      if (child.namespaceURI && isForeignNamespace(child.namespaceURI, scopeTargetNs)) {
        foreignUris.add(child.namespaceURI);
      } else {
        walk(child);
      }
    }
  }

  for (const r of roots) walk(r);
  return { foreignUris, usesXmlNs };
}

async function formatXmlSafe(raw: string, enabled: boolean): Promise<string> {
  if (!enabled || raw.length > PRETTIER_SIZE_LIMIT_CHARS) return raw;
  try {
    return await prettier.format(raw, {
      parser: 'xml',
      plugins: [xmlPlugin],
      tabWidth: 2,
      useTabs: false,
      xmlWhitespaceSensitivity: 'ignore',
      xmlQuoteAttributes: 'double',
      xmlSelfClosingSpace: true,
    });
  } catch {
    return raw;
  }
}

/**
 * Builds companion schemas for each foreign namespace with complete imports and merged definitions.
 */
async function buildCompanionSchemas(
  rootAnalysis: ElementAnalysisNode,
  rootNsUri: string | null,
  nsPlan: NamespacePlan,
  designPattern: 'russian-doll' | 'venetian-blind',
  emptyElementStrategy: 'string-fallback' | 'nillable',
  formatOutput: boolean,
  warnings: string[],
  advisories: XsdAdvisory[]
): Promise<Record<string, { targetNamespace: string; prefix?: string; xsd: string; filename: string }>> {
  const schemaSet: Record<string, { targetNamespace: string; prefix?: string; xsd: string; filename: string }> = {};

  const foreignElements = new Map<string, Map<string, ElementAnalysisNode>>();
  const foreignAttributes = new Map<string, Map<string, AttributeRecord>>();
  collectForeignDeclarations(rootAnalysis, rootNsUri, foreignElements, foreignAttributes);

  // Re-finalize merged foreign element roots
  for (const [, elMap] of foreignElements) {
    for (const [, elNode] of elMap) {
      finalizeNodeAnalysis(elNode);
    }
  }

  const sp = `${nsPlan.schemaPrefix}:`;

  for (const [nsUri, assignedPrefix] of nsPlan.uriToPrefix) {
    if (nsUri === rootNsUri) continue;

    const elMap = foreignElements.get(nsUri) || new Map<string, ElementAnalysisNode>();
    const attrMap = foreignAttributes.get(nsUri) || new Map<string, AttributeRecord>();
    const roots = Array.from(elMap.values());
    const efDefault = resolveElementFormDefault(roots, nsUri);

    const ctx: BuildContext = {
      schemaPrefix: nsPlan.schemaPrefix,
      currentTargetNs: nsUri,
      elementFormDefault: efDefault,
      tnsPrefix: assignedPrefix,
      uriToPrefix: nsPlan.uriToPrefix,
      designPattern,
      emptyElementStrategy,
      warnings,
      advisories,
      namedComplexTypes: new Map(),
      assignedTypeNames: new Map(),
      usedTypeNames: new Set(),
    };

    let body = '';
    for (const [, elNode] of elMap) {
      const res = buildNodeXsd(elNode, null, ctx, '  ', true);
      body += res.xsd;
    }
    for (const [, ctXml] of ctx.namedComplexTypes) {
      body += ctXml;
    }
    for (const [, attr] of attrMap) {
      body += `  <${sp}attribute name="${escapeXmlAttr(attr.localName)}" type="${formatBuiltinType(attr.type, sp)}" />\n`;
    }

    const { foreignUris, usesXmlNs } = collectReferencedNamespacesInScope(roots, nsUri);
    let schemaTag = `<${sp}schema xmlns:${nsPlan.schemaPrefix}="${XSD_NS}"\n  targetNamespace="${escapeXmlAttr(nsUri)}"\n  xmlns="${escapeXmlAttr(nsUri)}"\n  xmlns:${escapeXmlAttr(assignedPrefix)}="${escapeXmlAttr(nsUri)}"`;
    if (efDefault) {
      schemaTag += `\n  elementFormDefault="${efDefault}"`;
    }
    for (const refUri of foreignUris) {
      const refPrefix = nsPlan.uriToPrefix.get(refUri);
      if (refPrefix) {
        schemaTag += `\n  xmlns:${escapeXmlAttr(refPrefix)}="${escapeXmlAttr(refUri)}"`;
      }
    }
    schemaTag += '>\n';

    let importsXml = '';
    if (usesXmlNs) {
      importsXml += `  <${sp}import namespace="${XML_NS}" />\n`;
    }
    for (const refUri of foreignUris) {
      const refPrefix = nsPlan.uriToPrefix.get(refUri);
      const loc = refPrefix ? `${refPrefix}.xsd` : refUri === rootNsUri ? 'main.xsd' : 'schema.xsd';
      importsXml += `  <${sp}import namespace="${escapeXmlAttr(refUri)}" schemaLocation="${escapeXmlAttr(loc)}" />\n`;
    }

    const raw = `<?xml version="1.0" encoding="UTF-8"?>\n${schemaTag}${importsXml}${body}</${sp}schema>`;
    const formatted = await formatXmlSafe(raw, formatOutput);

    schemaSet[nsUri] = {
      targetNamespace: nsUri,
      prefix: assignedPrefix,
      xsd: formatted,
      filename: `${assignedPrefix}.xsd`,
    };
  }

  return schemaSet;
}

/**
 * Self-audit W3C XSD 1.0 structural linter to guarantee every generated schema is free of
 * UPA duplicate particle names, unresolved prefix references, or duplicate attributes.
 */
function lintGeneratedSchemaDoc(xsdDoc: Document): string | null {
  const root = xsdDoc.documentElement;
  if (!root) return 'Schema document has no root element.';

  const declaredPrefixes = new Set<string>(['xml']);
  for (const attr of Array.from(root.attributes)) {
    if (attr.name.startsWith('xmlns:')) {
      declaredPrefixes.add(attr.name.substring(6));
    }
  }

  function walkCompositors(el: Element) {
    const local = el.localName || el.nodeName.split(':').pop() || '';
    if (local === 'sequence' || local === 'all') {
      const seenNames = new Set<string>();
      for (const child of getElementChildren(el)) {
        const cLocal = child.localName || child.nodeName.split(':').pop() || '';
        if (cLocal === 'element') {
          const nameOrRef = child.getAttribute('name') || child.getAttribute('ref') || '';
          if (nameOrRef) {
            if (seenNames.has(nameOrRef)) {
              throw new Error(`Duplicate element declaration '${nameOrRef}' inside <${local}> (UPA violation).`);
            }
            seenNames.add(nameOrRef);
          }
        }
      }
    }
    if (local === 'complexType' || local === 'extension' || local === 'restriction') {
      const seenAttrs = new Set<string>();
      for (const child of getElementChildren(el)) {
        const cLocal = child.localName || child.nodeName.split(':').pop() || '';
        if (cLocal === 'attribute') {
          const attrId = child.getAttribute('name') || child.getAttribute('ref') || '';
          if (attrId) {
            if (seenAttrs.has(attrId)) {
              throw new Error(`Duplicate attribute declaration '${attrId}' inside <${local}>.`);
            }
            seenAttrs.add(attrId);
          }
        }
      }
    }
    if (local === 'element' || local === 'attribute') {
      const refVal = el.getAttribute('ref');
      if (refVal && refVal.includes(':')) {
        const refPrefix = refVal.split(':')[0];
        if (!declaredPrefixes.has(refPrefix)) {
          throw new Error(`Unbound namespace prefix '${refPrefix}' in ref="${refVal}".`);
        }
      }
    }
    for (const child of getElementChildren(el)) {
      walkCompositors(child);
    }
  }

  try {
    walkCompositors(root);
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : 'XSD structural verification failed.';
  }
}

/**
 * Main function: Generates a complete W3C XML Schema 1.0 (XSD) from an input XML document.
 * Includes schema compilation, W3C structural linting, and roundtrip validation against the input XML.
 */
export async function generateXsdFromXml(
  xml: string,
  options: XsdGeneratorOptions = {}
): Promise<XsdGenerationResult> {
  const startTime = performance.now();
  const formatOutput = options.formatOutput ?? true;
  const designPattern = options.designPattern ?? 'russian-doll';
  const emptyElementStrategy = options.emptyElementStrategy ?? 'string-fallback';
  const rejectDtdEntities = options.rejectDtdEntities ?? true;
  const warnings: string[] = [];
  const advisories: XsdAdvisory[] = [];

  // 1. Guard against empty / whitespace-only input
  const cleanXml = (xml || '').trim();
  if (!cleanXml) {
    return {
      success: false,
      xsd: '',
      error: {
        message: 'XML input is empty. Please paste or upload an XML document.',
        code: 'ERR_EMPTY_INPUT',
        category: 'well-formedness',
        suggestion: 'Paste a valid XML payload or use the "Load Sample" button to test.',
      },
    };
  }

  // 2. Security guard against DTD <!ENTITY> / Billion Laughs payloads
  if (rejectDtdEntities && /<!ENTITY\s+/i.test(cleanXml)) {
    return {
      success: false,
      xsd: '',
      error: {
        message: 'XML contains <!ENTITY> DTD declarations, which are blocked for security (XXE / entity expansion protection).',
        code: 'ERR_DTD_ENTITY_BLOCKED',
        category: 'well-formedness',
        suggestion: 'Remove <!ENTITY> declarations from <!DOCTYPE> before generating an XSD schema.',
      },
    };
  }

  // 3. Validate input XML structure and well-formedness
  const initialValidation = validateXmlStructure(cleanXml);
  if (!initialValidation.isValid) {
    const firstError = initialValidation.errors[0];
    return {
      success: false,
      xsd: '',
      error: {
        message: firstError?.message || 'XML is not well-formed.',
        line: firstError?.line,
        column: firstError?.column,
        snippet: firstError?.snippet,
        code: firstError?.code || 'ERR_MALFORMED_XML',
        category: firstError?.category || 'well-formedness',
        suggestion: firstError?.suggestion || 'Ensure all opening tags have matching closing tags and attributes are quoted.',
      },
    };
  }

  // 4. Parse XML using native DOMParser or xmldom fallback
  let parser: DOMParser;
  if (typeof DOMParser !== 'undefined') {
    parser = new DOMParser();
  } else {
    const { DOMParser: XmldomParser } = await import('@xmldom/xmldom');
    parser = new XmldomParser({ onError: () => {} }) as unknown as DOMParser;
  }

  let xmlDoc: Document;
  try {
    xmlDoc = parser.parseFromString(cleanXml, 'application/xml');
  } catch (err) {
    const loc = offsetToLineCol(cleanXml, 0);
    return {
      success: false,
      xsd: '',
      error: {
        message: err instanceof Error ? err.message : 'XML Parser Error',
        line: loc.line,
        column: loc.column,
        snippet: generateSnippet(cleanXml, loc.line, loc.column),
        code: 'ERR_PARSER_ERROR',
        category: 'well-formedness',
        suggestion: 'Fix XML syntax errors before generating schema.',
      },
    };
  }

  const parserError = xmlDoc.getElementsByTagName('parsererror')[0];
  if (parserError) {
    const errText = parserError.textContent || 'XML Parser Error';
    const loc = offsetToLineCol(cleanXml, 0);
    return {
      success: false,
      xsd: '',
      error: {
        message: errText.split('\n')[0].replace(/^error on line \d+ at column \d+:\s*/i, ''),
        line: loc.line,
        column: loc.column,
        snippet: generateSnippet(cleanXml, loc.line, loc.column),
        code: 'ERR_PARSER_ERROR',
        category: 'well-formedness',
        suggestion: 'Fix syntax errors before generating schema.',
      },
    };
  }

  const rootEl = xmlDoc.documentElement;
  if (!rootEl) {
    return {
      success: false,
      xsd: '',
      error: {
        message: 'No root element found in XML document.',
        code: 'ERR_NO_ROOT',
        category: 'no-root',
        suggestion: 'An XML document must have exactly one root element enclosing all content.',
      },
    };
  }

  // 5. Identify Target Namespace, Build Collision-Free Namespace Plan & Analysis Graph
  const rootNsUri = rootEl.namespaceURI || rootEl.getAttribute('xmlns') || null;
  const rootLocalName = rootEl.localName || rootEl.nodeName.split(':').pop() || rootEl.nodeName;
  const rootPrefix = rootEl.prefix || (rootEl.nodeName.includes(':') ? rootEl.nodeName.split(':')[0] : null);

  const nsPlan = buildNamespacePlan(xmlDoc, rootNsUri, rootPrefix, options.schemaPrefix ?? 'xs');
  const sp = `${nsPlan.schemaPrefix}:`;

  const rootAnalysis = createAnalysisNode(rootLocalName, rootPrefix, rootNsUri, true);
  analyzeElement(rootEl, rootAnalysis);
  finalizeNodeAnalysis(rootAnalysis);

  const elementFormDefault = resolveElementFormDefault([rootAnalysis], rootNsUri);
  if (rootNsUri && elementFormDefault === 'unqualified') {
    recordAdvisory(advisories, warnings, {
      code: 'INFO_SAP_UNQUALIFIED_FORM',
      severity: 'info',
      title: 'SAP-compatible unqualified child elements',
      summary:
        'Your root element uses a namespace while its child fields do not. The schema automatically sets elementFormDefault="unqualified" for SAP RFC/BAPI and strict XSD compatibility.',
      technicalDetail: `Detected unqualified local child elements under root namespace '${rootNsUri}'; set elementFormDefault="unqualified" (SAP RFC/BAPI compatible).`,
    });
  }

  // 6. Generate Main Schema Body First (so we know whether tns: prefix was used for named types)
  const mainCtx: BuildContext = {
    schemaPrefix: nsPlan.schemaPrefix,
    currentTargetNs: rootNsUri,
    elementFormDefault,
    tnsPrefix: nsPlan.tnsPrefix,
    uriToPrefix: nsPlan.uriToPrefix,
    designPattern,
    emptyElementStrategy,
    warnings,
    advisories,
    namedComplexTypes: new Map(),
    assignedTypeNames: new Map(),
    usedTypeNames: new Set(),
  };

  const bodyResult = buildNodeXsd(rootAnalysis, null, mainCtx, '  ');
  let namedTypesXml = '';
  for (const [, ctXml] of mainCtx.namedComplexTypes) {
    namedTypesXml += ctXml;
  }

  // 7. Build <xs:schema> Root and ONLY Directly-Referenced Foreign Namespace Declarations/Imports
  const { foreignUris: mainForeignUris, usesXmlNs: mainUsesXmlNs } = collectReferencedNamespacesInScope(
    [rootAnalysis],
    rootNsUri
  );

  let schemaTag = `<${sp}schema xmlns:${nsPlan.schemaPrefix}="${XSD_NS}"`;

  if (rootNsUri) {
    schemaTag += `\n  targetNamespace="${escapeXmlAttr(rootNsUri)}"`;
    const shouldDeclareTnsPrefix = rootPrefix || mainCtx.namedComplexTypes.size > 0;
    if (shouldDeclareTnsPrefix && nsPlan.tnsPrefix) {
      schemaTag += `\n  xmlns:${escapeXmlAttr(nsPlan.tnsPrefix)}="${escapeXmlAttr(rootNsUri)}"`;
    }
    schemaTag += `\n  xmlns="${escapeXmlAttr(rootNsUri)}"`;
    if (elementFormDefault) {
      schemaTag += `\n  elementFormDefault="${elementFormDefault}"`;
    }
  }

  const foreignNsEntries: { prefix: string; uri: string }[] = [];
  for (const [uri, prefix] of nsPlan.uriToPrefix) {
    if (uri !== rootNsUri && mainForeignUris.has(uri)) {
      schemaTag += `\n  xmlns:${escapeXmlAttr(prefix)}="${escapeXmlAttr(uri)}"`;
      foreignNsEntries.push({ prefix, uri });
    }
  }
  schemaTag += '>\n';

  let importsXml = '';
  if (mainUsesXmlNs) {
    importsXml += `  <${sp}import namespace="${XML_NS}" />\n`;
  }

  for (const ns of foreignNsEntries) {
    importsXml += `  <${sp}import namespace="${escapeXmlAttr(ns.uri)}" schemaLocation="${escapeXmlAttr(
      `${ns.prefix}.xsd`
    )}" />\n`;
  }

  const rawXsd = `<?xml version="1.0" encoding="UTF-8"?>\n${schemaTag}${importsXml}${bodyResult.xsd}${namedTypesXml}</${sp}schema>`;

  // 8. Build Companion Schemas & Format with Prettier
  const schemaSet = await buildCompanionSchemas(
    rootAnalysis,
    rootNsUri,
    nsPlan,
    designPattern,
    emptyElementStrategy,
    formatOutput,
    warnings,
    advisories
  );

  const companionEntries = Object.values(schemaSet);
  if (companionEntries.length > 0) {
    const fileList = companionEntries.map((c) => `${c.filename} (${c.targetNamespace})`).join(', ');
    recordAdvisory(
      advisories,
      warnings,
      {
        code: 'INFO_MULTI_NAMESPACE_HANDLED',
        severity: 'info',
        title: `Multi-namespace schemas handled (${companionEntries.length} companion file${companionEntries.length > 1 ? 's' : ''})`,
        summary: `Detected multiple XML namespaces and automatically generated linked companion schema file(s) alongside main.xsd so all cross-namespace imports work together.`,
        technicalDetail: `Generated ${companionEntries.length} companion XSD schema(s): ${fileList}.`,
      },
      false
    );
  }

  // Detect mutual/circular cross-namespace imports between companion schemas (advisory for SAP ESR/PI)
  const companionImportsByUri = new Map<string, string[]>();
  for (const [uri, comp] of Object.entries(schemaSet)) {
    const matches = Array.from(comp.xsd.matchAll(/import\s+namespace="([^"]+)"/g)).map((m) => m[1]);
    companionImportsByUri.set(uri, matches);
  }
  const reportedCycles = new Set<string>();
  for (const [u, deps] of companionImportsByUri) {
    for (const v of deps) {
      if (companionImportsByUri.get(v)?.includes(u)) {
        const pair = [schemaSet[u]?.filename || u, schemaSet[v]?.filename || v].sort().join(' <-> ');
        if (!reportedCycles.has(pair)) {
          reportedCycles.add(pair);
          recordAdvisory(advisories, warnings, {
            code: 'WARN_CIRCULAR_NS_IMPORT',
            severity: 'warning',
            title: `Mutual namespace imports (${pair})`,
            summary: `Two external namespaces reference each other. While valid in W3C XSD 1.0, some legacy SAP PI/PO ESR importers prefer flattening cyclic extensions.`,
            technicalDetail: `Circular cross-namespace import detected (${pair}). Valid in W3C XSD 1.0, though some SAP PI/ESR tools prefer separating or combining cyclic extension namespaces.`,
          });
        }
      }
    }
  }

  const finalXsd = await formatXmlSafe(rawXsd, formatOutput);

  // 9. Mandatory Post-Generation Verification (Well-Formedness, Structural Lint & Roundtrip)
  let xsdDoc: Document;
  try {
    xsdDoc = parser.parseFromString(finalXsd, 'application/xml');
  } catch (err) {
    return {
      success: false,
      xsd: finalXsd,
      error: {
        message: `Generated XSD schema failed XML parsing: ${err instanceof Error ? err.message : 'Syntax error'}`,
        code: 'ERR_XSD_MALFORMED',
        category: 'xsd',
        suggestion: 'Verify input characters and namespace declarations.',
      },
    };
  }

  const xsdParserError = xsdDoc.getElementsByTagName('parsererror')[0];
  if (xsdParserError) {
    return {
      success: false,
      xsd: finalXsd,
      error: {
        message: 'Generated XSD schema failed XML well-formedness check.',
        code: 'ERR_XSD_MALFORMED',
        category: 'xsd',
        suggestion: 'The schema generator produced malformed XML. Please verify input characters.',
      },
    };
  }

  const mainLintErr = lintGeneratedSchemaDoc(xsdDoc);
  if (mainLintErr) {
    return {
      success: false,
      xsd: finalXsd,
      error: {
        message: `Generated XSD failed W3C structural lint: ${mainLintErr}`,
        code: 'ERR_XSD_STRUCTURAL_LINT',
        category: 'xsd',
        suggestion: 'Review conflicting element or namespace declarations in input XML.',
      },
    };
  }

  for (const companion of Object.values(schemaSet)) {
    try {
      const compDoc = parser.parseFromString(companion.xsd, 'application/xml');
      const compLintErr = lintGeneratedSchemaDoc(compDoc);
      if (compLintErr) {
        return {
          success: false,
          xsd: finalXsd,
          schemaSet,
          error: {
            message: `Companion schema '${companion.filename}' failed structural lint: ${compLintErr}`,
            code: 'ERR_XSD_COMPANION_LINT',
            category: 'xsd',
          },
        };
      }
    } catch {
      return {
        success: false,
        xsd: finalXsd,
        schemaSet,
        error: {
          message: `Companion schema '${companion.filename}' failed XML parsing.`,
          code: 'ERR_XSD_COMPANION_MALFORMED',
          category: 'xsd',
        },
      };
    }
  }

  const validationResult = validateAgainstXsd(cleanXml, finalXsd, schemaSet);
  const unexpectedWarnings = validationResult.warnings.filter((w) => w.includes('Unexpected element'));
  const blockingErrors =
    emptyElementStrategy === 'nillable'
      ? validationResult.errors.filter((e) => e.code !== 'ERR_XSD_EMPTY_TYPED')
      : validationResult.errors;

  if (emptyElementStrategy === 'nillable') {
    for (const nilErr of validationResult.errors.filter((e) => e.code === 'ERR_XSD_EMPTY_TYPED')) {
      const strictMsg = `Strict W3C Note: ${nilErr.message} In production XML payloads, include xsi:nil="true" on empty tags or switch Empty Tags to "Widen to String (Safe)".`;
      if (!warnings.includes(strictMsg)) warnings.push(strictMsg);
      const alreadyHasNilWarn = advisories.some((a) => a.code === 'WARN_NILLABLE_STRICT_XSI');
      if (!alreadyHasNilWarn) {
        advisories.push({
          code: 'WARN_NILLABLE_STRICT_XSI',
          severity: 'warning',
          title: 'Empty nillable tags require xsi:nil="true" in XML',
          summary:
            'Your sample contains empty tags without xsi:nil="true". Strict XML validators require xsi:nil="true" on empty numeric/date tags.',
          technicalDetail: strictMsg,
        });
      }
    }
  }

  if (blockingErrors.length > 0 || unexpectedWarnings.length > 0) {
    const err = blockingErrors[0];
    return {
      success: false,
      xsd: finalXsd,
      schemaSet,
      validationResult,
      error: {
        message: `Schema verification failed: ${err?.message || unexpectedWarnings[0] || 'Generated schema failed to validate original XML.'}`,
        line: err?.line,
        column: err?.column,
        code: err?.code || 'ERR_ROUNDTRIP_VALIDATION_FAILED',
        category: err?.category || 'schema-violation',
        suggestion: err?.suggestion || 'Review the XML input structure.',
      },
    };
  }

  const executionTimeMs = Math.round(performance.now() - startTime);
  const metrics: XsdGenerationMetrics = {
    elementCount: bodyResult.elementCount,
    attributeCount: bodyResult.attrCount,
    complexTypeCount: bodyResult.complexCount,
    simpleTypeCount: bodyResult.simpleCount,
    namespacesDetected: nsPlan.documentNamespaces,
    targetNamespace: rootNsUri,
    executionTimeMs,
  };

  return {
    success: true,
    xsd: finalXsd,
    schemaSet,
    metrics,
    warnings: Array.from(new Set(warnings)),
    advisories,
    validationResult,
  };
}

/** Sample SAP Purchase Order XML for user convenience */
export const SAMPLE_SAP_PURCHASE_ORDER_XML = `<?xml version="1.0" encoding="UTF-8"?>
<PurchaseOrder xmlns="http://sap.com/xi/PurchaseOrder" orderId="PO-98234" orderDate="2026-10-13">
  <Header>
    <OrderNumber>4500019283</OrderNumber>
    <CompanyCode>1000</CompanyCode>
    <PurchasingOrg>1000</PurchasingOrg>
    <Vendor id="V-10029">
      <Name>Global Technology Suppliers GmbH</Name>
      <Country>DE</Country>
      <PostalCode>80333</PostalCode>
      <City>Munich</City>
    </Vendor>
    <PaymentTerms>NT30</PaymentTerms>
  </Header>
  <Items>
    <Item itemNumber="10">
      <MaterialCode>MAT-40291</MaterialCode>
      <Description>High-Speed Industrial Optical Sensor</Description>
      <Quantity>25</Quantity>
      <UnitOfMeasure>EA</UnitOfMeasure>
      <NetPrice currency="EUR">142.50</NetPrice>
      <DeliveryDate>2026-11-01</DeliveryDate>
      <IsActive>true</IsActive>
    </Item>
    <Item itemNumber="20">
      <MaterialCode>MAT-88102</MaterialCode>
      <Description>Thermal Protective Housing Cable Mount</Description>
      <Quantity>50</Quantity>
      <UnitOfMeasure>EA</UnitOfMeasure>
      <NetPrice currency="EUR">18.75</NetPrice>
      <DeliveryDate>2026-11-05</DeliveryDate>
      <DiscountRate>0.05</DiscountRate>
      <IsActive>true</IsActive>
    </Item>
  </Items>
  <Summary>
    <TotalLines>2</TotalLines>
    <TotalNetValue currency="EUR">4475.00</TotalNetValue>
  </Summary>
</PurchaseOrder>`;
