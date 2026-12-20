import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Copy,
  Download,
  Upload,
  Trash2,
  Sparkles,
  Check,
  AlertCircle,
  FileCode,
  Shield,
  Layers,
  Code2,
  BookOpen,
  ChevronRight,
  ChevronDown,
  Wand2,
  Clock,
  Braces,
  CheckCircle2,
  ClipboardPaste,
  X,
  ListFilter,
  SlidersHorizontal,
} from 'lucide-react';
import { SEOHead } from '@/components/common/SEOHead';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useToastContext } from '@/components/ui/Toast';
import { ToolWorkspaceLayout } from '@/components/tools/ToolWorkspaceLayout';
import { CodeEditor } from '@/components/tools/CodeEditor';
import { formatXml } from '@/utils/xml/xmlFormatter';
import {
  evaluateXPathExpression,
  convertToNamespaceAgnostic,
  formatXPathResultAsJson,
  getXPathXmlViewState,
  isEmptySequenceResult,
  XPATH_PRESET_SAMPLES,
  type XPathEvaluationResult,
  type XPathEngine,
  type XPathReturnType,
} from '@/utils/xpath/xpathEvaluator';
import {
  XPATH_REFERENCE_ITEMS,
  XPATH_REFERENCE_CATEGORIES,
} from '@/utils/xpath/xpathFunctionsData';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const XPATH_TESTER_FAQS = [
  {
    question: 'Should I use XPath 1.0 or XPath 3.1 for SAP Cloud Integration (CPI)?',
    answer:
      'Use XPath 1.0 (CPI) mode when testing conditions for SAP Cloud Integration Content-Based Routers, Splitters, or Content Modifiers, because SAP CPI uses XPath 1.0 natively. Use XPath 3.1 mode for modern string, regex (matches), and sequence functions.',
  },
  {
    question: 'Why does my XPath return 0 matches when the XML has a default namespace (xmlns="...")?',
    answer:
      'In XPath 1.0, unprefixed tag names only match elements without a namespace. ToolSAP automatically registers default namespaces under the dft: prefix (e.g., //dft:Item), or you can click "Namespace-Agnostic" to rewrite the query using local-name().',
  },
  {
    question: 'How do I test XPath expressions on SAP IDoc XML or SOAP envelopes?',
    answer:
      'Select the built-in SAP Purchase Order IDoc or SOAP Envelope preset, or paste your own XML payload. Enter expressions like //E1EDP01[number(MENGE) > 10] and click Evaluate to inspect matched nodes in Inspector, Raw XML, or JSON format.',
  },
  {
    question: 'Can I extract XPath results as JSON or Raw XML?',
    answer:
      'Yes. Switch between the Inspector, Raw XML, and JSON tabs in the results pane to view tree details, copy matched XML nodes, or export extracted node values as a JSON array.',
  },
  {
    question: 'Is my XML document uploaded to a server during XPath testing?',
    answer:
      'No. All XPath 1.0 and 3.1 parsing and evaluation execute 100% locally in your browser using FontoXPath. Your SAP payloads, customer records, and XML data never leave your device.',
  },
];

export function XPathTesterPage() {
  const { addToast } = useToastContext();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  // Default preset for initial load & example queries
  const activePreset = XPATH_PRESET_SAMPLES[0];

  // Input states
  const [xmlInput, setXmlInput] = useState<string>(activePreset.xml);
  const [xpathQuery, setXpathQuery] = useState<string>(activePreset.queries[0]?.xpath || '//E1EDP01');
  const [engine, setEngine] = useState<XPathEngine>('xpath-3.1');
  const [returnType, setReturnType] = useState<XPathReturnType>('auto');
  const [activeFileName, setActiveFileName] = useState<string | null>(null);

  // Result & Execution states
  const [result, setResult] = useState<XPathEvaluationResult | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [activeResultTab, setActiveResultTab] = useState<'inspector' | 'raw-xml' | 'json'>('inspector');
  const [expandedElements, setExpandedElements] = useState<Record<number, boolean>>({});
  const [showTechnicalDetails, setShowTechnicalDetails] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // UI Drawer / Modal states
  const [showCheatSheet, setShowCheatSheet] = useState<boolean>(false);
  const [cheatSheetCategory, setCheatSheetCategory] = useState<string>('all');
  const [cheatSheetSearch, setCheatSheetSearch] = useState<string>('');
  const [showNamespaceDetails, setShowNamespaceDetails] = useState<boolean>(false);
  const [showQueryOptions, setShowQueryOptions] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const xpathInputRef = useRef<HTMLInputElement>(null);

  // Expose test suite on window strictly in development
  useEffect(() => {
    if (typeof window !== 'undefined' && import.meta.env.DEV) {
      import('@/utils/xpath/xpathTester.testSuite').then((mod) => {
        (window as unknown as { __runXPathTestSuite?: () => unknown }).__runXPathTestSuite =
          mod.runXPathTestSuite;
      });
    }
  }, []);

  // Run evaluation
  const handleEvaluate = useCallback(
    async (
      overrideXml?: string,
      overrideQuery?: string,
      overrideEngine?: XPathEngine,
      overrideReturnType?: XPathReturnType
    ) => {
      const targetXml = overrideXml !== undefined ? overrideXml : xmlInput;
      const targetQuery = overrideQuery !== undefined ? overrideQuery : xpathQuery;
      const targetEngine = overrideEngine !== undefined ? overrideEngine : engine;
      const targetReturnType = overrideReturnType !== undefined ? overrideReturnType : returnType;

      if (!targetXml.trim()) {
        setResult({
          success: false,
          engineUsed: targetEngine,
          returnTypeDetected: 'empty',
          matches: [],
          executionTimeMs: 0,
          totalMatches: 0,
          namespacesDetected: [],
          xpathExpression: targetQuery,
          error: {
            message: 'Please paste or upload an XML document on the left before evaluating.',
            code: 'EMPTY_XML',
          },
        });
        addToast({
          type: 'error',
          title: 'Empty XML Input',
          description: 'Please paste or upload an XML document to test XPath.',
        });
        return;
      }

      if (!targetQuery.trim()) {
        setResult({
          success: false,
          engineUsed: targetEngine,
          returnTypeDetected: 'empty',
          matches: [],
          executionTimeMs: 0,
          totalMatches: 0,
          namespacesDetected: [],
          xpathExpression: '',
          error: {
            message: 'Please enter an XPath expression above (e.g. //Item or //BELNR/text()).',
            code: 'EMPTY_XPATH',
          },
        });
        addToast({
          type: 'error',
          title: 'Empty XPath Expression',
          description: 'Please enter an XPath expression to evaluate.',
        });
        return;
      }

      setIsEvaluating(true);

      try {
        const evalResult = await evaluateXPathExpression(targetXml, targetQuery, {
          engine: targetEngine,
          returnType: targetReturnType,
        });

        setResult(evalResult);
        setExpandedElements({});
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to evaluate XPath';
        setResult({
          success: false,
          engineUsed: targetEngine,
          returnTypeDetected: 'empty',
          matches: [],
          executionTimeMs: 0,
          totalMatches: 0,
          namespacesDetected: [],
          xpathExpression: targetQuery,
          error: {
            message,
            code: 'RUNTIME_ERROR',
          },
        });
        addToast({
          type: 'error',
          title: 'Evaluation Error',
          description: message,
        });
      } finally {
        setIsEvaluating(false);
      }
    },
    [xmlInput, xpathQuery, engine, returnType, addToast]
  );

  // Initial evaluation on mount
  useEffect(() => {
    handleEvaluate(activePreset.xml, activePreset.queries[0]?.xpath, 'xpath-3.1');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Format XML
  const handleFormatXml = useCallback(async () => {
    if (!xmlInput.trim()) return;
    const res = await formatXml(xmlInput, { tabWidth: 2 });
    if (res.success) {
      setXmlInput(res.output);
      addToast({
        type: 'success',
        title: 'XML Formatted',
        description: 'Formatted XML payload with 2-space indentation.',
      });
    }
  }, [xmlInput, addToast]);

  // Convert to Namespace Agnostic
  const handleConvertToNamespaceAgnostic = useCallback(() => {
    if (!xpathQuery.trim()) return;
    const agnostic = convertToNamespaceAgnostic(xpathQuery);
    setXpathQuery(agnostic);
    handleEvaluate(xmlInput, agnostic);
    addToast({
      type: 'info',
      title: 'Converted to Namespace-Agnostic',
      description: 'Transformed query to local-name() syntax.',
    });
  }, [xpathQuery, xmlInput, handleEvaluate, addToast]);

  // Handle File Upload
  const handleFileUpload = useCallback(
    (file: File) => {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        addToast({
          type: 'error',
          title: 'File Too Large',
          description: `Maximum file size is ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB.`,
        });
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = (e.target?.result as string) || '';
        if (content.slice(0, 4096).includes('\u0000')) {
          addToast({
            type: 'error',
            title: 'Invalid File Content',
            description: 'Uploaded file appears to be binary rather than UTF-8 XML text.',
          });
          return;
        }
        setXmlInput(content);
        setActiveFileName(file.name);
        handleEvaluate(content, xpathQuery);
        addToast({
          type: 'success',
          title: 'File Loaded',
          description: `Loaded ${file.name} (${Math.round(file.size / 1024)} KB).`,
        });
      };
      reader.readAsText(file);
    },
    [handleEvaluate, xpathQuery, addToast]
  );

  // Paste XML from clipboard
  const handlePasteXml = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setXmlInput(text);
        setActiveFileName(null);
        handleEvaluate(text, xpathQuery);
        addToast({
          type: 'info',
          title: 'Pasted XML',
          description: `Loaded ${text.split('\n').length} lines from clipboard.`,
        });
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Clipboard Unavailable',
        description: 'Press Ctrl+V / Cmd+V directly inside the XML editor.',
      });
    }
  }, [handleEvaluate, xpathQuery, addToast]);

  // Copy to clipboard helper
  const handleCopyText = useCallback(
    (text: string, id: string, label: string) => {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      addToast({
        type: 'success',
        title: 'Copied to Clipboard',
        description: `${label} copied.`,
      });
    },
    [addToast]
  );

  // Toggle element XML preview in multi-match list
  const toggleElementPreview = (index: number) => {
    setExpandedElements((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  // Insert function snippet from Cheat Sheet
  const handleInsertSnippet = (snippet: string) => {
    setXpathQuery(snippet);
    setShowCheatSheet(false);
    if (xpathInputRef.current) {
      xpathInputRef.current.focus();
    }
    handleEvaluate(xmlInput, snippet);
    addToast({
      type: 'info',
      title: 'Snippet Applied',
      description: `Inserted ${snippet}`,
    });
  };

  // Filtered Cheat Sheet Items
  const filteredCheatSheetItems = useMemo(() => {
    return XPATH_REFERENCE_ITEMS.filter((item) => {
      const matchesCat = cheatSheetCategory === 'all' || item.category === cheatSheetCategory;
      const q = cheatSheetSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.signature.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [cheatSheetCategory, cheatSheetSearch]);

  // XML & JSON view states derived consistently from evaluation result
  const xmlViewState = useMemo(() => getXPathXmlViewState(result), [result]);
  const rawMatchedXml = xmlViewState.xml;
  const jsonMatchedData = useMemo(() => formatXPathResultAsJson(result), [result]);

  // ───────────────────────────────────────────────────────────────────────────
  // Sub-components: Left Pane (XML Input)
  // ───────────────────────────────────────────────────────────────────────────
  const leftPaneContent = (
    <Card className="h-[580px] lg:h-[620px] flex flex-col shadow-sm border-neutral-200/90 overflow-hidden">
      {/* Editor Header */}
      <div className="px-3.5 py-2 min-h-[48px] shrink-0 bg-neutral-50/90 border-b border-neutral-200/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode className="h-4 w-4 text-primary-600 shrink-0" />
          <span className="text-xs font-semibold text-neutral-800 whitespace-nowrap">XML Input</span>
          {activeFileName && (
            <Badge variant="neutral" size="sm" className="max-w-[110px] truncate">
              {activeFileName}
            </Badge>
          )}
          {result?.namespacesDetected && result.namespacesDetected.length > 0 && (
            <button
              type="button"
              onClick={() => setShowNamespaceDetails(!showNamespaceDetails)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary-50 text-primary-700 hover:bg-primary-100 transition-colors shrink-0"
              title="View detected XML namespaces and prefixes"
            >
              <Layers className="h-3 w-3" />
              <span>{result.namespacesDetected.length} NS</span>
              <ChevronDown className={`h-3 w-3 transition-transform ${showNamespaceDetails ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>

        {/* Clean Unified Editor Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <span className="hidden sm:inline text-[11px] font-medium text-neutral-500 mr-1">
            Paste your XML here
          </span>

          <Button
            variant="ghost"
            size="sm"
            onClick={handlePasteXml}
            title="Paste XML from clipboard"
            className="text-xs h-7 px-2"
          >
            <ClipboardPaste className="h-3.5 w-3.5 xl:mr-1 text-neutral-600" />
            <span className="hidden xl:inline">Paste</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
            title="Upload XML file"
            className="text-xs h-7 px-2"
          >
            <Upload className="h-3.5 w-3.5 xl:mr-1 text-neutral-600" />
            <span className="hidden xl:inline">Upload</span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xml,.xsd,.txt,.soap"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
              e.target.value = '';
            }}
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={handleFormatXml}
            disabled={!xmlInput.trim()}
            title="Format XML indentation"
            className="text-xs h-7 px-2"
          >
            <Sparkles className="h-3.5 w-3.5 xl:mr-1 text-primary-600" />
            <span className="hidden xl:inline">Format</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setXmlInput('');
              setActiveFileName(null);
              setResult(null);
            }}
            disabled={!xmlInput.trim()}
            title="Clear XML document"
            className="text-xs h-7 px-1.5 text-neutral-500 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Namespace Overlay Details */}
      {showNamespaceDetails && result?.namespacesDetected && result.namespacesDetected.length > 0 && (
        <div className="bg-primary-50/70 border-b border-primary-100 p-3 text-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="font-bold text-primary-900 flex items-center gap-1">
              <Layers className="h-3.5 w-3.5" />
              Detected XML Namespaces in Document:
            </span>
            <span className="text-primary-700 text-[11px]">
              Use <code className="bg-white px-1 py-0.5 rounded border border-primary-200 font-mono">dft:</code> for default namespace
            </span>
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {result.namespacesDetected.map((ns, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-primary-200/80 text-[11px]"
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <Badge variant={ns.isDefault ? 'primary' : 'neutral'} size="sm">
                    {ns.isDefault ? 'default (dft:)' : `${ns.prefix}:`}
                  </Badge>
                  <span className="font-mono text-neutral-600 truncate" title={ns.uri}>
                    {ns.uri}
                  </span>
                </div>
                <button
                  onClick={() =>
                    handleCopyText(
                      ns.isDefault ? `xmlns="` + ns.uri + `"` : `xmlns:${ns.prefix}="` + ns.uri + `"`,
                      `ns-${idx}`,
                      'Namespace URI'
                    )
                  }
                  className="text-neutral-400 hover:text-primary-600 ml-2"
                  title="Copy declaration"
                >
                  {copiedId === `ns-${idx}` ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* XML Code Editor */}
      <div className="flex-1 min-h-0 bg-white relative overflow-hidden">
        <CodeEditor
          value={xmlInput}
          onChange={(val) => setXmlInput(val)}
          language="xml"
          placeholder="Paste your XML here..."
          minHeight="0px"
          height="100%"
        />
      </div>

      {/* Editor Footer Status */}
      <div className="px-4 py-2 h-9 shrink-0 bg-neutral-50/70 border-t border-neutral-200/70 text-xs text-neutral-500 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span>{xmlInput ? xmlInput.split('\n').length : 0} lines</span>
          <span>•</span>
          <span>{new Blob([xmlInput]).size.toLocaleString()} bytes</span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
          <Shield className="h-3 w-3 text-emerald-600" />
          <span>In-Memory Evaluation Only</span>
        </div>
      </div>

      {/* Matching Results Footer Status */}
      <div className="px-4 py-2 h-9 shrink-0 bg-neutral-50/70 border-t border-neutral-200/70 text-xs text-neutral-500 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span>{engine === 'xpath-1.0' ? 'XPath 1.0 (CPI)' : 'XPath 3.1'}</span>
          {returnType !== 'auto' && (
            <>
              <span>•</span>
              <span className="capitalize">{returnType}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
          <span>100% Client-Side</span>
        </div>
      </div>
    </Card>
  );

  // ───────────────────────────────────────────────────────────────────────────
  // Sub-components: Right Pane (Results View)
  // ───────────────────────────────────────────────────────────────────────────
  // Compute clean single-or-multi copy text for Results tab & XML/JSON export
  const primaryCopyText = useMemo(() => {
    if (!result?.success) return '';
    if (result.matches.length === 1) {
      const m = result.matches[0];
      const hasNestedChildren =
        m.nodeType === 'element' &&
        /<[A-Za-z_]/.test(
          m.outerXml.slice(m.outerXml.indexOf('>') + 1, Math.max(0, m.outerXml.lastIndexOf('<')))
        );
      if (hasNestedChildren) return m.outerXml;
      return m.value !== '' ? m.value : m.outerXml;
    }
    if (result.matches.length > 1) {
      return result.matches
        .map((m) => {
          const hasNestedChildren =
            m.nodeType === 'element' &&
            /<[A-Za-z_]/.test(
              m.outerXml.slice(m.outerXml.indexOf('>') + 1, Math.max(0, m.outerXml.lastIndexOf('<')))
            );
          return hasNestedChildren ? m.outerXml : m.value !== '' ? m.value : m.outerXml;
        })
        .join('\n');
    }
    if (result.primitiveValue !== undefined) {
      return String(result.primitiveValue);
    }
    return '';
  }, [result]);

  const activeResultText =
    activeResultTab === 'json'
      ? jsonMatchedData
      : activeResultTab === 'raw-xml'
      ? xmlViewState.kind === 'nodes'
        ? rawMatchedXml
        : ''
      : result?.matches && result.matches.length > 0
      ? rawMatchedXml
      : result?.primitiveValue !== undefined
      ? String(result.primitiveValue)
      : '';

  const isComplexElement = (outerXml: string, nodeType: string) =>
    nodeType === 'element' &&
    /<[A-Za-z_]/.test(
      outerXml.slice(outerXml.indexOf('>') + 1, Math.max(0, outerXml.lastIndexOf('<')))
    );

  const emptySeq = isEmptySequenceResult(result);

  const resultTypeLabel = useMemo(() => {
    if (!result) return 'Ready';
    if (!result.success) return 'Evaluation Error';
    if (result.returnTypeDetected === 'array') return 'Array';
    if (result.returnTypeDetected === 'map') return 'Map';
    if (Array.isArray(result.primitiveValue)) return 'Sequence';
    if (result.matches.length > 0) {
      const types = Array.from(new Set(result.matches.map((m) => m.nodeType)));
      if (types.length === 1) {
        const t = types[0];
        return t.charAt(0).toUpperCase() + t.slice(1);
      }
      return 'Mixed Nodes';
    }
    if (result.primitiveValue !== undefined) {
      return (
        result.returnTypeDetected.charAt(0).toUpperCase() + result.returnTypeDetected.slice(1)
      );
    }
    if (emptySeq) return 'Empty Sequence';
    return 'No Matches';
  }, [result, emptySeq]);

  const hasSuccessfulResult =
    !!result?.success && (result.matches.length > 0 || result.primitiveValue !== undefined);

  const errorHeading = useMemo(() => {
    if (!result?.error) return 'Evaluation Failed';
    const code = (result.error.code || '').toUpperCase();
    const msg = result.error.message.toLowerCase();
    if (code === 'EMPTY_XML') return 'Missing XML Document';
    if (code === 'EMPTY_XPATH') return 'Missing XPath Expression';
    if (code.includes('XML') || msg.includes('xml parsing') || msg.includes('malformed')) {
      return 'Invalid XML Document';
    }
    if (code.includes('XPST') || code.includes('SYNTAX') || msg.includes('xpath')) {
      return 'Invalid XPath Expression';
    }
    return 'Evaluation Error';
  }, [result]);

  const rightPaneContent = (
    <Card className="h-[580px] lg:h-[620px] flex flex-col shadow-sm border-neutral-200/90 overflow-hidden">
      {/* Results Header: Results | XML | JSON + Secondary Export */}
      <div className="px-3.5 py-2 min-h-[48px] shrink-0 bg-neutral-50/90 border-b border-neutral-200/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-neutral-200/60 p-0.5 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setActiveResultTab('inspector')}
            className={`px-3 py-1 rounded-md font-semibold transition-all flex items-center gap-1.5 ${
              activeResultTab === 'inspector'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <ListFilter className="h-3.5 w-3.5" />
            <span>Results</span>
            {result?.success && result.matches.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] bg-primary-100 text-primary-800">
                {result.matches.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveResultTab('raw-xml')}
            className={`px-3 py-1 rounded-md font-semibold transition-all flex items-center gap-1.5 ${
              activeResultTab === 'raw-xml'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <FileCode className="h-3.5 w-3.5" />
            <span>XML</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveResultTab('json')}
            className={`px-3 py-1 rounded-md font-semibold transition-all flex items-center gap-1.5 ${
              activeResultTab === 'json'
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Braces className="h-3.5 w-3.5" />
            <span>JSON</span>
          </button>
        </div>

        {/* Secondary Export & Tab-Specific Copy Actions */}
        {activeResultText && result?.success && (
          <div className="flex items-center gap-1">
            {activeResultTab !== 'inspector' && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  handleCopyText(
                    activeResultText,
                    'copy-active-result',
                    activeResultTab === 'json' ? 'JSON Results' : 'XML Output'
                  )
                }
                className="text-xs h-7 px-2"
                title={activeResultTab === 'json' ? 'Copy JSON output' : 'Copy XML output'}
              >
                {copiedId === 'copy-active-result' ? (
                  <Check className="h-3.5 w-3.5 sm:mr-1 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 sm:mr-1" />
                )}
                <span className="hidden sm:inline">Copy</span>
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                const isJson = activeResultTab === 'json';
                const ext = isJson ? 'json' : 'xml';
                const mime = isJson ? 'application/json' : 'application/xml';
                const blob = new Blob([activeResultText], { type: `${mime};charset=utf-8` });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `xpath-results.${ext}`;
                a.click();
                URL.revokeObjectURL(url);
                addToast({
                  type: 'success',
                  title: 'Export Started',
                  description: `Downloaded xpath-results.${ext}`,
                });
              }}
              className="text-xs h-7 px-2 text-neutral-600"
              title={`Export ${activeResultTab === 'json' ? 'JSON' : 'XML'} file`}
            >
              <Download className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden sm:inline">Export</span>
            </Button>
          </div>
        )}
      </div>

      {/* Simple Human-Readable Status Bar */}
      <div className="px-4 py-2 shrink-0 bg-white border-b border-neutral-100 flex items-center justify-between text-xs">
        {result?.error || (result && !result.success) ? (
          <div className="flex items-center gap-2 text-red-600 font-semibold">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{errorHeading}</span>
          </div>
        ) : hasSuccessfulResult ? (
          <div className="flex items-center gap-2 text-emerald-700 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="text-neutral-900">
              {result.matches.length > 0
                ? `${result.matches.length} ${result.matches.length === 1 ? 'Result' : 'Results'} Found`
                : 'Result Found'}
            </span>
          </div>
        ) : emptySeq ? (
          <div className="flex items-center gap-2 text-neutral-600 font-medium">
            <Search className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
            <span>Empty Sequence</span>
          </div>
        ) : result?.success && result.totalMatches === 0 ? (
          <div className="flex items-center gap-2 text-neutral-600 font-medium">
            <Search className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
            <span>0 Results Found</span>
          </div>
        ) : (
          <div className="text-neutral-500">Ready to test</div>
        )}
      </div>

      {/* Main Result Content Area */}
      <div className="flex-1 min-h-0 bg-neutral-50/40 p-4 overflow-y-auto space-y-4">
        {/* Error State (Never show results when evaluation failed) */}
        {result?.error ? (
          <div className="p-4 rounded-xl bg-red-50/90 border border-red-200 text-red-900 shadow-2xs">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-2 flex-1 min-w-0">
                <div className="font-bold text-sm text-red-950">{errorHeading}</div>
                <p className="text-xs text-red-800 leading-relaxed whitespace-pre-wrap break-words">
                  {result.error.message}
                </p>

                {result.error.suggestion && (
                  <div className="p-2.5 bg-white/90 rounded-lg border border-red-200/80 text-xs text-neutral-700">
                    <span className="font-semibold text-red-800">Tip: </span>
                    <span>{result.error.suggestion}</span>
                  </div>
                )}

                {result.error.message.includes('prefix') && (
                  <div className="pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleConvertToNamespaceAgnostic}
                      className="bg-white text-xs h-7"
                    >
                      <Wand2 className="h-3 w-3 mr-1 text-primary-600" />
                      Fix Namespace Prefix Automatically
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : activeResultTab === 'inspector' ? (
          <div className="space-y-4">
            {/* Case 1: Single Match */}
            {result?.success && result.matches.length === 1 && (() => {
              const match = result.matches[0];
              const complex = isComplexElement(match.outerXml, match.nodeType);
              const isEmpty = !complex && match.value === '';
              return (
                <div className="bg-white rounded-xl border border-neutral-200/90 shadow-2xs p-4 space-y-3">
                  {complex ? (
                    <pre className="p-3 bg-neutral-900 text-neutral-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed max-h-64">
                      <code>{match.outerXml}</code>
                    </pre>
                  ) : (
                    <div className="p-3.5 rounded-lg bg-neutral-50 border border-neutral-200/80 font-mono text-sm sm:text-base font-semibold text-neutral-900 break-all">
                      {isEmpty ? (
                        <span className="text-neutral-400 italic font-normal text-xs">
                          (empty result)
                        </span>
                      ) : (
                        match.value || match.outerXml
                      )}
                    </div>
                  )}

                  {primaryCopyText && (
                    <div>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          handleCopyText(primaryCopyText, 'copy-primary-result', 'Result')
                        }
                        className="text-xs font-semibold px-4"
                      >
                        {copiedId === 'copy-primary-result' ? (
                          <>
                            <Check className="h-3.5 w-3.5 mr-1.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 mr-1.5" />
                            Copy Result
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Case 2: Multiple Matches */}
            {result?.success && result.matches.length > 1 && (
              <div className="bg-white rounded-xl border border-neutral-200/90 shadow-2xs p-4 space-y-3">
                <div className="divide-y divide-neutral-100 border border-neutral-200/80 rounded-lg overflow-hidden bg-neutral-50/40">
                  {result.matches.map((match) => {
                    const complex = isComplexElement(match.outerXml, match.nodeType);
                    const isOpen = !!expandedElements[match.index];
                    return (
                      <div key={match.index} className="bg-white">
                        <div
                          className={`px-3 py-2 flex items-start gap-2.5 text-xs ${
                            complex ? 'cursor-pointer hover:bg-neutral-50/80' : ''
                          }`}
                          onClick={complex ? () => toggleElementPreview(match.index) : undefined}
                        >
                          <span className="text-[11px] font-mono font-semibold text-neutral-400 shrink-0 mt-0.5 w-6">
                            {match.index}.
                          </span>
                          <div className="flex-1 min-w-0 font-mono text-neutral-900 break-all">
                            {complex ? (
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-neutral-800 truncate">
                                  &lt;{match.name}&gt;{' '}
                                  {match.value && (
                                    <span className="font-normal text-neutral-500">
                                      — {match.value}
                                    </span>
                                  )}
                                </span>
                                <ChevronDown
                                  className={`h-3.5 w-3.5 text-neutral-400 shrink-0 transition-transform ${
                                    isOpen ? 'rotate-180 text-primary-600' : ''
                                  }`}
                                />
                              </div>
                            ) : match.value === '' ? (
                              <span className="text-neutral-400 italic">(empty)</span>
                            ) : (
                              match.value || match.outerXml
                            )}
                          </div>
                        </div>

                        {complex && isOpen && (
                          <div className="px-3 pb-3 pt-1">
                            <pre className="p-2.5 bg-neutral-900 text-neutral-100 rounded-lg text-xs font-mono overflow-x-auto leading-relaxed">
                              <code>{match.outerXml}</code>
                            </pre>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {primaryCopyText && (
                  <div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        handleCopyText(primaryCopyText, 'copy-primary-result', 'All Results')
                      }
                      className="text-xs font-semibold px-4"
                    >
                      {copiedId === 'copy-primary-result' ? (
                        <>
                          <Check className="h-3.5 w-3.5 mr-1.5" />
                          Copied All
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 mr-1.5" />
                          Copy All Results
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Case 3: Primitive / Atomic / Map / Array Result */}
            {result?.success && result.matches.length === 0 && result.primitiveValue !== undefined && (() => {
              const displayPrimitive =
                typeof result.primitiveValue === 'object' && result.primitiveValue !== null
                  ? JSON.stringify(result.primitiveValue, null, 2)
                  : String(result.primitiveValue);
              return (
                <div className="bg-white rounded-xl border border-neutral-200/90 shadow-2xs p-4 space-y-3">
                  <div className="p-3.5 rounded-lg bg-neutral-50 border border-neutral-200/80 font-mono text-base font-bold text-neutral-900 break-all whitespace-pre-wrap">
                    {displayPrimitive === '' ? (
                      <span className="text-neutral-400 italic font-normal text-xs">
                        (empty text result)
                      </span>
                    ) : (
                      displayPrimitive
                    )}
                  </div>

                  {displayPrimitive !== '' && (
                    <div>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          handleCopyText(
                            displayPrimitive,
                            'copy-primary-result',
                            'Result'
                          )
                        }
                        className="text-xs font-semibold px-4"
                      >
                        {copiedId === 'copy-primary-result' ? (
                          <>
                            <Check className="h-3.5 w-3.5 mr-1.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 mr-1.5" />
                            Copy Result
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Case 4: Empty Sequence () vs Zero Matches */}
            {emptySeq ? (
              <div className="bg-white p-6 rounded-xl border border-neutral-200/80 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-neutral-100 text-neutral-500 mx-auto flex items-center justify-center font-mono text-sm font-bold">
                  ()
                </div>
                <div className="font-semibold text-sm text-neutral-800">
                  Empty Sequence
                </div>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto leading-relaxed">
                  The XPath expression evaluated to an empty sequence (0 items), distinct from a node query with zero matches.
                </p>
              </div>
            ) : result?.success &&
              result.totalMatches === 0 &&
              result.primitiveValue === undefined && (
                <div className="bg-white p-6 rounded-xl border border-neutral-200/80 text-center space-y-2.5">
                  <div className="w-10 h-10 rounded-full bg-neutral-100 text-neutral-400 mx-auto flex items-center justify-center">
                    <Search className="h-5 w-5" />
                  </div>
                  <div className="font-semibold text-sm text-neutral-800">
                    No matching results found
                  </div>
                  <p className="text-xs text-neutral-500 max-w-sm mx-auto leading-relaxed">
                    {(result.namespacesDetected?.length ?? 0) > 0
                      ? 'Your XML uses namespaces. Check prefixes (or use dft: for default xmlns), or switch to namespace-agnostic form.'
                      : 'Check your tag names and spelling (XPath tags are case-sensitive, e.g. //TagName).'}
                  </p>
                  {(result.namespacesDetected?.length ?? 0) > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleConvertToNamespaceAgnostic}
                      className="text-xs mt-1"
                    >
                      <Wand2 className="h-3.5 w-3.5 mr-1.5 text-primary-600" />
                      Try Namespace-Agnostic Form
                    </Button>
                  )}
                </div>
              )}

            {/* Case 5: Initial / Cleared State */}
            {!result && (
              <div className="bg-white p-8 rounded-xl border border-dashed border-neutral-300 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-full bg-primary-50 text-primary-600 mx-auto flex items-center justify-center">
                  <Code2 className="h-5 w-5" />
                </div>
                <div className="font-semibold text-sm text-neutral-800">
                  Enter an XPath Expression
                </div>
                <p className="text-xs text-neutral-500 max-w-xs mx-auto">
                  Paste your XML on the left, enter an XPath query above, and click Evaluate.
                </p>
              </div>
            )}
          </div>
        ) : activeResultTab === 'raw-xml' ? (
          <div className="h-full min-h-0 flex flex-col">
            {xmlViewState.kind === 'nodes' ? (
              <div className="bg-white rounded-xl border border-neutral-200/90 overflow-hidden flex-1 min-h-0 flex flex-col">
                <div className="flex-1 min-h-0">
                  <CodeEditor
                    value={rawMatchedXml}
                    language="xml"
                    readOnly
                    height="100%"
                    minHeight="0px"
                  />
                </div>
              </div>
            ) : xmlViewState.kind === 'scalar' ? (
              <div className="bg-white p-6 rounded-xl border border-neutral-200/90 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
                  <FileCode className="h-5 w-5" />
                </div>
                <div className="font-semibold text-sm text-neutral-900">
                  XML Node Output Not Applicable
                </div>
                <p className="text-xs text-neutral-600 max-w-md mx-auto leading-relaxed">
                  This expression returned a scalar{' '}
                  <span className="font-semibold capitalize">{xmlViewState.scalarType}</span> value (
                  <code className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-900 font-mono">
                    {xmlViewState.scalarValue === '' ? '""' : xmlViewState.scalarValue}
                  </code>
                  ), not an XML node. XML serialization is only available when an XPath query selects XML nodes.
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setActiveResultTab('inspector')}
                    className="text-xs"
                  >
                    View in Results
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setActiveResultTab('json')}
                    className="text-xs"
                  >
                    View in JSON
                  </Button>
                </div>
              </div>
            ) : xmlViewState.kind === 'empty-sequence' ? (
              <div className="bg-white p-6 rounded-xl border border-neutral-200/90 text-center space-y-2">
                <div className="font-semibold text-sm text-neutral-800">
                  XML Node Output Not Applicable
                </div>
                <p className="text-xs text-neutral-500 max-w-md mx-auto leading-relaxed">
                  The expression <code className="font-mono">()</code> evaluated to an empty sequence (0 items), so there are no XML nodes to serialize.
                </p>
              </div>
            ) : !result ? (
              <div className="bg-white p-8 rounded-xl border border-neutral-200 text-center text-xs text-neutral-500">
                Ready to test. Paste XML on the left, enter an XPath expression, and click Evaluate to inspect XML output.
              </div>
            ) : (
              <div className="bg-white p-8 rounded-xl border border-neutral-200 text-center text-xs text-neutral-500">
                No XML nodes matched this query.
              </div>
            )}
          </div>
        ) : (
          <div className="h-full min-h-0 flex flex-col">
            {!result ? (
              <div className="bg-white p-8 rounded-xl border border-neutral-200 text-center text-xs text-neutral-500">
                Ready to test. Paste XML on the left, enter an XPath expression, and click Evaluate to inspect JSON output.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-neutral-200/90 overflow-hidden flex-1 min-h-0 flex flex-col">
                <div className="flex-1 min-h-0">
                  <CodeEditor
                    value={jsonMatchedData}
                    language="json"
                    readOnly
                    height="100%"
                    minHeight="0px"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Collapsible Technical Details (Progressive Disclosure for SAP Developers) */}
        {result && activeResultTab === 'inspector' && (
          <div className="rounded-xl border border-neutral-200/80 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTechnicalDetails((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50/70 transition-colors cursor-pointer"
              aria-expanded={showTechnicalDetails}
            >
              <span className="flex items-center gap-1.5">
                <ChevronRight
                  className={`h-3.5 w-3.5 text-neutral-400 transition-transform ${
                    showTechnicalDetails ? 'rotate-90 text-primary-600' : ''
                  }`}
                />
                <span>Technical Details</span>
              </span>
              <span className="text-[11px] text-neutral-400 font-normal">
                {showTechnicalDetails ? 'Hide' : 'Paths, types & metadata'}
              </span>
            </button>

            {showTechnicalDetails && (
              <div className="px-3.5 pb-3.5 pt-2.5 border-t border-neutral-100 bg-neutral-50/40 space-y-3 text-xs">
                {/* Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="bg-white px-2.5 py-1.5 rounded-lg border border-neutral-200/80">
                    <span className="text-[10px] text-neutral-400 block">Result Type</span>
                    <span className="font-semibold text-neutral-800">{resultTypeLabel}</span>
                  </div>
                  <div className="bg-white px-2.5 py-1.5 rounded-lg border border-neutral-200/80">
                    <span className="text-[10px] text-neutral-400 block">Engine</span>
                    <span className="font-semibold text-neutral-800 font-mono">
                      {result.engineUsed === 'xpath-1.0' ? 'XPath 1.0 (CPI)' : 'XPath 3.1'}
                    </span>
                  </div>
                  <div className="bg-white px-2.5 py-1.5 rounded-lg border border-neutral-200/80">
                    <span className="text-[10px] text-neutral-400 block">Time</span>
                    <span className="font-semibold text-neutral-800 font-mono inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-neutral-400" />
                      {result.executionTimeMs} ms
                    </span>
                  </div>
                  <div className="bg-white px-2.5 py-1.5 rounded-lg border border-neutral-200/80">
                    <span className="text-[10px] text-neutral-400 block">Namespaces</span>
                    <span className="font-semibold text-neutral-800">
                      {result.namespacesDetected?.length
                        ? `${result.namespacesDetected.length} detected`
                        : 'None'}
                    </span>
                  </div>
                </div>

                {/* Error Code Metadata (if failed) */}
                {result.error?.code && (
                  <div className="flex items-center gap-2 text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-red-200/80">
                    <span className="text-neutral-500">Error Code:</span>
                    <code className="font-mono font-semibold text-red-700">{result.error.code}</code>
                  </div>
                )}

                {/* Node Paths & Line Numbers */}
                {result.matches.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-semibold text-neutral-600 block">
                      Matched Node Paths ({result.matches.length})
                    </span>
                    <div className="space-y-1.5">
                      {result.matches.map((match) => (
                        <div
                          key={match.index}
                          className="bg-white px-2.5 py-2 rounded-lg border border-neutral-200/80 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-neutral-400">
                                #{match.index}
                              </span>
                              <Badge variant="neutral" size="sm" className="text-[10px] capitalize">
                                {match.nodeType}
                              </Badge>
                              <span className="font-mono font-medium text-neutral-800">
                                {match.name}
                              </span>
                            </div>
                            {match.line && (
                              <span className="font-mono text-neutral-400">Line {match.line}</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px]">
                            <code className="px-2 py-0.5 rounded bg-neutral-50 border border-neutral-200 text-primary-700 font-mono truncate flex-1">
                              {match.path}
                            </code>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                handleCopyText(match.path, `path-${match.index}`, 'Node XPath')
                              }
                              className="h-6 px-2 text-[11px] shrink-0"
                              title="Copy XPath to this node"
                            >
                              {copiedId === `path-${match.index}` ? (
                                <>
                                  <Check className="h-3 w-3 mr-1 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3 mr-1" />
                                  Copy Path
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Matching Results Footer Status */}
      <div className="px-4 py-2 h-9 shrink-0 bg-neutral-50/70 border-t border-neutral-200/70 text-xs text-neutral-500 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span>{engine === 'xpath-1.0' ? 'XPath 1.0 (CPI)' : 'XPath 3.1'}</span>
          {returnType !== 'auto' && (
            <>
              <span>•</span>
              <span className="capitalize">{returnType}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-emerald-700 font-medium">
          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
          <span>100% Client-Side</span>
        </div>
      </div>
    </Card>
  );

  return (
    <>
      <SEOHead
        title="Free XPath 3.1 & 1.0 Tester for SAP CPI & XML Online | ToolSAP"
        description="Evaluate XPath 3.1 and 1.0 expressions against XML payloads with full namespace support. Built for SAP Cloud Integration (CPI) Content-Based Routers and splitters — 100% in-browser."
        canonical="/tools/xpath-tester"
        keywords={[
          'xpath tester',
          'xpath evaluator',
          'test xpath online',
          'sap xpath tester',
          'sap cpi xpath tester',
          'xpath 3.1 online',
          'xpath 1.0 tester',
          'xpath namespace tester',
          'xpath tool sap',
          'toolsap',
        ]}
      />

      <ToolWorkspaceLayout
        toolName="XPath Tester"
        toolDescription="Test and evaluate XPath 3.1 & 1.0 queries against XML documents with full namespace support. Essential for debugging SAP Cloud Integration Content-Based Routers, Splitters, and Content Modifiers."
        badgeLabel="Privacy-First · 100% In-Browser"
        compactWorkspaceGap
        toolbarActions={
          <div className="w-full flex flex-col gap-2">
            {/* Clean Hero XPath Query Bar */}
            <div className="w-full bg-white p-2.5 rounded-xl border border-neutral-200/90 shadow-sm focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/15 transition-all flex flex-col lg:flex-row items-stretch lg:items-center gap-2">
              <div className="relative flex-1 flex items-center">
                <div className="absolute left-3 text-primary-600 pointer-events-none">
                  <Search className="h-4 w-4" />
                </div>
                <input
                  ref={xpathInputRef}
                  type="text"
                  value={xpathQuery}
                  onChange={(e) => setXpathQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleEvaluate();
                    }
                  }}
                  placeholder="Enter XPath expression (e.g. //Item, /Order/@id) and press Enter"
                  className="w-full pl-9 pr-8 py-1.5 text-sm font-mono text-neutral-900 bg-transparent placeholder:text-neutral-400 focus:outline-hidden"
                />
                {xpathQuery && (
                  <button
                    type="button"
                    onClick={() => setXpathQuery('')}
                    className="absolute right-2.5 text-neutral-400 hover:text-neutral-600 p-0.5"
                    title="Clear query"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-2 lg:pt-0 border-t lg:border-t-0 border-neutral-100">
                {/* Clean Engine Mode Selector */}
                <div className="flex items-center gap-0.5 bg-neutral-100 p-0.5 rounded-lg text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      setEngine('xpath-3.1');
                      handleEvaluate(xmlInput, xpathQuery, 'xpath-3.1');
                    }}
                    className={`px-2.5 py-1 rounded-md transition-all ${
                      engine === 'xpath-3.1'
                        ? 'bg-white text-neutral-900 font-semibold shadow-2xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                    title="Modern XPath 3.1 (recommended)"
                  >
                    XPath 3.1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEngine('xpath-1.0');
                      handleEvaluate(xmlInput, xpathQuery, 'xpath-1.0');
                    }}
                    className={`px-2.5 py-1 rounded-md transition-all ${
                      engine === 'xpath-1.0'
                        ? 'bg-white text-neutral-900 font-semibold shadow-2xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                    title="Strict XPath 1.0 (SAP CPI compatible)"
                  >
                    1.0 (CPI)
                  </button>
                </div>

                {/* Collapsible Advanced Options Button */}
                <button
                  type="button"
                  onClick={() => setShowQueryOptions((v) => !v)}
                  className={`p-2 rounded-lg border text-xs transition-colors ${
                    showQueryOptions || returnType !== 'auto'
                      ? 'bg-primary-50 border-primary-200 text-primary-700'
                      : 'bg-neutral-50 border-neutral-200/80 text-neutral-600 hover:bg-neutral-100'
                  }`}
                  title="Return type & advanced options"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </button>

                {/* Primary Evaluate Button */}
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleEvaluate()}
                  disabled={isEvaluating}
                  className="font-semibold px-4 h-8 shadow-xs"
                >
                  <Search className="h-3.5 w-3.5 mr-1.5" />
                  Evaluate
                </Button>
              </div>
            </div>

            {/* Collapsible Advanced Options (Return Type + Examples + Cheat Sheet) */}
            {showQueryOptions && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 bg-white rounded-lg border border-neutral-200/80 text-xs">
                <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
                  <label className="flex items-center gap-2 text-neutral-600 shrink-0">
                    <span className="font-medium">Return Type:</span>
                    <select
                      value={returnType}
                      onChange={(e) => {
                        const val = e.target.value as XPathReturnType;
                        setReturnType(val);
                        handleEvaluate(xmlInput, xpathQuery, engine, val);
                      }}
                      className="text-xs font-medium bg-neutral-50 border border-neutral-200 rounded-md px-2 py-1 text-neutral-800 focus:outline-none focus:ring-1 focus:ring-primary-500 cursor-pointer"
                    >
                      <option value="auto">Auto-Detect (Recommended)</option>
                      <option value="nodes">Nodeset</option>
                      <option value="string">String</option>
                      <option value="number">Number</option>
                      <option value="boolean">Boolean</option>
                    </select>
                  </label>

                  {activePreset.queries && activePreset.queries.length > 0 && (
                    <>
                      <span className="hidden lg:block h-4 w-px bg-neutral-200 shrink-0" />
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="text-neutral-500 text-[11px] font-medium">Examples:</span>
                        {activePreset.queries.map((q, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setXpathQuery(q.xpath);
                              handleEvaluate(xmlInput, q.xpath);
                            }}
                            className={`px-2 py-0.5 rounded-full border transition-all text-[11px] ${
                              xpathQuery === q.xpath
                                ? 'bg-primary-50 border-primary-300 text-primary-800 font-semibold'
                                : 'bg-neutral-50/70 border-neutral-200/90 text-neutral-600 hover:border-primary-300 hover:text-primary-700'
                            }`}
                            title={`${q.xpath}${q.description ? ` — ${q.description}` : ''}`}
                          >
                            {q.name}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowCheatSheet(true)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary-700 hover:text-primary-800 transition-colors shrink-0 ml-auto"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>XPath Cheat Sheet</span>
                </button>
              </div>
            )}
          </div>
        }
        leftPane={leftPaneContent}
        rightPane={rightPaneContent}
        infoSection={
          <div className="mt-8 space-y-6">
            {/* 3 High-Value SAP CPI Educational Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="p-5 border-neutral-200/80 bg-white space-y-3">
                <div className="w-9 h-9 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center font-bold">
                  <SlidersHorizontal className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-neutral-900">
                  SAP CPI Content-Based Router
                </h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  In SAP Cloud Integration, router conditions execute in <strong>XPath 1.0</strong>. Use
                  expressions like <code className="bg-neutral-100 px-1 py-0.5 rounded text-primary-700">/Order/Type = 'EXP'</code> or{' '}
                  <code className="bg-neutral-100 px-1 py-0.5 rounded text-primary-700">count(//Item) &gt; 0</code>.
                  Select the <strong>XPath 1.0 (CPI)</strong> engine mode to ensure full compatibility.
                </p>
              </Card>

              <Card className="p-5 border-neutral-200/80 bg-white space-y-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Layers className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-neutral-900">
                  Default Namespace (<code className="text-xs">xmlns="..."</code>) Trap
                </h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  In standard XPath 1.0, unprefixed queries like <code className="bg-neutral-100 px-1 py-0.5 rounded">/root/item</code> only match elements in <em>no namespace</em>.
                  If your XML has a default namespace, use ToolSAP's automatically registered <code className="bg-neutral-100 px-1 py-0.5 rounded text-primary-700">dft:</code> prefix
                  (e.g., <code className="bg-neutral-100 px-1 py-0.5 rounded text-primary-700">//dft:item</code>) or the namespace-agnostic syntax.
                </p>
              </Card>

              <Card className="p-5 border-neutral-200/80 bg-white space-y-3">
                <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                  <Wand2 className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-neutral-900">
                  Namespace-Agnostic Syntax
                </h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  When dealing with heterogeneous partner payloads where prefixes vary, use{' '}
                  <code className="bg-neutral-100 px-1 py-0.5 rounded text-primary-700">/*[local-name()='Order']</code>.
                  Click the <strong>Namespace-Agnostic</strong> button to automatically convert any query into this universal format.
                </p>
              </Card>
            </div>

            {/* 3-Step How-To Guide */}
            <div className="pt-6 border-t border-neutral-200/80">
              <div className="max-w-3xl mb-6">
                <Badge variant="neutral" size="sm" className="mb-2">
                  Step-by-Step Guide
                </Badge>
                <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
                  How to Test XPath Expressions Online in 3 Steps
                </h2>
                <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">
                  Debug SAP Cloud Integration routing conditions, splitter paths, and XML node extractions with zero server uploads.
                </p>
              </div>

              <div className="grid md:grid-cols-3 gap-6">
                <div className="p-5 rounded-xl bg-white border border-neutral-200 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-primary-50 text-primary-600 font-bold text-sm flex items-center justify-center mb-3">
                    1
                  </div>
                  <h3 className="text-sm font-semibold text-neutral-900 mb-1">Load XML or Pick a Preset</h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Choose a built-in SAP Purchase Order IDoc or SOAP payload, paste your XML, or upload an <code className="bg-neutral-100 px-1 py-0.5 rounded text-primary-700">.xml</code> file up to 5 MB.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white border border-neutral-200 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 font-bold text-sm flex items-center justify-center mb-3">
                    2
                  </div>
                  <h3 className="text-sm font-semibold text-neutral-900 mb-1">Choose XPath 1.0 or 3.1 &amp; Run</h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Type your expression in the query bar, toggle between <strong>XPath 3.1</strong> or <strong>XPath 1.0 (CPI)</strong>, and press Enter or click <strong>Evaluate</strong>.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white border border-neutral-200 shadow-2xs">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 font-bold text-sm flex items-center justify-center mb-3">
                    3
                  </div>
                  <h3 className="text-sm font-semibold text-neutral-900 mb-1">Inspect XML, JSON &amp; Namespaces</h3>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    Review matched nodes in the visual Inspector, copy Raw XML or JSON output, and auto-resolve default <code className="bg-neutral-100 px-1 py-0.5 rounded text-primary-700">xmlns</code> prefixes.
                  </p>
                </div>
              </div>
            </div>

            {/* Frequently Asked Questions */}
            <div className="pt-6 border-t border-neutral-200/80">
              <div className="max-w-3xl mb-6">
                <Badge variant="neutral" size="sm" className="mb-2">
                  Frequently Asked Questions
                </Badge>
                <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
                  SAP &amp; XPath Tester FAQs
                </h2>
                <p className="mt-1.5 text-sm text-neutral-600 leading-relaxed">
                  Common questions about XPath 1.0 vs 3.1 in SAP CPI, namespace prefixes, and client-side privacy.
                </p>
              </div>

              <div className="space-y-3">
                {XPATH_TESTER_FAQS.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-neutral-200 bg-white shadow-2xs overflow-hidden transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full py-4 px-5 text-left flex items-center justify-between gap-4 font-semibold text-sm text-neutral-900 hover:text-primary-600 transition-colors cursor-pointer"
                        aria-expanded={isOpen}
                      >
                        <span>{faq.question}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-primary-600' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-5 pb-5 text-xs text-neutral-600 leading-relaxed border-t border-neutral-100 pt-3 animate-fade-in">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cross-Links to Companion Tools */}
            <div className="p-6 rounded-xl bg-neutral-50 border border-neutral-200/90 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-neutral-900">Explore More Free SAP &amp; XML Developer Tools</h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Format payloads, validate XSD schemas, generate XSLT mappings, or test CPI Groovy scripts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/tools/xml-formatter">
                  <Button variant="secondary" size="sm">
                    XML Formatter
                  </Button>
                </Link>
                <Link to="/tools/xml-validator">
                  <Button variant="secondary" size="sm">
                    XML Validator
                  </Button>
                </Link>
                <Link to="/tools/xslt-generator">
                  <Button variant="secondary" size="sm">
                    XSLT Generator
                  </Button>
                </Link>
                <Link to="/tools">
                  <Button variant="primary" size="sm">
                    All Tools
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        }
      />

      {/* ─────────────────────────────────────────────────────────────────────── */}
      {/* Slide-over / Modal: Comprehensive XPath Functions & Syntax Cheat Sheet */}
      {/* ─────────────────────────────────────────────────────────────────────── */}
      {showCheatSheet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-neutral-200 w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in-50 zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-primary-100 text-primary-700">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-900">
                    XPath Functions & Syntax Cheat Sheet
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Click any snippet to insert directly into your current XPath query.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCheatSheet(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200/60"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Search & Filter Tabs */}
            <div className="p-4 bg-white border-b border-neutral-100 flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="h-4 w-4 absolute left-3 top-2.5 text-neutral-400" />
                <input
                  type="text"
                  value={cheatSheetSearch}
                  onChange={(e) => setCheatSheetSearch(e.target.value)}
                  placeholder="Search functions (e.g. contains, count, local-name, cpi)..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-neutral-50 border border-neutral-200 rounded-lg focus:outline-hidden focus:border-primary-500"
                />
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                {XPATH_REFERENCE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setCheatSheetCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      cheatSheetCategory === cat.id
                        ? 'bg-primary-600 text-white shadow-2xs'
                        : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200/80'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Modal Content List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {filteredCheatSheetItems.length > 0 ? (
                filteredCheatSheetItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-neutral-200/90 bg-white hover:border-primary-300 hover:shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-neutral-900">{item.name}</span>
                        <code className="text-xs px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-mono">
                          {item.signature}
                        </code>
                        <Badge variant="neutral" size="sm" className="text-[10px]">
                          XPath {item.xpathVersion}
                        </Badge>
                      </div>
                      <p className="text-xs text-neutral-600 leading-relaxed">
                        {item.description}
                      </p>
                      {item.cpiTip && (
                        <div className="text-[11px] font-medium text-emerald-800 bg-emerald-50 px-2 py-1 rounded inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
                          <span>SAP CPI Tip: {item.cpiTip}</span>
                        </div>
                      )}
                      <div className="text-[11px] text-neutral-500 flex items-center gap-1 font-mono">
                        <span className="text-neutral-400">Example:</span>
                        <code>{item.example}</code>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleInsertSnippet(item.example)}
                        className="text-xs h-8 px-3 font-semibold"
                      >
                        Apply Example
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-neutral-500 text-xs">
                  No matching functions found for "{cheatSheetSearch}".
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-neutral-50 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500">
              <span>{filteredCheatSheetItems.length} items available</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowCheatSheet(false)}
                className="text-xs"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
