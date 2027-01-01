import { useState, useCallback, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileOutput,
  Copy,
  Download,
  Upload,
  Trash2,
  Sparkles,
  Check,
  AlertCircle,
  AlertTriangle,
  Info,
  CheckCircle2,
  FileCode,
  Shield,
  ShieldCheck,
  Layers,
  ClipboardPaste,
  HelpCircle,
  Code2,
  ChevronDown,
  Database,
  Globe,
  Settings2,
} from 'lucide-react';
import { SEOHead } from '@/components/common/SEOHead';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { useToastContext } from '@/components/ui/Toast';
import { ToolWorkspaceLayout } from '@/components/tools/ToolWorkspaceLayout';
import { CodeEditor } from '@/components/tools/CodeEditor';
import {
  generateXsdFromXml,
  SAMPLE_SAP_PURCHASE_ORDER_XML,
  type XsdGenerationMetrics,
  type XsdGeneratorOptions,
  type XsdGenerationResult,
  type XsdAdvisory,
} from '@/utils/xml/xmlToXsdGenerator';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_UPLOAD_EXTENSIONS = /\.(xml|xsd|wsdl|txt|soap|idoc|svg)$/i;

export const XML_TO_XSD_FAQS = [
  {
    question: 'How do I convert XML to an XSD schema online for free?',
    answer:
      'Paste your XML document into the left XML Input editor or upload an .xml file up to 5 MB, then click "Generate XSD". This free online XML to XSD converter instantly infers element hierarchies, attributes, namespaces, and data types to transform your XML into a valid W3C XSD 1.0 schema ready to copy or download without registration.',
  },
  {
    question: 'Can I transform XML with namespaces, attributes, or SAP IDocs without uploading files?',
    answer:
      'Yes. ToolSAP is a 100% browser-based XML to XSD converter and schema generator. Your XML payloads — including SAP IDocs, SOAP envelopes, cXML, UBL, and multi-namespace documents — stay completely local in your browser and are never uploaded to any server.',
  },
  {
    question: 'Does this XML to XSD generator preserve leading zeros like 00123 or PO numbers?',
    answer:
      'Yes. ToolSAP uses safe conservative type inference. Values with significant leading zeros (such as SAP Purchase Order numbers, material codes, or vendor IDs like 0000100234) remain xs:string instead of being wrongly converted to xs:integer.',
  },
  {
    question: 'How does sibling union merging work for repeating XML elements?',
    answer:
      'When your XML contains repeating elements (like line items) where one item includes optional fields missing from another, ToolSAP merges all observed child elements and attributes into one unified complexType with minOccurs="0" and maxOccurs="unbounded".',
  },
  {
    question: 'Can I import the generated .xsd file directly into SAP Cloud Integration (CPI)?',
    answer:
      'Yes. The output adheres strictly to W3C XSD 1.0, making it ready to upload under Resources → Schemas in SAP Integration Suite / Cloud Integration (CPI) for Message Mappings, XML Validator steps, and SOAP/OData interfaces.',
  },
  {
    question: 'Is my XML payload secure and private during XSD generation?',
    answer:
      'Yes, 100% private. Schema inference and XSD validation execute completely client-side inside your web browser. Confidential ERP payloads, business partner details, and proprietary XML structures are never sent to any external server.',
  },
  {
    question: 'How can I test or validate XML payloads against the generated XSD schema?',
    answer:
      'After generating and copying your XSD schema, open ToolSAP’s companion XML Validator tool, switch to "XSD Schema Validation" mode, and test any incoming or outgoing XML payload against your new schema.',
  },
];

export function XmlToXsdPage() {
  const { addToast } = useToastContext();
  const navigate = useNavigate();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  // Input & Output states
  const [inputXml, setInputXml] = useState('');
  const [outputXsd, setOutputXsd] = useState('');
  const [schemaSet, setSchemaSet] = useState<NonNullable<XsdGenerationResult['schemaSet']>>({});
  const [activeSchemaTab, setActiveSchemaTab] = useState<string>('main');
  const [advisories, setAdvisories] = useState<XsdAdvisory[]>([]);
  const [activeFileName, setActiveFileName] = useState<string | null>(null);

  // Generator engineering options & drawer states (clean & collapsed by default)
  const [showOptions, setShowOptions] = useState(false);
  const [showAdvisories, setShowAdvisories] = useState(false);
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [designPattern, setDesignPattern] = useState<NonNullable<XsdGeneratorOptions['designPattern']>>('russian-doll');
  const [schemaPrefixOpt, setSchemaPrefixOpt] = useState<'xs' | 'xsd'>('xs');
  const [emptyStrategy, setEmptyStrategy] = useState<NonNullable<XsdGeneratorOptions['emptyElementStrategy']>>('string-fallback');

  // Processing & Diagnostic states
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<{
    message: string;
    line?: number;
    column?: number;
    snippet?: string;
    code?: string;
    suggestion?: string;
  } | null>(null);
  const [metrics, setMetrics] = useState<XsdGenerationMetrics | null>(null);
  const [copied, setCopied] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const companionSchemas = Object.values(schemaSet);
  const displayedXsd =
    activeSchemaTab === 'main'
      ? outputXsd
      : schemaSet[activeSchemaTab]?.xsd || outputXsd;
  const activeTabFilename =
    activeSchemaTab === 'main'
      ? `${activeFileName ? activeFileName.replace(/\.[^/.]+$/, '') : 'schema'}.xsd`
      : schemaSet[activeSchemaTab]?.filename || 'companion.xsd';

  // Derived input metrics
  const inputLineCount = inputXml ? inputXml.split('\n').length : 0;
  const inputSizeBytes = new Blob([inputXml]).size;

  // Expose automated test runner in browser window strictly in development
  useEffect(() => {
    if (typeof window !== 'undefined' && import.meta.env.DEV) {
      import('@/utils/xml/xmlToXsdGenerator.testSuite').then((mod) => {
        (window as unknown as { __runXmlToXsdTestSuite?: () => unknown }).__runXmlToXsdTestSuite =
          mod.runXmlToXsdTestSuite;
      });
    }
  }, []);

  // Generate XSD Schema strictly from current editor contents
  const handleGenerate = useCallback(
    async (
      customInput?: string,
      overrideOpts?: Partial<Pick<XsdGeneratorOptions, 'designPattern' | 'schemaPrefix' | 'emptyElementStrategy'>>
    ) => {
      const xmlToProcess = customInput !== undefined ? customInput : inputXml;

      if (!xmlToProcess.trim()) {
        setError({
          message: 'Please paste or upload an XML document to generate schema.',
          suggestion: 'Input cannot be empty. Paste XML or click "Sample" to test.',
        });
        setOutputXsd('');
        setSchemaSet({});
        setActiveSchemaTab('main');
        setAdvisories([]);
        setShowAdvisories(false);
        setShowTechDetails(false);
        setMetrics(null);
        return;
      }

      if (new Blob([xmlToProcess]).size > MAX_FILE_SIZE_BYTES) {
        setError({
          message: 'XML payload exceeds the 5 MB browser processing limit.',
          suggestion: 'Trim repetitive line items to a representative sample under 5 MB.',
        });
        setOutputXsd('');
        setSchemaSet({});
        setAdvisories([]);
        setShowAdvisories(false);
        setShowTechDetails(false);
        setMetrics(null);
        return;
      }

      setIsGenerating(true);
      setError(null);

      try {
        const result = await generateXsdFromXml(xmlToProcess, {
          designPattern: overrideOpts?.designPattern ?? designPattern,
          schemaPrefix: overrideOpts?.schemaPrefix ?? schemaPrefixOpt,
          emptyElementStrategy: overrideOpts?.emptyElementStrategy ?? emptyStrategy,
        });

        if (result.success) {
          const nextAdvisories = result.advisories || [];
          setOutputXsd(result.xsd);
          setSchemaSet(result.schemaSet || {});
          setActiveSchemaTab('main');
          setAdvisories(nextAdvisories);
          setShowAdvisories(false);
          setShowTechDetails(false);
          setMetrics(result.metrics || null);
          setError(null);
          const extraCount = Object.keys(result.schemaSet || {}).length;
          addToast({
            type: 'success',
            title: 'XSD Generated Successfully',
            description: `XML structure analyzed and validated${extraCount > 0 ? ` (+${extraCount} companion schema${extraCount > 1 ? 's' : ''})` : ''} in ${result.metrics?.executionTimeMs || 0} ms.`,
          });
        } else {
          setOutputXsd('');
          setSchemaSet({});
          setActiveSchemaTab('main');
          setAdvisories([]);
          setShowAdvisories(false);
          setShowTechDetails(false);
          setMetrics(null);
          setError({
            message: result.error?.message || 'Failed to generate schema.',
            line: result.error?.line,
            column: result.error?.column,
            snippet: result.error?.snippet,
            code: result.error?.code,
            suggestion: result.error?.suggestion,
          });
          addToast({
            type: 'error',
            title: 'Generation Failed',
            description: result.error?.message || 'Check XML syntax errors.',
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unexpected generation error.';
        setError({
          message: msg,
          suggestion: 'Ensure the XML document is well-formed.',
        });
        setOutputXsd('');
        setSchemaSet({});
        setAdvisories([]);
        setShowAdvisories(false);
        setShowTechDetails(false);
        setMetrics(null);
      } finally {
        setIsGenerating(false);
      }
    },
    [inputXml, designPattern, schemaPrefixOpt, emptyStrategy, addToast]
  );

  // Handle File Upload
  const handleFileUpload = useCallback(
    (file: File) => {
      if (file.name && !ALLOWED_UPLOAD_EXTENSIONS.test(file.name)) {
        addToast({
          type: 'error',
          title: 'Unsupported File Type',
          description: 'Please upload an .xml, .wsdl, .xsd, .soap, .idoc, or .txt file.',
        });
        return;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        addToast({
          type: 'error',
          title: 'File Too Large',
          description: `File size exceeds maximum allowed 5 MB (${(file.size / 1024 / 1024).toFixed(1)} MB).`,
        });
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const text = (e.target?.result as string) || '';
        if (text.slice(0, 4096).includes('\u0000')) {
          addToast({
            type: 'error',
            title: 'Invalid File Content',
            description: 'Uploaded file appears to be binary rather than UTF-8 XML text.',
          });
          return;
        }
        setInputXml(text);
        setActiveFileName(file.name);
        setError(null);
        setOutputXsd('');
        setSchemaSet({});
        setActiveSchemaTab('main');
        setAdvisories([]);
        setShowAdvisories(false);
        setShowTechDetails(false);
        setMetrics(null);
        addToast({
          type: 'info',
          title: 'File Loaded',
          description: `Loaded ${file.name} (${(file.size / 1024).toFixed(1)} KB). Click "Generate XSD" to create schema.`,
        });
      };
      reader.onerror = () => {
        addToast({
          type: 'error',
          title: 'Read Error',
          description: `Failed to read file: ${file.name}`,
        });
      };
      reader.readAsText(file);
    },
    [addToast]
  );

  // Handle Drag & Drop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  // Paste from clipboard
  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setInputXml(text);
        setActiveFileName(null);
        setError(null);
        addToast({
          type: 'info',
          title: 'Pasted from Clipboard',
          description: `Pasted ${text.split('\n').length} lines of XML.`,
        });
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Clipboard Permission',
        description: 'Unable to access clipboard. Please use Ctrl+V or Cmd+V directly in the editor.',
      });
    }
  }, [addToast]);

  // Load SAP Sample XML
  const handleLoadSample = useCallback(() => {
    setInputXml(SAMPLE_SAP_PURCHASE_ORDER_XML);
    setActiveFileName('sample-purchase-order.xml');
    setError(null);
    setOutputXsd('');
    setSchemaSet({});
    setActiveSchemaTab('main');
    setAdvisories([]);
    setShowAdvisories(false);
    setShowTechDetails(false);
    setMetrics(null);
    addToast({
      type: 'info',
      title: 'SAP Sample Loaded',
      description: 'Loaded sample SAP Purchase Order XML with namespaces and items.',
    });
  }, [addToast]);

  // Clear Editor
  const handleClear = useCallback(() => {
    setInputXml('');
    setOutputXsd('');
    setSchemaSet({});
    setActiveSchemaTab('main');
    setAdvisories([]);
    setShowAdvisories(false);
    setShowTechDetails(false);
    setActiveFileName(null);
    setError(null);
    setMetrics(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  // Copy Generated XSD (active tab)
  const handleCopyXsd = useCallback(async () => {
    if (!displayedXsd) return;
    try {
      await navigator.clipboard.writeText(displayedXsd);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      addToast({
        type: 'success',
        title: 'Copied to Clipboard',
        description: `Copied ${activeTabFilename} to clipboard.`,
      });
    } catch {
      addToast({
        type: 'error',
        title: 'Copy Failed',
        description: 'Could not copy schema to clipboard.',
      });
    }
  }, [displayedXsd, activeTabFilename, addToast]);

  const triggerDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download Generated XSD (or active tab)
  const handleDownloadXsd = useCallback(() => {
    if (!displayedXsd) return;
    triggerDownload(activeTabFilename, displayedXsd);
    addToast({
      type: 'success',
      title: 'Download Started',
      description: `Downloaded ${activeTabFilename}`,
    });
  }, [displayedXsd, activeTabFilename, addToast]);

  // Download Main + All Companion Schemas when multi-namespace
  const handleDownloadAllSchemas = useCallback(() => {
    if (!outputXsd) return;
    const mainName = `${activeFileName ? activeFileName.replace(/\.[^/.]+$/, '') : 'schema'}.xsd`;
    triggerDownload(mainName, outputXsd);
    companionSchemas.forEach((comp, idx) => {
      setTimeout(() => triggerDownload(comp.filename, comp.xsd), (idx + 1) * 150);
    });
    addToast({
      type: 'success',
      title: 'Downloading Schema Set',
      description: `Downloading ${1 + companionSchemas.length} XSD files (main + companion imports).`,
    });
  }, [outputXsd, activeFileName, companionSchemas, addToast]);

  // 1-Click Send to XML Validator (includes companion schemas if multi-namespace)
  const handleVerifyInValidator = useCallback(() => {
    if (!outputXsd) return;
    navigate('/tools/xml-validator', {
      state: { xml: inputXml, xsd: outputXsd, additionalSchemas: schemaSet, mode: 'xsd' as const },
    });
  }, [inputXml, outputXsd, schemaSet, navigate]);

  // Render Left Pane (XML Input)
  const leftPane = (
    <div
      className={`flex flex-col h-[580px] lg:h-[620px] ${isDragging ? 'ring-2 ring-primary-500 rounded-xl bg-primary-50/20' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => {
          if (e.target.files?.[0]) handleFileUpload(e.target.files[0]);
        }}
        accept=".xml,.txt,.wsdl,.xsd,.svg"
        className="hidden"
        id="xml-file-upload-input"
      />

      <Card padding="none" className="flex flex-col h-full overflow-hidden border-neutral-200 shadow-xs">
        {/* Input Header Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-neutral-200/80 bg-neutral-50/70 shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
              <FileCode className="h-4 w-4 text-primary-600" />
              <span>XML Input</span>
            </div>
            {activeFileName && (
              <span className="text-[11px] font-mono text-neutral-500 bg-neutral-200/60 px-1.5 py-0.5 rounded truncate max-w-[150px]">
                {activeFileName}
              </span>
            )}
            {inputLineCount > 0 && (
              <span className="text-[11px] font-mono text-neutral-400">
                {inputLineCount} lines · {(inputSizeBytes / 1024).toFixed(1)} KB
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={handlePasteFromClipboard}
              title="Paste from clipboard"
              className="h-7 px-2 text-xs"
            >
              <ClipboardPaste className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden sm:inline">Paste</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              title="Upload XML file"
              className="h-7 px-2 text-xs"
            >
              <Upload className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden sm:inline">Upload</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLoadSample}
              title="Load realistic SAP Purchase Order XML sample"
              className="h-7 px-2 text-xs text-primary-700 bg-primary-50/50 hover:bg-primary-50 border-primary-200/80"
            >
              <Sparkles className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden sm:inline">Sample</span>
            </Button>
            {inputXml && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                title="Clear input"
                className="h-7 px-2 text-xs text-neutral-500 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        {/* Validation Error Feedback */}
        {error && (
          <div className="m-3 p-3.5 bg-rose-50/90 border border-rose-200/90 rounded-xl text-rose-900 text-xs shadow-2xs animate-fade-in shrink-0">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-rose-950">XML Validation Error</span>
                  {error.line !== undefined && (
                    <Badge variant="error" size="sm" className="font-mono">
                      Line {error.line}
                      {error.column ? `, Col ${error.column}` : ''}
                    </Badge>
                  )}
                </div>
                <p className="text-rose-800 leading-relaxed">{error.message}</p>
                {error.snippet && (
                  <pre className="mt-2 p-2 bg-white/90 border border-rose-200 rounded-md font-mono text-[11px] text-rose-900 overflow-x-auto">
                    {error.snippet}
                  </pre>
                )}
                {error.suggestion && (
                  <p className="text-[11px] text-rose-700 font-medium pt-1">
                    💡 Tip: {error.suggestion}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Code Editor */}
        <div className="flex-1 min-h-0 relative flex flex-col overflow-hidden">
          <CodeEditor
            value={inputXml}
            onChange={(val) => {
              setInputXml(val);
              if (error) setError(null);
            }}
            placeholder="Paste your XML sample here, upload an XML file, or click 'Sample' above..."
            hasError={!!error}
            height="100%"
            minHeight="100%"
          />
        </div>

        {/* Input Information Footer */}
        <div className="px-4 py-2.5 bg-neutral-50/70 border-t border-neutral-200/80 flex items-center justify-between text-[11px] text-neutral-500 shrink-0">
          <span className="truncate max-w-[280px] sm:max-w-none">
            Supports XML payloads, SOAP envelopes & SAP IDocs · Max 5 MB
          </span>
          <span className="font-mono shrink-0">
            {inputLineCount} lines · {(inputSizeBytes / 1024).toFixed(1)} KB
          </span>
        </div>
      </Card>
    </div>
  );

  // Render Right Pane (XSD Output)
  const rightPane = (
    <div className="flex flex-col h-[580px] lg:h-[620px]">
      <Card padding="none" className="flex flex-col h-full overflow-hidden border-neutral-200 shadow-xs">
        {/* Output Header Toolbar with Prominent Generate XSD Action */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-neutral-200/80 bg-neutral-50/70 shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-800">
              <FileOutput className="h-4 w-4 text-emerald-600" />
              <span>Generated XSD Schema</span>
            </div>
            {outputXsd ? (
              <Badge variant="success" size="sm">
                <Check className="h-3 w-3 mr-0.5 text-emerald-600" />
                Valid XSD 1.0
              </Badge>
            ) : (
              <span className="text-[11px] text-neutral-400 font-mono">
                Awaiting Generation
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleGenerate()}
              disabled={isGenerating || !inputXml.trim()}
              className="h-7 px-3 text-xs font-semibold shadow-xs"
              id="generate-xsd-btn"
            >
              {isGenerating ? (
                <>
                  <span className="inline-block h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-1.5" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 mr-1" />
                  Generate XSD
                </>
              )}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleCopyXsd}
              disabled={!outputXsd}
              title="Copy XSD to clipboard"
              className="h-7 px-2 text-xs"
              id="copy-xsd-btn"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 sm:mr-1" />
                  <span className="hidden sm:inline">Copy</span>
                </>
              )}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadXsd}
              disabled={!outputXsd}
              title={`Download ${activeTabFilename}`}
              className="h-7 px-2 text-xs"
              id="download-xsd-btn"
            >
              <Download className="h-3.5 w-3.5 sm:mr-1" />
              <span className="hidden sm:inline">Download</span>
            </Button>
            {companionSchemas.length > 0 && outputXsd && (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleDownloadAllSchemas}
                title="Download main schema and all imported companion XSD files"
                className="h-7 px-2 text-xs text-primary-700 border-primary-200/80 bg-primary-50/40"
                id="download-all-xsd-btn"
              >
                <Download className="h-3.5 w-3.5 sm:mr-1" />
                <span className="hidden sm:inline">All ({1 + companionSchemas.length})</span>
              </Button>
            )}
            {outputXsd && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleVerifyInValidator}
                title="Test XML against this XSD in XML Validator"
                className="h-7 px-2 text-xs text-emerald-700 hover:bg-emerald-50"
                id="verify-in-validator-btn"
              >
                <ShieldCheck className="h-3.5 w-3.5 sm:mr-1" />
                <span className="hidden sm:inline">Verify</span>
              </Button>
            )}
            <Button
              variant={showOptions ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setShowOptions((v) => !v)}
              title="Toggle XSD design & prefix options"
              className="h-7 px-2 text-xs text-neutral-600"
              id="toggle-xsd-options-btn"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Collapsible Schema Generation Options Bar */}
        {showOptions && (
          <div className="flex flex-wrap items-center gap-3 px-4 py-2 bg-white border-b border-neutral-200/70 text-[11px] text-neutral-600 shrink-0">
            <label className="flex items-center gap-1.5">
              <span className="font-medium text-neutral-500">Design:</span>
              <select
                value={designPattern}
                onChange={(e) => {
                  const next = e.target.value as 'russian-doll' | 'venetian-blind';
                  setDesignPattern(next);
                  if (outputXsd && inputXml.trim()) handleGenerate(inputXml, { designPattern: next });
                }}
                aria-label="XSD Design Pattern"
                className="bg-neutral-50 border border-neutral-200 rounded px-1.5 py-0.5 text-[11px] text-neutral-800 focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                <option value="russian-doll">Russian Doll (Inline)</option>
                <option value="venetian-blind">Venetian Blind (SAP Named Types)</option>
              </select>
            </label>

            <label className="flex items-center gap-1.5">
              <span className="font-medium text-neutral-500">Prefix:</span>
              <select
                value={schemaPrefixOpt}
                onChange={(e) => {
                  const next = e.target.value as 'xs' | 'xsd';
                  setSchemaPrefixOpt(next);
                  if (outputXsd && inputXml.trim()) handleGenerate(inputXml, { schemaPrefix: next });
                }}
                aria-label="XSD Namespace Prefix"
                className="bg-neutral-50 border border-neutral-200 rounded px-1.5 py-0.5 font-mono text-[11px] text-neutral-800 focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                <option value="xs">xs:</option>
                <option value="xsd">xsd:</option>
              </select>
            </label>

            <label className="flex items-center gap-1.5">
              <span className="font-medium text-neutral-500">Empty Tags:</span>
              <select
                value={emptyStrategy}
                onChange={(e) => {
                  const next = e.target.value as 'string-fallback' | 'nillable';
                  setEmptyStrategy(next);
                  if (outputXsd && inputXml.trim()) handleGenerate(inputXml, { emptyElementStrategy: next });
                }}
                aria-label="Empty Element Strategy"
                className="bg-neutral-50 border border-neutral-200 rounded px-1.5 py-0.5 text-[11px] text-neutral-800 focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                <option value="string-fallback">Widen to String (Safe)</option>
                <option value="nillable">Keep Type + nillable=&quot;true&quot; (Needs xsi:nil)</option>
              </select>
            </label>
          </div>
        )}

        {/* Multi-Namespace Companion Schema Tabs */}
        {companionSchemas.length > 0 && outputXsd && (
          <div className="flex items-center gap-1.5 px-4 py-1.5 bg-neutral-50/90 border-b border-neutral-200/80 overflow-x-auto shrink-0">
            <span className="text-[11px] font-medium text-neutral-500 mr-1 shrink-0">Schema Files:</span>
            <button
              type="button"
              onClick={() => setActiveSchemaTab('main')}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors shrink-0 ${
                activeSchemaTab === 'main'
                  ? 'bg-primary-600 text-white font-semibold'
                  : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-100'
              }`}
            >
              main.xsd
            </button>
            {companionSchemas.map((comp) => (
              <button
                key={comp.targetNamespace}
                type="button"
                onClick={() => setActiveSchemaTab(comp.targetNamespace)}
                title={`Target Namespace: ${comp.targetNamespace}`}
                className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors shrink-0 ${
                  activeSchemaTab === comp.targetNamespace
                    ? 'bg-primary-600 text-white font-semibold'
                    : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-100'
                }`}
              >
                {comp.filename}
              </button>
            ))}
          </div>
        )}

        {/* Severity-Classified Design Notes & Warnings Bar */}
        {outputXsd && (() => {
          const warningItems = advisories.filter((a) => a.severity === 'warning');
          const infoItems = advisories.filter((a) => a.severity === 'info');
          const hasWarnings = warningItems.length > 0;
          const totalCount = advisories.length;

          if (totalCount === 0) {
            return (
              <div className="px-4 py-1.5 bg-emerald-50/70 border-b border-emerald-200/70 text-[11px] text-emerald-900 flex items-center gap-1.5 shrink-0">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span className="font-medium">XSD Generated Successfully</span>
                <span className="text-emerald-700 hidden sm:inline">
                  — Validated against your XML with no warnings or special caveats.
                </span>
              </div>
            );
          }

          return (
            <div
              className={`border-b text-[11px] shrink-0 ${
                hasWarnings
                  ? 'bg-amber-50/90 border-amber-200/80 text-amber-950'
                  : 'bg-sky-50/80 border-sky-200/80 text-sky-950'
              }`}
            >
              <button
                type="button"
                onClick={() => setShowAdvisories((v) => !v)}
                className={`w-full px-4 py-1.5 flex items-center justify-between gap-2 text-left transition-colors ${
                  hasWarnings ? 'hover:bg-amber-100/50' : 'hover:bg-sky-100/50'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  {hasWarnings ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  ) : (
                    <Info className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                  )}
                  <span className="font-semibold shrink-0">
                    {hasWarnings
                      ? `${warningItems.length} ${warningItems.length === 1 ? 'Warning' : 'Warnings'}${
                          infoItems.length > 0
                            ? ` · ${infoItems.length} Design Note${infoItems.length > 1 ? 's' : ''}`
                            : ''
                        }`
                      : `XSD Generated Successfully · ${infoItems.length} Schema Design ${
                          infoItems.length === 1 ? 'Note' : 'Notes'
                        }`}
                  </span>
                  {!showAdvisories && (
                    <span
                      className={`truncate hidden sm:inline ${
                        hasWarnings ? 'text-amber-800' : 'text-sky-700'
                      }`}
                    >
                      — {(hasWarnings ? warningItems[0] : infoItems[0])?.title}
                    </span>
                  )}
                </span>
                <span
                  className={`flex items-center gap-1 font-medium shrink-0 ${
                    hasWarnings ? 'text-amber-800' : 'text-sky-700'
                  }`}
                >
                  <span>{showAdvisories ? 'Hide' : 'Details'}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${showAdvisories ? 'rotate-180' : ''}`}
                  />
                </span>
              </button>

              {showAdvisories && (
                <div
                  className={`px-4 pb-3 pt-2 space-y-2.5 max-h-56 overflow-y-auto border-t bg-white/75 ${
                    hasWarnings ? 'border-amber-200/60' : 'border-sky-200/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-800 bg-emerald-50/80 border border-emerald-200/70 rounded-md px-2.5 py-1.5">
                    <span className="flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      Your XML structure was analyzed and validated — no schema-generation errors detected.
                    </span>
                  </div>

                  {warningItems.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                        Warnings (Trade-offs or User Action)
                      </div>
                      {warningItems.map((item, idx) => (
                        <div
                          key={`${item.code}-${idx}`}
                          className="p-2 rounded-md bg-amber-50/80 border border-amber-200/70 text-amber-950 space-y-0.5"
                        >
                          <div className="flex items-center gap-1.5 font-semibold">
                            <AlertTriangle className="h-3 w-3 text-amber-600 shrink-0" />
                            <span>{item.title}</span>
                          </div>
                          <p className="text-amber-900/90 leading-relaxed pl-4">{item.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {infoItems.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-800">
                        Informational (Automatically Handled)
                      </div>
                      {infoItems.map((item, idx) => (
                        <div
                          key={`${item.code}-${idx}`}
                          className="p-2 rounded-md bg-sky-50/70 border border-sky-200/70 text-sky-950 space-y-0.5"
                        >
                          <div className="flex items-center gap-1.5 font-semibold">
                            <Info className="h-3 w-3 text-sky-600 shrink-0" />
                            <span>{item.title}</span>
                          </div>
                          <p className="text-sky-900/90 leading-relaxed pl-4">{item.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-1 border-t border-neutral-200/70">
                    <button
                      type="button"
                      onClick={() => setShowTechDetails((v) => !v)}
                      className="text-[11px] font-medium text-neutral-600 hover:text-neutral-900 flex items-center gap-1"
                    >
                      <span>{showTechDetails ? 'Hide technical details' : 'View technical details'}</span>
                      <ChevronDown
                        className={`h-3 w-3 transition-transform ${showTechDetails ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {showTechDetails && (
                      <div className="mt-1.5 p-2 rounded bg-neutral-900 text-neutral-100 font-mono text-[10px] space-y-1 overflow-x-auto">
                        {advisories.map((item, idx) => (
                          <div key={`tech-${idx}`} className="leading-relaxed">
                            <span
                              className={
                                item.severity === 'warning' ? 'text-amber-300 font-semibold' : 'text-sky-300 font-semibold'
                              }
                            >
                              [{item.severity.toUpperCase()} · {item.code}]
                            </span>{' '}
                            {item.technicalDetail}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Code Editor (Read Only) */}
        <div className="flex-1 min-h-0 relative flex flex-col overflow-hidden">
          <CodeEditor
            value={displayedXsd}
            readOnly
            placeholder="The generated W3C XML Schema (XSD 1.0) will appear here after clicking 'Generate XSD'..."
            height="100%"
            minHeight="100%"
          />
        </div>

        {/* Output Schema Diagnostics & Metrics Footer */}
        {metrics && (
          <div className="px-4 py-2.5 bg-neutral-50 border-t border-neutral-200/80 text-[11px] text-neutral-600 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-neutral-700">
                <strong>{metrics.elementCount}</strong> elements
              </span>
              <span className="text-neutral-300">·</span>
              <span className="font-mono text-neutral-700">
                <strong>{metrics.attributeCount}</strong> attributes
              </span>
              <span className="text-neutral-300">·</span>
              <span className="font-mono text-neutral-700">
                <strong>{metrics.complexTypeCount}</strong> complexTypes
              </span>
              {metrics.targetNamespace && (
                <>
                  <span className="text-neutral-300">·</span>
                  <span className="font-mono text-neutral-500 truncate max-w-[200px]" title={metrics.targetNamespace}>
                    ns: {metrics.targetNamespace}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 font-mono text-emerald-700">
              <Shield className="h-3.5 w-3.5 text-emerald-600" />
              <span>100% Validated ({metrics.executionTimeMs} ms)</span>
            </div>
          </div>
        )}
      </Card>
    </div>
  );

  // Bottom educational information section
  const infoSection = (
    <div className="border-t border-neutral-200/80 pt-12 space-y-14">
      {/* Section 1: 3-Step How-To Guide */}
      <div>
        <div className="max-w-3xl mb-8">
          <Badge variant="neutral" size="sm" className="mb-2">
            Step-by-Step Guide
          </Badge>
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
            How to Convert XML to XSD Schema Online in 3 Steps
          </h2>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            Create clean, deterministic W3C XSD 1.0 schemas from any XML sample in seconds — zero server uploads required.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="p-5 rounded-xl bg-white border border-neutral-200 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-primary-50 text-primary-600 font-bold text-sm flex items-center justify-center mb-3">
              1
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">Paste or Upload Sample XML</h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Paste your XML payload into the left editor, load our SAP Purchase Order sample, or drag &amp; drop an <code className="font-mono text-primary-700 bg-neutral-100 px-1 py-0.5 rounded">.xml</code> file up to 5 MB.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white border border-neutral-200 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 font-bold text-sm flex items-center justify-center mb-3">
              2
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">Generate W3C XSD 1.0 Schema</h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Click <strong className="text-neutral-800">Generate XSD</strong>. ToolSAP merges sibling elements, preserves namespaces, and infers safe data types automatically.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white border border-neutral-200 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 font-bold text-sm flex items-center justify-center mb-3">
              3
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">Download &amp; Import into SAP CPI</h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Download the <code className="font-mono text-primary-700 bg-neutral-100 px-1 py-0.5 rounded">.xsd</code> file and upload it directly into SAP Integration Suite Message Mappings or the XML Validator step.
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Core Engineering Highlights Grid */}
      <div>
        <div className="max-w-3xl mb-8">
          <Badge variant="neutral" size="sm" className="mb-2">
            Engine Architecture
          </Badge>
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
            Built for Accurate Schema Inference &amp; Enterprise Payloads
          </h2>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            Unlike naive converters that break leading zeros or miss optional sibling fields, ToolSAP generates production-grade XSD definitions.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          <Card padding="md" className="bg-white border-neutral-200">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                <Layers className="h-4 w-4 text-primary-600" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 mb-1">
                  Deterministic Sibling Union
                </h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  When repeated elements (e.g. line items) contain optional fields in some instances, all observed fields are merged with appropriate occurrences (<code className="font-mono text-primary-700">maxOccurs=&quot;unbounded&quot;</code>).
                </p>
              </div>
            </div>
          </Card>

          <Card padding="md" className="bg-white border-neutral-200">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
                <Shield className="h-4 w-4 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 mb-1">
                  Safe Conservative Inference
                </h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Values with significant leading zeros (e.g. <code className="font-mono text-primary-700">00123</code>) and identifiers remain strings. Valid ISO dates, times, decimals, and booleans are accurately inferred.
                </p>
              </div>
            </div>
          </Card>

          <Card padding="md" className="bg-white border-neutral-200">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center shrink-0">
                <Code2 className="h-4 w-4 text-indigo-600" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-neutral-900 mb-1">
                  CPI &amp; Integration Suite Ready
                </h3>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  Produces W3C XSD 1.0 schemas that import directly into SAP Cloud Integration Message Mappings, External Definitions, and SOAP adapters without schema errors.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Section 3: SAP Cloud Integration & Enterprise XSD Guide */}
      <div>
        <div className="max-w-3xl mb-8">
          <Badge variant="neutral" size="sm" className="mb-2">
            SAP &amp; Enterprise Use Cases
          </Badge>
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
            Using Generated XSD Schemas in SAP Cloud Integration (CPI)
          </h2>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            In SAP Integration Suite / Cloud Integration, Message Mappings and XML Validator steps require valid XSD definitions even when APIs only share sample XML payloads.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-6">
          <div className="p-5 rounded-xl bg-white border border-neutral-200 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
              <Database className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">SAP CPI Message Mapping</h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Convert REST/OData or third-party XML responses into XSD schemas to map source and target structures visually inside your CPI iFlow.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white border border-neutral-200 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
              <Layers className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">SAP IDoc &amp; PO/PI Definitions</h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Generate clean External Definitions for custom Z-IDocs, S/4HANA interfaces, or legacy PI/PO to CPI migration scenarios.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-white border border-neutral-200 shadow-2xs">
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center mb-3">
              <Globe className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-semibold text-neutral-900 mb-1">SOAP, B2B &amp; Runtime Validation</h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Build W3C schemas from cXML, UBL, or SOAP XML samples and enforce payload contracts in your integration pipeline.
            </p>
          </div>
        </div>

        <Card padding="lg" className="bg-white border-neutral-200">
          <h3 className="text-base font-bold text-neutral-900 mb-3 flex items-center gap-2">
            <HelpCircle className="h-4.5 w-4.5 text-primary-600" />
            Quick Workflow: From Sample XML to Live CPI iFlow
          </h3>
          <div className="grid sm:grid-cols-3 gap-4 pt-1 text-xs">
            <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200/70">
              <h4 className="font-semibold text-neutral-900 mb-1">Step 1: Download Schema</h4>
              <p className="text-neutral-600">
                Paste your sample XML payload, click <strong>Generate XSD</strong>, and download the resulting <code className="font-mono text-neutral-800">.xsd</code> file.
              </p>
            </div>
            <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200/70">
              <h4 className="font-semibold text-neutral-900 mb-1">Step 2: Import into CPI iFlow</h4>
              <p className="text-neutral-600">
                In your CPI Integration Flow, navigate to <strong>Resources → Schemas</strong>, upload the <code className="font-mono text-neutral-800">.xsd</code> file, and select it in Message Mapping.
              </p>
            </div>
            <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200/70">
              <h4 className="font-semibold text-neutral-900 mb-1">Step 3: Test with XML Validator</h4>
              <p className="text-neutral-600">
                Verify real payloads against your new schema using our{' '}
                <Link to="/tools/xml-validator" className="text-primary-600 font-semibold hover:underline">
                  XML Validator
                </Link>{' '}
                before deployment.
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Section 4: Comparison Table */}
      <div className="p-6 sm:p-8 rounded-xl bg-white border border-neutral-200 shadow-2xs">
        <div className="max-w-3xl mb-6">
          <Badge variant="neutral" size="sm" className="mb-2">
            Comparison
          </Badge>
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
            Why Developers Choose ToolSAP XML to XSD Converter &amp; Generator
          </h2>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            Built as a fast online XML schema generator and transformer for enterprise accuracy and data privacy compared to generic converters.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/80">
                <th className="py-3 px-4 font-semibold text-neutral-900">Feature</th>
                <th className="py-3 px-4 font-semibold text-primary-700 bg-primary-50/50">ToolSAP XML → XSD</th>
                <th className="py-3 px-4 font-semibold text-neutral-500">Typical Online Generators</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              <tr>
                <td className="py-3 px-4 font-medium text-neutral-900">Data Privacy</td>
                <td className="py-3 px-4 text-emerald-700 font-semibold bg-primary-50/20">
                  100% In-Browser (Zero server upload)
                </td>
                <td className="py-3 px-4 text-neutral-500">Uploads XML to third-party servers</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-neutral-900">Leading Zero Protection</td>
                <td className="py-3 px-4 text-emerald-700 font-semibold bg-primary-50/20">
                  Preserves IDs like 00123 as xs:string
                </td>
                <td className="py-3 px-4 text-neutral-500">Misclassifies IDs as xs:integer</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-neutral-900">Repeating Element Merging</td>
                <td className="py-3 px-4 text-emerald-700 font-semibold bg-primary-50/20">
                  Deterministic sibling union + minOccurs=&quot;0&quot;
                </td>
                <td className="py-3 px-4 text-neutral-500">Only inspects the first item instance</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-neutral-900">SAP CPI Compatibility</td>
                <td className="py-3 px-4 text-emerald-700 font-semibold bg-primary-50/20">
                  Clean W3C XSD 1.0 + targetNamespace support
                </td>
                <td className="py-3 px-4 text-neutral-500">Often fails Message Mapping import</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 5: Frequently Asked Questions */}
      <div>
        <div className="max-w-3xl mb-8">
          <Badge variant="neutral" size="sm" className="mb-2">
            Frequently Asked Questions
          </Badge>
          <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
            XML to XSD Converter &amp; Generator FAQs
          </h2>
          <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
            Common questions about converting and transforming XML into XSD schemas online, SAP CPI / Integration Suite compatibility, and browser privacy.
          </p>
        </div>

        <div className="space-y-3">
          {XML_TO_XSD_FAQS.map((faq, idx) => {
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

      {/* Section 6: Cross-Links to Companion Tools */}
      <div className="p-6 rounded-xl bg-neutral-50 border border-neutral-200/90 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-neutral-900">Complete Your SAP XML Workflow</h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            Validate payloads against your generated XSD, format XML cleanly, or build XSLT mappings.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/tools/xml-validator">
            <Button variant="secondary" size="sm">
              XML Validator
            </Button>
          </Link>
          <Link to="/tools/xml-formatter">
            <Button variant="secondary" size="sm">
              XML Formatter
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
  );

  return (
    <>
      <SEOHead
        title="Free XML to XSD Converter & Generator Online for SAP | ToolSAP"
        description="Free online XML to XSD converter & schema generator. Transform XML payloads into W3C XSD 1.0 for developers, SAP CPI, Integration Suite & IDocs in your browser."
        canonical="/tools/xml-to-xsd"
        keywords={[
          'xml to xsd',
          'xml to xsd converter',
          'xml to xsd converter online',
          'free xml to xsd converter',
          'online xml to xsd',
          'free xml to xsd',
          'xml to xsd generator',
          'convert xml to xsd online',
          'generate xsd from xml',
          'create xsd from xml',
          'transform xml to xsd',
          'xml schema generator',
          'xsd schema generator online',
          'xml to xsd without uploading files',
          'xml to xsd for sap',
          'sap xml to xsd converter',
          'sap cpi xsd generator',
          'xml to xsd for sap cpi',
          'xml to xsd for sap integration suite',
          'sap btp xml to xsd',
          'sap message mapping xsd generator',
          'sap idoc xml to xsd',
          'soap xml to xsd converter',
          'toolsap',
        ]}
      />

      <ToolWorkspaceLayout
        toolName="XML to XSD Converter"
        toolDescription="Free online XML to XSD converter & W3C XSD 1.0 schema generator. Transform XML samples into strict XSD schemas for developers, SAP Cloud Integration (CPI) Message Mappings, BTP, IDocs, and SOAP — 100% in-browser."
        badgeLabel="100% In-Browser · Privacy-First"
        leftPane={leftPane}
        rightPane={rightPane}
        infoSection={infoSection}
      />
    </>
  );
}
