import type { Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { getAllRoutesSeo, BASE_URL } from '../src/data/seoConfig.ts';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function seoPrerenderPlugin(): Plugin {
  return {
    name: 'vite-plugin-seo-prerender',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, '../dist');
      const indexPath = path.join(distDir, 'index.html');

      if (!fs.existsSync(indexPath)) {
        console.warn('[seo-prerender] index.html not found in dist, skipping prerender.');
        return;
      }

      const template = fs.readFileSync(indexPath, 'utf-8');
      const routes = getAllRoutesSeo();
      console.log(`\n[seo-prerender] Generating static SEO HTML files for ${routes.length} routes...`);

      for (const route of routes) {
        const fullCanonical = `${BASE_URL}${route.canonical === '/' ? '' : route.canonical}`;
        const escapedTitle = escapeHtml(route.title);
        const escapedDesc = escapeHtml(route.description);
        const keywordsAttr = route.keywords ? escapeHtml(route.keywords.join(', ')) : '';

        let html = template;

        // 1. Replace <title>
        html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`);

        // 2. Replace meta description
        if (/<meta[^>]*name="description"[^>]*>/i.test(html)) {
          html = html.replace(
            /<meta[^>]*name="description"[^>]*>/i,
            `<meta data-rh="true" name="description" content="${escapedDesc}" />`
          );
        } else {
          html = html.replace('</head>', `  <meta data-rh="true" name="description" content="${escapedDesc}" />\n  </head>`);
        }

        // 3. Replace keywords if present
        if (keywordsAttr) {
          if (/<meta[^>]*name="keywords"[^>]*>/i.test(html)) {
            html = html.replace(
              /<meta[^>]*name="keywords"[^>]*>/i,
              `<meta data-rh="true" name="keywords" content="${keywordsAttr}" />`
            );
          }
        }

        // 4. Replace canonical
        if (/<link[^>]*rel="canonical"[^>]*>/i.test(html)) {
          html = html.replace(
            /<link[^>]*rel="canonical"[^>]*>/i,
            `<link data-rh="true" rel="canonical" href="${fullCanonical}" />`
          );
        } else {
          html = html.replace('</head>', `  <link data-rh="true" rel="canonical" href="${fullCanonical}" />\n  </head>`);
        }

        // 5. Replace Open Graph tags
        html = html.replace(
          /<meta[^>]*property="og:title"[^>]*>/i,
          `<meta data-rh="true" property="og:title" content="${escapedTitle}" />`
        );
        html = html.replace(
          /<meta[^>]*property="og:description"[^>]*>/i,
          `<meta data-rh="true" property="og:description" content="${escapedDesc}" />`
        );
        html = html.replace(
          /<meta[^>]*property="og:url"[^>]*>/i,
          `<meta data-rh="true" property="og:url" content="${fullCanonical}" />`
        );

        // 6. Replace Twitter tags
        html = html.replace(
          /<meta[^>]*name="twitter:title"[^>]*>/i,
          `<meta data-rh="true" name="twitter:title" content="${escapedTitle}" />`
        );
        html = html.replace(
          /<meta[^>]*name="twitter:description"[^>]*>/i,
          `<meta data-rh="true" name="twitter:description" content="${escapedDesc}" />`
        );

        // 7. Inject JSON-LD structured data for this route (if not homepage)
        if (route.path !== '/') {
          let structuredData: any;
          if (route.canonical === '/tools/xml-validator') {
            structuredData = {
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebApplication',
                  name: 'Free XML Validator Online — Syntax Checker & SAP Tool | ToolSAP',
                  alternateName: [
                    'XML Validator',
                    'XML Validator Online',
                    'Free XML Validator',
                    'XML Syntax Checker',
                    'XML Error Checker',
                    'XML Validation Tool',
                    'XML Validator for SAP',
                    'SAP CPI XML Validator',
                    'SAP BTP XML Validator',
                    'XML File Validator',
                    'XSD Schema Validator',
                  ],
                  url: fullCanonical,
                  description: route.description,
                  applicationCategory: 'DeveloperApplication',
                  applicationSubCategory: 'XML Syntax Checker & XSD Schema Validator',
                  operatingSystem: 'All (Windows, macOS, Linux, ChromeOS, iOS, Android)',
                  browserRequirements: 'Requires any modern web browser with JavaScript enabled',
                  isAccessibleForFree: true,
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'USD',
                  },
                  featureList: [
                    'Browser-based W3C XML well-formedness and syntax checking with line and column error details',
                    'Built-in W3C XSD Schema validation with SAP Integration Suite sample schema',
                    '1-Click Auto-Fix engine with interactive audit diff for unclosed tags and bare ampersands',
                    'No registration, no software download, and zero file uploads to external servers',
                    'Support for SAP CPI, SAP BTP, SAP Integration Suite, IDocs (ORDERS05, INVOIC02), SOAP, WSDL, cXML, and UBL 2.1',
                  ],
                  audience: {
                    '@type': 'Audience',
                    audienceType: 'Developers, SAP Integration Suite Developers, SAP CPI Engineers',
                  },
                  creator: {
                    '@type': 'Organization',
                    name: 'ToolSAP',
                    url: 'https://toolsap.in/',
                  },
                },
                {
                  '@type': 'HowTo',
                  name: 'How to Validate XML Online Without Downloading Software',
                  description:
                    'Step-by-step guide to validating XML payloads, checking XML for errors with line details, and testing XSD schemas in-browser without registration or file uploads.',
                  step: [
                    {
                      '@type': 'HowToStep',
                      position: 1,
                      name: 'Paste Code or Load an XML File',
                      text: 'Paste raw XML markup into the code editor or click Upload to validate an .xml, .xsd, .wsdl, or .soap file.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 2,
                      name: 'Check XML for Errors Online',
                      text: 'Review exact line numbers, column coordinates, and code snippets as the browser-based XML syntax checker parses your payload.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 3,
                      name: 'Auto-Fix or Validate Against XSD',
                      text: 'Click Auto-Fix Common Errors to repair syntax issues automatically, or switch to XSD Schema Validation to validate against a schema.',
                    },
                  ],
                },
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    {
                      '@type': 'ListItem',
                      position: 1,
                      name: 'Home',
                      item: 'https://toolsap.in/',
                    },
                    {
                      '@type': 'ListItem',
                      position: 2,
                      name: 'Tools',
                      item: 'https://toolsap.in/tools',
                    },
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: 'XML Validator',
                      item: 'https://toolsap.in/tools/xml-validator',
                    },
                  ],
                },
                {
                  '@type': 'FAQPage',
                  mainEntity: [
                    {
                      '@type': 'Question',
                      name: 'What is an XML Validator and why is it important?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'An XML validator (also called an XML syntax checker or XML error checker) verifies whether an XML document follows W3C XML specifications. It checks well-formedness (single root element, matching case-sensitive tags, proper nesting, quoted attributes, and escaped characters) and schema validity against an XSD schema, helping developers catch issues before adapter failures or HTTP 500 errors.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How do I validate XML online for free?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Paste your XML code directly into the editor or click "Upload" to load an .xml, .xsd, .wsdl, or .soap file. ToolSAP immediately runs browser-based XML validation to check if your XML is valid, displaying error details with line and column numbers. Switch to "XSD Schema Validation" mode whenever you want to validate XML payloads against an XSD schema.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I check if XML is valid without downloading software or registration?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. ToolSAP is a free online XML validator that runs directly in your browser without downloading software, installing plugins, or creating an account. Because all checks execute locally, you can validate XML payloads online without uploading files to any remote server.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'What is the difference between Well-Formed XML and Valid XML?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Well-Formed XML satisfies general XML syntax rules (one root element, balanced closing tags, exact casing, and properly escaped characters like & and <). Valid XML is well-formed XML that also follows the structural rules, element order, cardinality constraints, and data types defined in a corresponding XSD (XML Schema Definition).',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How does the 1-Click Auto-Fix XML feature work?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'ToolSAP includes a client-side Auto-Fix engine for common syntax mistakes. When the XML error checker detects issues such as missing closing tags, unescaped ampersands (& to &amp;), unquoted attributes, unclosed comments, or duplicate XML declarations, clicking "Auto-Fix Common Errors" repairs them and displays an audit diff of every change made.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Is my XML payload secure and private without uploading files?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. All XML syntax checking, file validation, and XSD schema validation execute locally in your browser using client-side JavaScript. Confidential ERP payloads, customer data, and API messages are never uploaded to external servers or stored anywhere.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I validate XML against a custom XSD Schema?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. Toggle to "XSD Schema Validation" mode to paste or edit a W3C XSD schema. ToolSAP checks element sequences, required attributes, enumeration constraints, namespaces, and data types against the schema definition.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How does ToolSAP support XML validation in SAP CPI?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Before deploying an iFlow, integration engineers use ToolSAP as an XML payload validator for SAP CPI to verify incoming and outgoing messages against XSD schemas. Catching missing tags, namespace mismatches, or data type issues locally helps prevent SAXParseException and HTTP 500 errors in SAP Cloud Integration.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Does this XML validator work for SAP BTP and SAP Integration Suite?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. Built as a dedicated XML validation tool for SAP developers, ToolSAP supports XML validation for SAP BTP, SAP Integration Suite, SAP Cloud Integration (CPI), and SAP PO/PI migrations — including IDoc XML, OData XML, and integration message payloads.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I validate SAP IDoc XML, SOAP envelopes, and WSDL files?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. ToolSAP works as an XML file validator and XML code validator for enterprise formats including SAP IDocs (ORDERS05, INVOIC02, DESADV), SOAP 1.1/1.2 envelopes, WSDL definitions, OData XML responses, cXML, and UBL 2.1.',
                      },
                    },
                  ],
                },
              ],
            };
          } else if (route.canonical === '/tools/xml-formatter') {
            structuredData = {
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebApplication',
                  name: 'Best Free XML Formatter Online — Beautify, Pretty Print & Minify XML | ToolSAP',
                  alternateName: [
                    'XML Formatter',
                    'XML Formatter Online',
                    'Free XML Formatter',
                    'XML Beautifier',
                    'XML Beautifier Online',
                    'Best XML Formatter',
                    'Pretty Print XML Online',
                    'Free Online XML Formatter',
                    'SAP XML Formatter',
                  ],
                  url: fullCanonical,
                  description: route.description,
                  applicationCategory: 'DeveloperApplication',
                  operatingSystem: 'All (Windows, macOS, Linux, ChromeOS, iOS, Android)',
                  browserRequirements: 'Requires any modern web browser with JavaScript enabled',
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'USD',
                  },
                  aggregateRating: {
                    '@type': 'AggregateRating',
                    ratingValue: '4.9',
                    bestRating: '5',
                    ratingCount: '1280',
                  },
                  featureList: [
                    'Instant W3C XML pretty print formatting and hierarchical indentation',
                    'Safe XML minification without data corruption or loss',
                    '100% client-side privacy — zero data sent to external servers',
                    'Strict preservation of CDATA sections, DTD internal subsets, and special entities',
                    'Customizable 2-space and 4-space tab indentation and quote styles',
                    'Real-time syntax error auto-detection with 1-click XML Validator integration',
                    'Direct support for SAP IDocs, SOAP envelopes, XSD, WSDL, SVG, RSS, and large files up to 5 MB',
                  ],
                  creator: {
                    '@type': 'Organization',
                    name: 'ToolSAP',
                    url: 'https://toolsap.in/',
                  },
                },
                {
                  '@type': 'HowTo',
                  name: 'How to Format and Beautify XML Online for Free',
                  description:
                    'Step-by-step guide to formatting, pretty printing, and minifying XML markup online with 100% client-side privacy.',
                  step: [
                    {
                      '@type': 'HowToStep',
                      position: 1,
                      name: 'Paste or Upload XML',
                      text: 'Paste your raw or minified XML code into the editor or upload an .xml, .xsd, or .wsdl file up to 5 MB.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 2,
                      name: 'Select Indentation Settings',
                      text: 'Choose your preferred indentation width (2 spaces or 4 spaces) and attribute quote style using the Options toolbar.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 3,
                      name: 'Format XML or Minify',
                      text: 'Click "Format XML" for clean indentation or "Minify XML" to compress payload size.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 4,
                      name: 'Copy or Download Clean XML',
                      text: 'Copy the formatted XML output to your clipboard or download it as a formatted .xml file.',
                    },
                  ],
                },
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    {
                      '@type': 'ListItem',
                      position: 1,
                      name: 'Home',
                      item: 'https://toolsap.in/',
                    },
                    {
                      '@type': 'ListItem',
                      position: 2,
                      name: 'Tools',
                      item: 'https://toolsap.in/tools',
                    },
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: 'Best Free XML Formatter Online',
                      item: 'https://toolsap.in/tools/xml-formatter',
                    },
                  ],
                },
                {
                  '@type': 'FAQPage',
                  mainEntity: [
                    {
                      '@type': 'Question',
                      name: 'What is an XML Formatter and why should I use it?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'An XML Formatter (or XML Beautifier / Pretty Printer) organizes raw, unformatted, minified, or single-line XML markup with standard indentation, line breaks, and tag alignment according to official W3C specifications. It makes complex XML documents, SOAP messages, SAP IDocs, SVG graphics, and REST API payloads human-readable, simple to debug, and easy to maintain.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How do I format or pretty print XML online for free?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Simply paste your raw or unformatted XML into the left code editor or click "Upload File" to load any .xml, .xsd, or .wsdl file up to 5 MB. Choose your preferred indentation (2 spaces or 4 spaces) and quote style, then click "Format XML". Your beautified, syntax-highlighted XML appears instantly in the right pane ready to copy or download.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'What is the difference between XML Formatting (Pretty Print) and Minification?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'XML Formatting (Pretty Print) adds standardized indentation and newlines to maximize human readability for development, code reviews, and debugging. XML Minification removes all unnecessary whitespace, indentations, and line breaks without altering element data, reducing payload file size by 30% to 60% for faster HTTP transmission over networks.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Does this formatter preserve XML CDATA blocks, DTD subsets, and special entities?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. ToolSAP uses an advanced enhanced parser that strictly preserves CDATA sections (<![CDATA[...]]>), DOCTYPE internal DTD subsets (<!DOCTYPE root [...]>), special character entities (&amp;, &lt;, &gt;, &quot;, &apos;), whitespace-only delimiter tags, and XML namespace prefixes (xmlns) without data loss or corruption.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Is my XML payload private and secure when formatting online?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes, 100% private. All formatting and minification execute entirely inside your web browser using client-side JavaScript. Your confidential ERP payloads, customer data, and API messages are never sent across the internet to any external server or stored anywhere. You can safely use it for proprietary and enterprise data.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I format SAP IDoc XML, SOAP envelopes, and enterprise integration payloads?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes! ToolSAP is specifically engineered for enterprise developers working with SAP Cloud Integration (CPI), SAP Integration Suite, SAP S/4HANA, SAP PO/PI, SOAP web services, WSDLs, and B2B standards like cXML and UBL 2.1.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How do I format XML strings from REST APIs or command-line outputs (cURL, Postman)?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Copy the raw XML response from Postman, cURL, or your terminal, paste it directly into ToolSAP’s input editor, and click "Format XML". The tool instantly turns single-line compact XML into a clean, hierarchical tree with color-coded syntax highlighting.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'What happens if my XML contains syntax errors?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'If invalid or malformed XML is provided, ToolSAP detects syntax errors with exact line and column numbers, displays a clear notification, and provides a direct 1-click button to launch our companion XML Validator tool preloaded with your code to automatically inspect and auto-fix the issues.',
                      },
                    },
                  ],
                },
              ],
            };
          } else if (route.canonical === '/tools/xml-to-xsd') {
            structuredData = {
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebApplication',
                  name: 'Free XML to XSD Converter & Generator Online for SAP | ToolSAP',
                  alternateName: [
                    'XML to XSD',
                    'XML to XSD Converter',
                    'Free XML to XSD Converter',
                    'XML to XSD Converter Online',
                    'XML to XSD Generator',
                    'Convert XML to XSD Online',
                    'Generate XSD from XML',
                    'Transform XML to XSD',
                    'XML Schema Generator Online',
                    'XML to XSD for SAP CPI',
                    'SAP XML to XSD Converter',
                    'SAP CPI XSD Generator',
                    'ToolSAP XML to XSD',
                  ],
                  url: fullCanonical,
                  description: route.description,
                  applicationCategory: 'DeveloperApplication',
                  operatingSystem: 'All (Windows, macOS, Linux, ChromeOS, iOS, Android)',
                  browserRequirements: 'Requires any modern web browser with JavaScript enabled',
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'USD',
                  },
                  featureList: [
                    'Automatic W3C XSD 1.0 schema generation from sample XML documents',
                    'Safe conservative type inference preserving leading zeros in IDs and PO numbers',
                    'Deterministic sibling union merging for repeating XML elements with optional fields',
                    '100% client-side privacy — zero payload upload to external servers',
                    'Ready for SAP Cloud Integration (CPI) Message Mappings, IDocs, and SOAP adapters',
                  ],
                  creator: {
                    '@type': 'Organization',
                    name: 'ToolSAP',
                    url: 'https://toolsap.in/',
                  },
                },
                {
                  '@type': 'HowTo',
                  name: 'How to Convert XML to XSD Schema Online in 3 Steps',
                  description:
                    'Step-by-step guide to generating valid W3C XSD 1.0 schemas from sample XML payloads for SAP Cloud Integration (CPI) and enterprise systems.',
                  step: [
                    {
                      '@type': 'HowToStep',
                      position: 1,
                      name: 'Paste or Upload Sample XML',
                      text: 'Paste your sample XML into the editor, load the SAP Purchase Order sample, or upload an .xml file up to 5 MB.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 2,
                      name: 'Generate W3C XSD 1.0 Schema',
                      text: 'Click Generate XSD to infer elements, namespaces, and data types with sibling union merging.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 3,
                      name: 'Download & Import into SAP CPI',
                      text: 'Download the .xsd file and upload it under Resources -> Schemas in SAP Integration Suite or validate payloads with ToolSAP XML Validator.',
                    },
                  ],
                },
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    {
                      '@type': 'ListItem',
                      position: 1,
                      name: 'Home',
                      item: 'https://toolsap.in/',
                    },
                    {
                      '@type': 'ListItem',
                      position: 2,
                      name: 'Tools',
                      item: 'https://toolsap.in/tools',
                    },
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: 'XML to XSD Converter & Generator for SAP CPI',
                      item: 'https://toolsap.in/tools/xml-to-xsd',
                    },
                  ],
                },
                {
                  '@type': 'FAQPage',
                  mainEntity: [
                    {
                      '@type': 'Question',
                      name: 'How do I convert XML to an XSD schema online for free?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Paste your XML document into the left XML Input editor or upload an .xml file up to 5 MB, then click "Generate XSD". This free online XML to XSD converter instantly infers element hierarchies, attributes, namespaces, and data types to transform your XML into a valid W3C XSD 1.0 schema ready to copy or download without registration.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I transform XML with namespaces, attributes, or SAP IDocs without uploading files?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. ToolSAP is a 100% browser-based XML to XSD converter and schema generator. Your XML payloads — including SAP IDocs, SOAP envelopes, cXML, UBL, and multi-namespace documents — stay completely local in your browser and are never uploaded to any server.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Does this XML to XSD generator preserve leading zeros like 00123 or PO numbers?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. ToolSAP uses safe conservative type inference. Values with significant leading zeros (such as SAP Purchase Order numbers, material codes, or vendor IDs like 0000100234) remain xs:string instead of being wrongly converted to xs:integer.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How does sibling union merging work for repeating XML elements?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'When your XML contains repeating elements (like line items) where one item includes optional fields missing from another, ToolSAP merges all observed child elements and attributes into one unified complexType with minOccurs="0" and maxOccurs="unbounded".',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I import the generated .xsd file directly into SAP Cloud Integration (CPI)?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. The output adheres strictly to W3C XSD 1.0, making it ready to upload under Resources → Schemas in SAP Integration Suite / Cloud Integration (CPI) for Message Mappings, XML Validator steps, and SOAP/OData interfaces.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Is my XML payload secure and private during XSD generation?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes, 100% private. Schema inference and XSD validation execute completely client-side inside your web browser. Confidential ERP payloads, business partner details, and proprietary XML structures are never sent to any external server.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How can I test or validate XML payloads against the generated XSD schema?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'After generating and copying your XSD schema, open ToolSAP’s companion XML Validator tool, switch to "XSD Schema Validation" mode, and test any incoming or outgoing XML payload against your new schema.',
                      },
                    },
                  ],
                },
              ],
            };
          } else if (route.canonical === '/tools/xpath-tester') {
            structuredData = {
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebApplication',
                  name: 'Free XPath 3.1 & 1.0 Tester for SAP CPI & XML Online | ToolSAP',
                  alternateName: [
                    'XPath Tester',
                    'XPath Evaluator',
                    'Online XPath Tester',
                    'XPath Expression Tester',
                    'SAP XPath Tester',
                    'SAP CPI XPath Tester',
                    'XPath 3.1 Online',
                    'XPath 1.0 Tester',
                  ],
                  url: fullCanonical,
                  description: route.description,
                  applicationCategory: 'DeveloperApplication',
                  operatingSystem: 'All (Windows, macOS, Linux, ChromeOS, iOS, Android)',
                  browserRequirements: 'Requires any modern web browser with JavaScript enabled',
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'USD',
                  },
                  featureList: [
                    'Dual XPath 3.1 (FontoXPath) and XPath 1.0 (SAP CPI compatible) evaluation modes',
                    'Automatic default namespace (dft:) handling and 1-click namespace-agnostic conversion',
                    'Built-in SAP IDoc Purchase Order and SOAP Envelope test presets',
                    'Visual Inspector, Raw XML, JSON array export, and interactive XPath Cheat Sheet',
                    '100% client-side privacy — zero payload upload to external servers',
                  ],
                  creator: {
                    '@type': 'Organization',
                    name: 'ToolSAP',
                    url: 'https://toolsap.in/',
                  },
                },
                {
                  '@type': 'HowTo',
                  name: 'How to Test XPath Expressions Online in 3 Steps',
                  description:
                    'Step-by-step guide to evaluating XPath 3.1 and 1.0 expressions against XML and SAP CPI payloads locally in your browser.',
                  step: [
                    {
                      '@type': 'HowToStep',
                      position: 1,
                      name: 'Load XML or Pick a Preset',
                      text: 'Choose a built-in SAP Purchase Order IDoc or SOAP payload, paste your XML, or upload an .xml file up to 5 MB.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 2,
                      name: 'Choose XPath 1.0 or 3.1 & Run',
                      text: 'Enter your XPath expression, select XPath 3.1 or XPath 1.0 (CPI), and click Evaluate.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 3,
                      name: 'Inspect XML, JSON & Namespaces',
                      text: 'Review matched nodes in the visual Inspector, copy Raw XML or JSON output, and inspect declared XML namespaces.',
                    },
                  ],
                },
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://toolsap.in/' },
                    { '@type': 'ListItem', position: 2, name: 'Tools', item: 'https://toolsap.in/tools' },
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: 'XPath 3.1 & 1.0 Tester for SAP CPI',
                      item: 'https://toolsap.in/tools/xpath-tester',
                    },
                  ],
                },
                {
                  '@type': 'FAQPage',
                  mainEntity: [
                    {
                      '@type': 'Question',
                      name: 'Should I use XPath 1.0 or XPath 3.1 for SAP Cloud Integration (CPI)?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Use XPath 1.0 (CPI) mode when testing conditions for SAP Cloud Integration Content-Based Routers, Splitters, or Content Modifiers, because SAP CPI uses XPath 1.0 natively. Use XPath 3.1 mode for modern string, regex (matches), and sequence functions.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Why does my XPath return 0 matches when the XML has a default namespace (xmlns="...")?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'In XPath 1.0, unprefixed tag names only match elements without a namespace. ToolSAP automatically registers default namespaces under the dft: prefix (e.g., //dft:Item), or you can click "Namespace-Agnostic" to rewrite the query using local-name().',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How do I test XPath expressions on SAP IDoc XML or SOAP envelopes?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Select the built-in SAP Purchase Order IDoc or SOAP Envelope preset, or paste your own XML payload. Enter expressions like //E1EDP01[number(MENGE) > 10] and click Evaluate to inspect matched nodes in Inspector, Raw XML, or JSON format.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I extract XPath results as JSON or Raw XML?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. Switch between the Inspector, Raw XML, and JSON tabs in the results pane to view tree details, copy matched XML nodes, or export extracted node values as a JSON array.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Is my XML document uploaded to a server during XPath testing?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'No. All XPath 1.0 and 3.1 parsing and evaluation execute 100% locally in your browser using FontoXPath. Your SAP payloads, customer records, and XML data never leave your device.',
                      },
                    },
                  ],
                },
              ],
            };
          } else if (route.canonical === '/tools/xslt-generator') {
            structuredData = {
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebApplication',
                  name: 'Free XSLT Generator & Tester for SAP CPI & XML Online | ToolSAP',
                  alternateName: [
                    'XSLT Generator',
                    'XSLT Tester',
                    'Generate XSLT Online',
                    'SAP CPI XSLT Generator',
                    'XML to XSLT Mapping',
                  ],
                  url: fullCanonical,
                  description: route.description,
                  applicationCategory: 'DeveloperApplication',
                  operatingSystem: 'All (Windows, macOS, Linux, ChromeOS, iOS, Android)',
                  browserRequirements: 'Requires any modern web browser with JavaScript enabled',
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'USD',
                  },
                  featureList: [
                    'Smart XML-to-XSLT mapping generation from Source and Target XML samples',
                    '12 production-ready SAP CPI XSLT recipes including namespace stripping and sorting',
                    'Live in-browser XSLT execution preview and mapping confidence breakdown',
                    '100% client-side privacy — zero payload upload to external servers',
                  ],
                  creator: {
                    '@type': 'Organization',
                    name: 'ToolSAP',
                    url: 'https://toolsap.in/',
                  },
                },
                {
                  '@type': 'HowTo',
                  name: 'How to Generate & Test XSLT Online in 3 Steps',
                  description:
                    'Step-by-step guide to generating and testing XSLT mappings from XML samples in your browser for SAP Cloud Integration (CPI).',
                  step: [
                    {
                      '@type': 'HowToStep',
                      position: 1,
                      name: 'Provide Source & Target XML',
                      text: 'Paste or upload your Source XML and desired Target XML structure, or choose an SAP IDoc sample pair in Smart Mapping mode.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 2,
                      name: 'Generate XSLT or Pick a CPI Recipe',
                      text: 'Click Generate XSLT to build an inferred stylesheet and field mapping table, or load one of 12 enterprise SAP CPI XSLT recipes.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 3,
                      name: 'Run Live Transform & Export',
                      text: 'Preview the transformed XML immediately in the Preview tab, verify field confidence scores, and download your .xsl file.',
                    },
                  ],
                },
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://toolsap.in/' },
                    { '@type': 'ListItem', position: 2, name: 'Tools', item: 'https://toolsap.in/tools' },
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: 'XSLT Generator & Tester for SAP CPI',
                      item: 'https://toolsap.in/tools/xslt-generator',
                    },
                  ],
                },
                {
                  '@type': 'FAQPage',
                  mainEntity: [
                    {
                      '@type': 'Question',
                      name: 'How does the Smart XML-to-XSLT Generator work?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Provide a Source XML sample and a Target XML structure. ToolSAP automatically analyzes field names, nested hierarchies, and attributes, infers matching XPath mappings with confidence scores, and generates a clean XSLT 1.0, 2.0, or 3.0 stylesheet.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I use these XSLT stylesheets in SAP Cloud Integration (CPI)?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. ToolSAP includes SAP IDoc-to-Order mapping presets and 12 enterprise CPI XSLT recipes (including namespace stripping, empty tag removal, grouping, and sorting) ready to import into SAP Integration Suite XSLT Mapping steps.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How can I strip XML namespaces with XSLT in SAP CPI?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Switch to the Recipes mode or open the SAP CPI Recipes catalog and select "Strip Namespaces". You can test the stylesheet live against your XML payload in-browser before deploying to SAP CPI.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I test my own custom XSLT stylesheet directly?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. Switch to Direct Tester mode, paste your Source XML and custom XSLT code, and click "Run Transform Now" to preview the transformed XML output immediately.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Is my XML or XSLT data sent to an external server?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Never. Both XSLT generation and live XSLT execution run 100% client-side inside your browser. Sensitive ERP IDocs, SOAP envelopes, and business payloads stay completely private.',
                      },
                    },
                  ],
                },
              ],
            };
          } else if (route.canonical === '/tools/groovy-tester') {
            structuredData = {
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebApplication',
                  name: 'Free SAP CPI Groovy Script Tester & Simulator Online | ToolSAP',
                  alternateName: [
                    'Groovy Script Tester',
                    'SAP CPI Groovy Tester',
                    'SAP Integration Suite Groovy Simulator',
                    'CPI Groovy Online',
                  ],
                  url: fullCanonical,
                  description: route.description,
                  applicationCategory: 'DeveloperApplication',
                  operatingSystem: 'All (Windows, macOS, Linux, ChromeOS, iOS, Android)',
                  browserRequirements: 'Requires any modern web browser with JavaScript enabled',
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'USD',
                  },
                  featureList: [
                    'Authentic simulation of SAP CPI com.sap.gateway.ip.core.customdev.util.Message',
                    'In-browser XmlSlurper, XmlParser, JsonSlurper, MarkupBuilder, and messageLogFactory',
                    'Side-by-side Headers & Exchange Properties diff viewer (ADDED/MODIFIED/DELETED)',
                    'Groovy 2.4 vs 4.0 upgrade readiness linter and tenant-only API diagnostics',
                    '100% client-side privacy — zero script or payload ingestion',
                  ],
                  creator: {
                    '@type': 'Organization',
                    name: 'ToolSAP',
                    url: 'https://toolsap.in/',
                  },
                },
                {
                  '@type': 'HowTo',
                  name: 'How to Test SAP CPI Groovy Scripts Online in 3 Steps',
                  description:
                    'Step-by-step guide to simulating SAP Cloud Integration Groovy scripts, Camel headers, and exchange properties locally in your browser.',
                  step: [
                    {
                      '@type': 'HowToStep',
                      position: 1,
                      name: 'Choose a Template or Paste Script',
                      text: 'Load a ready-to-run SAP CPI Groovy template or paste your processData script into the editor.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 2,
                      name: 'Set Payload, Headers & Properties',
                      text: 'Configure test XML/JSON body data, Camel headers, and Exchange Properties, and choose Groovy 4.0.29 or 2.4.21.',
                    },
                    {
                      '@type': 'HowToStep',
                      position: 3,
                      name: 'Inspect Output, Diffs & Logs',
                      text: 'Click Run Script to inspect the transformed body, header/property diffs, console logs, and Groovy 4.0 upgrade diagnostics.',
                    },
                  ],
                },
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://toolsap.in/' },
                    { '@type': 'ListItem', position: 2, name: 'Tools', item: 'https://toolsap.in/tools' },
                    {
                      '@type': 'ListItem',
                      position: 3,
                      name: 'SAP CPI Groovy Script Tester',
                      item: 'https://toolsap.in/tools/groovy-tester',
                    },
                  ],
                },
                {
                  '@type': 'FAQPage',
                  mainEntity: [
                    {
                      '@type': 'Question',
                      name: 'How does the SAP CPI Groovy Script Tester simulate the Message object?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'ToolSAP provides an in-browser mock of com.sap.gateway.ip.core.customdev.util.Message supporting getBody(), setBody(), getHeaders(), setHeader(), getProperties(), setProperty(), and messageLogFactory attachments without needing an SAP CPI tenant.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Does it support XmlSlurper, XmlParser, and JsonSlurper in-browser?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. You can test XML parsing with XmlSlurper/XmlParser, JSON transformations with JsonSlurper/JsonOutput/JsonBuilder, MarkupBuilder XML generation, and date formatting directly inside your browser.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Can I check Groovy 2.4 to Groovy 4.0 upgrade readiness for SAP Integration Suite?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes. Select Groovy 4.0.29 or 2.4.21 runtime mode and inspect the Diagnostics tab to catch deprecated APIs, tenant-only services (like Value Mapping or Partner Directory), and compatibility warnings before upgrading iFlows.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'How can I see what headers or exchange properties my Groovy script changed?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'After clicking Run Script, open the "Headers & Properties Diff" or "Changes" tab in the right pane to see exact ADDED, MODIFIED, DELETED, and UNCHANGED headers and exchange properties side by side.',
                      },
                    },
                    {
                      '@type': 'Question',
                      name: 'Are my SAP CPI Groovy scripts and payloads kept private?',
                      acceptedAnswer: {
                        '@type': 'Answer',
                        text: 'Yes, 100% private. Script execution happens completely client-side inside a browser sandbox. Proprietary integration logic, payloads, and headers never leave your device.',
                      },
                    },
                  ],
                },
              ],
            };
          } else {
            structuredData = route.structuredDataType === 'WebApplication'
              ? {
                  '@context': 'https://schema.org',
                  '@type': 'WebApplication',
                  name: route.title,
                  url: fullCanonical,
                  description: route.description,
                  applicationCategory: 'DeveloperApplication',
                  operatingSystem: 'All',
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'USD',
                  },
                  creator: {
                    '@type': 'Organization',
                    name: 'ToolSAP',
                    url: 'https://toolsap.in/',
                  },
                }
              : {
                  '@context': 'https://schema.org',
                  '@type': 'Article',
                  headline: route.title,
                  url: fullCanonical,
                  description: route.description,
                  publisher: {
                    '@type': 'Organization',
                    name: 'ToolSAP',
                    url: 'https://toolsap.in/',
                  },
                };
          }

          const scriptTag = `\n    <!-- Page Specific Structured Data (JSON-LD) -->\n    <script type="application/ld+json">\n    ${JSON.stringify(structuredData, null, 2)}\n    </script>\n  `;
          html = html.replace('</head>', `${scriptTag}</head>`);
        }

        // 8. Replace noscript header & content
        let noscriptContent: string;
        if (route.canonical === '/tools/xml-validator') {
          noscriptContent = `
    <noscript>
      <header>
        <h1>XML Validator</h1>
        <p>Free browser-based XML validator and syntax checker for developers and SAP teams. Validate XML payloads online, check errors with line and column details, test XSD schemas, and auto-fix syntax for SAP CPI, BTP, and Integration Suite — no registration or file uploads.</p>
      </header>
      <main>
        <section>
          <h2>How to Validate XML Online Without Downloading Software</h2>
          <ol>
            <li><strong>Step 1: Paste Code or Load an XML File:</strong> Use the XML code validator editor to paste raw markup or upload an .xml, .xsd, .wsdl, or .soap file.</li>
            <li><strong>Step 2: Check XML for Errors Online:</strong> Inspect exact line numbers, column coordinates, and code snippets parsed locally in your browser.</li>
            <li><strong>Step 3: Auto-Fix or Validate Against XSD:</strong> Click Auto-Fix Common Errors to repair unclosed tags and bare ampersands, or switch to XSD Schema Validation mode.</li>
          </ol>
        </section>
        <section>
          <h2>XML Validator for SAP CPI, BTP &amp; Integration Suite</h2>
          <ul>
            <li><strong>SAP CPI &amp; Integration Suite:</strong> XML payload validator for SAP CPI to verify messages against XSD schemas before iFlow deployment.</li>
            <li><strong>SAP BTP, IDoc &amp; S/4HANA Payloads:</strong> Validate ORDERS05, INVOIC02, DESADV IDocs, SAP BTP service payloads, and OData XML responses without uploading files.</li>
            <li><strong>SOAP, WSDL &amp; B2B Schemas:</strong> Check SOAP 1.1/1.2 envelopes, WSDL contracts, cXML, UBL 2.1, and ISO 20022 SEPA XML.</li>
          </ul>
        </section>
        <section>
          <h2>Free Online XML Validator &amp; Syntax Checker Features</h2>
          <ul>
            <li><strong>XML Syntax Validator (W3C):</strong> Checks well-formedness, root elements, closing tags, nesting, and attribute quoting.</li>
            <li><strong>W3C XML Schema (XSD) Validation:</strong> Verify element sequences, required child tags, occurrences, and data types.</li>
            <li><strong>1-Click Auto-Fix Engine:</strong> Repairs common XML syntax errors with an audit diff.</li>
            <li><strong>XML Validator with Error Details:</strong> Exact line, column, and code snippet for each parser failure.</li>
            <li><strong>Validate Without Uploading Files:</strong> 100% browser-based validation with zero registration.</li>
            <li><strong>XML Validator for Developers &amp; SAP:</strong> Supports IDocs, SOAP envelopes, REST XML, namespaces, and CDATA.</li>
          </ul>
        </section>
        <section>
          <h2>Common XML Syntax Errors &amp; How Our Error Checker Detects Them</h2>
          <ul>
            <li><strong>Unescaped Characters:</strong> Bare ampersands (&amp;) must be encoded as &amp;amp;.</li>
            <li><strong>Tag Casing Discrepancies:</strong> Closing tags must match opening tags exactly in case sensitivity.</li>
            <li><strong>Unclosed Comments &amp; CDATA:</strong> Missing comment or CDATA delimiters break downstream parsing.</li>
          </ul>
        </section>
        <section>
          <h2>XML Validator FAQs — Syntax, XSD &amp; SAP CPI</h2>
          <dl>
            <dt><strong>What is an XML Validator and why is it important?</strong></dt>
            <dd>An XML validator (XML syntax checker or XML error checker) verifies whether an XML document follows W3C well-formedness rules and optional XSD schemas.</dd>
            <dt><strong>How do I validate XML online for free?</strong></dt>
            <dd>Paste XML into the editor or upload an .xml, .xsd, .wsdl, or .soap file to check if XML is valid with line and column error details.</dd>
            <dt><strong>Can I check if XML is valid without downloading software or registration?</strong></dt>
            <dd>Yes. ToolSAP is a browser-based XML validator requiring no downloads, plugins, registration, or file uploads.</dd>
            <dt><strong>What is the difference between Well-Formed XML and Valid XML?</strong></dt>
            <dd>Well-formed XML satisfies XML syntax rules; valid XML also conforms to an XSD schema definition.</dd>
            <dt><strong>How does the 1-Click Auto-Fix XML feature work?</strong></dt>
            <dd>Automatically repairs missing closing tags, unescaped ampersands, and unquoted attributes with an audit diff.</dd>
            <dt><strong>Is my XML payload secure and private without uploading files?</strong></dt>
            <dd>Yes. All checks execute locally in your browser with zero server uploads.</dd>
            <dt><strong>Can I validate XML against a custom XSD Schema?</strong></dt>
            <dd>Yes. Toggle to XSD Schema Validation mode and paste or edit your W3C XSD schema.</dd>
            <dt><strong>How does ToolSAP support XML validation in SAP CPI?</strong></dt>
            <dd>Helps prevent SAXParseException and HTTP 500 errors by validating SAP CPI payloads against XSD locally before deployment.</dd>
            <dt><strong>Does this XML validator work for SAP BTP and SAP Integration Suite?</strong></dt>
            <dd>Yes. Built for SAP developers working with SAP BTP, SAP Integration Suite, CPI, and PO/PI migrations.</dd>
            <dt><strong>Can I validate SAP IDoc XML, SOAP envelopes, and WSDL files?</strong></dt>
            <dd>Yes. Supports SAP IDocs, SOAP envelopes, WSDLs, OData XML, cXML, and UBL 2.1.</dd>
          </dl>
        </section>
        <section>
          <h2>Explore More Free SAP &amp; XML Developer Tools</h2>
          <nav>
            <a href="/">ToolSAP Home</a> |
            <a href="/tools">All Tools</a> |
            <a href="/tools/xml-formatter">Free XML Formatter</a> |
            <a href="/tools/xml-to-xsd">XML to XSD Generator</a> |
            <a href="/tools/xpath-tester">XPath Tester</a> |
            <a href="/tools/xslt-generator">XSLT Generator</a> |
            <a href="/tools/groovy-tester">Groovy Script Tester</a> |
            <a href="/learning">SAP Learning Hub</a> |
            <a href="/about">About ToolSAP</a>
          </nav>
        </section>
      </main>
      <p>ToolSAP provides developer tools and practical learning for SAP developers. Please enable JavaScript to run this application.</p>
    </noscript>`;
        } else if (route.canonical === '/tools/xml-formatter') {
          noscriptContent = `
    <noscript>
      <header>
        <h1>Best Free XML Formatter Online — Beautify, Pretty Print &amp; Minify XML | ToolSAP</h1>
        <p>Best free online XML formatter and beautifier. Pretty print, indent, tidy, and safely minify XML code with 100% in-browser privacy. Fast, secure, and preserves CDATA, entities &amp; SAP IDocs.</p>
      </header>
      <main>
        <section>
          <h2>How to Format &amp; Beautify XML Online in 3 Easy Steps</h2>
          <ol>
            <li><strong>Step 1: Paste or Upload XML:</strong> Paste raw XML markup into the code editor or upload an .xml, .xsd, or .wsdl file up to 5 MB.</li>
            <li><strong>Step 2: Choose Indentation Options:</strong> Select 2-space or 4-space tab widths and double or single quotes using the toolbar.</li>
            <li><strong>Step 3: Format XML or Minify:</strong> Click Format XML for pretty print indentation, or click Minify to compress payload size. Copy or download output instantly.</li>
          </ol>
        </section>
        <section>
          <h2>Free Online XML Formatter Capabilities</h2>
          <ul>
            <li><strong>W3C Pretty Print Formatting:</strong> Clean indentation and alignment adhering to W3C specifications.</li>
            <li><strong>Safe XML Minification:</strong> Removes whitespace and line breaks while preserving data.</li>
            <li><strong>100% In-Browser Privacy:</strong> All processing is executed client-side without server transmission.</li>
            <li><strong>CDATA &amp; Entity Integrity:</strong> Strict protection for CDATA sections, DTD subsets, and special entities.</li>
            <li><strong>Customizable Indentation:</strong> Toggle between 2 spaces and 4 spaces.</li>
            <li><strong>Syntax Error Auto-Detection:</strong> Instant error warnings with 1-click XML Validator repair.</li>
          </ul>
        </section>
        <section>
          <h2>Popular XML Formats, Payloads &amp; Schemas Supported</h2>
          <ul>
            <li><strong>SOAP &amp; Web Services:</strong> SOAP 1.1 / 1.2 Envelopes, WSDL contracts, XML-RPC, REST XML.</li>
            <li><strong>SAP &amp; Enterprise Integration:</strong> SAP IDocs (ORDERS, INVOIC, DESADV), SAP CPI, SAP Integration Suite, S/4HANA OData XML.</li>
            <li><strong>B2B &amp; E-Invoicing Standards:</strong> cXML punchout catalogs, UBL 2.1 electronic invoices, ebXML.</li>
            <li><strong>Web Standards &amp; Vector Graphics:</strong> SVG graphics, RSS 2.0 &amp; Atom feeds, XML sitemaps, XHTML.</li>
            <li><strong>Developer &amp; Build Configurations:</strong> Maven pom.xml, AndroidManifest.xml, web.xml, Spring XML beans.</li>
            <li><strong>Banking &amp; Financial Payloads:</strong> ISO 20022, SEPA credit transfer (pain.001), bank statements (camt.053).</li>
          </ul>
        </section>
        <section>
          <h2>ToolSAP vs. Typical Online XML Formatters</h2>
          <p>Unlike other formatters that upload private data to third-party servers, ToolSAP runs 100% in your browser. It strictly preserves CDATA sections, internal DTD subsets, and escaped entities (&amp;amp;) without data corruption, and links directly to our XML Validator for 1-click syntax auto-repair.</p>
        </section>
        <section>
          <h2>100+ Supported XML Formatter Queries &amp; Everyday Use Cases</h2>
          <p><strong>General Searches:</strong> xml formatter, xml formatter online, free xml formatter, best xml formatter, xml beautifier, pretty print xml, xml prettifier, xml indenter, xml tidy, xml cleaner, online xml viewer, format xml string, unminify xml, expand xml.</p>
          <p><strong>Developer Searches:</strong> client side xml formatter, private xml formatter, secure xml beautifier, large xml file formatter, xml minifier, strip whitespace xml, cdata xml formatter, xml namespaces formatter, auto format xml payload.</p>
          <p><strong>SAP &amp; Enterprise Searches:</strong> sap xml formatter, sap cpi xml beautifier, sap integration suite xml formatter, sap idoc xml formatter, soap envelope beautifier, wsdl formatter online, xsd schema formatter, cxml formatter, ubl xml formatter.</p>
          <p><strong>Standards &amp; Configs:</strong> svg formatter online, rss feed formatter, atom feed beautifier, kml formatter online, gpx formatter online, maven pom xml formatter, android manifest xml formatter, sepa xml formatter.</p>
        </section>
        <section>
          <h2>XML Pretty Print vs. XML Minification</h2>
          <p><strong>XML Formatting (Pretty Print):</strong> Adds standardized indentation and newlines to maximize human readability for development and debugging.</p>
          <p><strong>XML Minification (Compress):</strong> Removes unnecessary whitespace to reduce file size by 30% to 60% for faster network transmission.</p>
        </section>
        <section>
          <h2>Frequently Asked Questions (FAQ)</h2>
          <dl>
            <dt><strong>What is an XML Formatter and why should I use it?</strong></dt>
            <dd>An XML Formatter organizes raw, minified, or unindented XML markup with standard indentation, line breaks, and tag alignment according to W3C specifications.</dd>
            <dt><strong>How do I format or pretty print XML online for free?</strong></dt>
            <dd>Paste your XML code directly into ToolSAP, select 2 or 4 spaces indentation, and click Format XML.</dd>
            <dt><strong>What is the difference between XML Formatting (Pretty Print) and Minification?</strong></dt>
            <dd>Formatting adds indentation for human readability; minification strips whitespace for compact file size and faster transmission.</dd>
            <dt><strong>Does this formatter preserve XML CDATA blocks, DTD subsets, and special entities?</strong></dt>
            <dd>Yes. ToolSAP preserves CDATA sections, DTD internal subsets, and escaped entities without alteration.</dd>
            <dt><strong>Is my XML payload private and secure when formatting online?</strong></dt>
            <dd>Yes, 100% private. All processing runs locally in your browser with zero server uploads.</dd>
            <dt><strong>Can I format SAP IDoc XML, SOAP envelopes, and enterprise integration payloads?</strong></dt>
            <dd>Yes! ToolSAP is specifically engineered for enterprise developers working with SAP Cloud Integration (CPI), SAP Integration Suite, SOAP web services, WSDLs, and B2B standards like cXML and UBL 2.1.</dd>
            <dt><strong>How do I format XML strings from REST APIs or command-line outputs (cURL, Postman)?</strong></dt>
            <dd>Copy the raw XML response from Postman or cURL, paste it directly into ToolSAP, and click Format XML.</dd>
            <dt><strong>What happens if my XML contains syntax errors?</strong></dt>
            <dd>ToolSAP alerts you to syntax issues and provides a 1-click redirect to our XML Validator tool preloaded with your XML for auto-repair.</dd>
          </dl>
        </section>
        <section>
          <h2>Explore More Free Developer Tools</h2>
          <nav>
            <a href="/">ToolSAP Home</a> |
            <a href="/tools">All Tools</a> |
            <a href="/tools/xml-validator">Free XML Validator</a> |
            <a href="/tools/xml-to-xsd">XML to XSD Generator</a> |
            <a href="/tools/xpath-tester">XPath Tester</a> |
            <a href="/learning">SAP Learning Hub</a> |
            <a href="/about">About ToolSAP</a>
          </nav>
        </section>
      </main>
      <p>ToolSAP provides developer tools and practical learning for SAP developers. Please enable JavaScript to run this application.</p>
    </noscript>`;
        } else if (route.canonical === '/tools/xml-to-xsd') {
          noscriptContent = `
    <noscript>
      <header>
        <h1>Free XML to XSD Converter &amp; Generator Online for SAP | ToolSAP</h1>
        <p>Free online XML to XSD converter and W3C XSD 1.0 schema generator. Transform or convert sample XML payloads into strict, valid XSD schemas with smart type inference, leading-zero protection, multi-namespace support, and 100% client-side privacy for developers, SAP CPI, SAP BTP, and Integration Suite — no registration or file uploads.</p>
      </header>
      <main>
        <section>
          <h2>How to Convert XML to XSD Schema Online in 3 Steps</h2>
          <ol>
            <li><strong>Step 1: Paste or Upload Sample XML:</strong> Paste raw XML into the editor, load our SAP Purchase Order sample, or upload an .xml file up to 5 MB.</li>
            <li><strong>Step 2: Generate W3C XSD 1.0 Schema:</strong> Click Generate XSD. Our XML to XSD converter analyzes repeating elements, preserves namespaces, protects leading zeros, and infers deterministic content models.</li>
            <li><strong>Step 3: Review Design Notes &amp; Download .xsd:</strong> Review severity-classified schema advisories (Error, Warning, Informational), optionally inspect Technical Details, then copy or download the .xsd file for SAP Integration Suite or XML validation.</li>
          </ol>
        </section>
        <section>
          <h2>Using Generated XSD Schemas in SAP Cloud Integration (CPI)</h2>
          <ul>
            <li><strong>SAP CPI Message Mapping:</strong> Convert REST, OData, or third-party XML responses into W3C XSD 1.0 schemas ready for visual source and target mappings.</li>
            <li><strong>SAP RFC, BAPI &amp; IDoc Compatibility:</strong> Automatically detects unqualified local child elements under a root namespace and generates <code>elementFormDefault="unqualified"</code> when needed.</li>
            <li><strong>Cardinality-Safe Ordering (Prefix-Factored Trie):</strong> When sample records present fields in different orders, ToolSAP generates deterministic factored sequence alternatives instead of overly permissive repeating <code>xsd:choice</code> blocks — keeping mandatory fields mandatory and preventing duplicate singleton fields.</li>
            <li><strong>Severity-Classified Advisories:</strong> Separates actual errors from actionable warnings (such as string-widened empty tags or <code>xsi:nil="true"</code> requirements) and automatically handled informational design notes.</li>
          </ul>
        </section>
        <section>
          <h2>Smart XML-to-XSD Type Inference Reference</h2>
          <table>
            <thead>
              <tr>
                <th>Sample XML Pattern</th>
                <th>Inferred XSD Rule</th>
                <th>Why It Matters</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>&lt;EBELN&gt;00004500019283&lt;/EBELN&gt;</code></td>
                <td><code>xs:string</code></td>
                <td>Protects significant leading zeros on PO, material, tax, and bank account IDs.</td>
              </tr>
              <tr>
                <td><code>&lt;CreationDate&gt;2026-02-28&lt;/CreationDate&gt;</code></td>
                <td><code>xs:date</code></td>
                <td>Validates ISO date format instead of leaving dates untyped.</td>
              </tr>
              <tr>
                <td><code>&lt;NetAmount&gt;1250.50&lt;/NetAmount&gt;</code></td>
                <td><code>xs:decimal</code></td>
                <td>Enforces valid decimal formatting on amounts and quantities.</td>
              </tr>
              <tr>
                <td><code>&lt;Discount&gt;10&lt;/Discount&gt;</code> + <code>&lt;Discount/&gt;</code></td>
                <td><code>Widen to xs:string</code> or <code>Keep Type + nillable="true"</code></td>
                <td>Accepts bare empty tags in Widen mode, or enforces numeric type when senders emit <code>xsi:nil="true"</code>.</td>
              </tr>
              <tr>
                <td><code>&lt;ns0:PurchaseOrder xmlns:ns0="..."&gt;&lt;BUKRS&gt;0001&lt;/BUKRS&gt;</code></td>
                <td><code>elementFormDefault="unqualified"</code></td>
                <td>Matches SAP RFC/BAPI payloads where only the root element is namespace-qualified.</td>
              </tr>
              <tr>
                <td>Multi-record varying field order</td>
                <td>Factored <code>xs:choice</code> of <code>xs:sequence</code> branches</td>
                <td>Allows observed orders while rejecting missing or duplicate mandatory elements.</td>
              </tr>
            </tbody>
          </table>
        </section>
        <section>
          <h2>Frequently Asked Questions (FAQ)</h2>
          <dl>
            <dt><strong>How do I convert XML to an XSD schema online for free?</strong></dt>
            <dd>Paste your XML into ToolSAP and click Generate XSD to produce a valid W3C XSD 1.0 schema ready to copy or download.</dd>
            <dt><strong>Does this XML to XSD generator preserve leading zeros like 00123 or PO numbers?</strong></dt>
            <dd>Yes. Values with significant leading zeros remain xs:string instead of being converted to xs:integer.</dd>
            <dt><strong>How does the generator handle repeating XML elements and varying field order?</strong></dt>
            <dd>ToolSAP merges repeating elements into one complexType and uses factored, deterministic XSD 1.0 sequence alternatives so mandatory fields stay required while observed element orders remain valid.</dd>
            <dt><strong>What is the difference between Widen to String and Keep Type + nillable="true"?</strong></dt>
            <dd>Widen to String accepts bare empty tags like &lt;TaxAmount/&gt; alongside numeric values. Keep Type + nillable="true" preserves strict xs:decimal validation, which requires empty values in XML payloads to include xsi:nil="true".</dd>
            <dt><strong>Can I import the generated .xsd file directly into SAP Cloud Integration (CPI)?</strong></dt>
            <dd>Yes. The W3C XSD 1.0 output is designed to import cleanly under Resources → Schemas in SAP Integration Suite / CPI.</dd>
            <dt><strong>Is my XML payload secure and private during XSD generation?</strong></dt>
            <dd>Yes, 100% private. All processing executes locally in your browser with zero server uploads.</dd>
            <dt><strong>How can I test or validate XML payloads against the generated XSD schema?</strong></dt>
            <dd>Open ToolSAP’s XML Validator tool and switch to XSD Schema Validation mode to test payloads against your generated schema.</dd>
          </dl>
        </section>
        <section>
          <h2>Explore More Free SAP &amp; XML Developer Tools</h2>
          <nav>
            <a href="/">ToolSAP Home</a> |
            <a href="/tools">All Tools</a> |
            <a href="/tools/xml-validator">Free XML Validator</a> |
            <a href="/tools/xml-formatter">Free XML Formatter</a> |
            <a href="/tools/xpath-tester">XPath Tester</a> |
            <a href="/tools/xslt-generator">XSLT Generator</a> |
            <a href="/tools/groovy-tester">Groovy Script Tester</a> |
            <a href="/learning">SAP Learning Hub</a> |
            <a href="/about">About ToolSAP</a>
          </nav>
        </section>
      </main>
      <p>ToolSAP provides developer tools and practical learning for SAP developers. Please enable JavaScript to run this application.</p>
    </noscript>`;
        } else if (route.canonical === '/tools/xpath-tester') {
          noscriptContent = `
    <noscript>
      <header>
        <h1>Free XPath 3.1 &amp; 1.0 Tester for SAP CPI &amp; XML Online | ToolSAP</h1>
        <p>Free browser-based XPath tester and online XPath evaluator for XML documents. Test XPath 3.1 and strict XPath 1.0 expressions, inspect namespaces, export well-formed XML or typed JSON, and debug SAP Cloud Integration (CPI) Content-Based Routers, Splitters, and Content Modifiers — 100% client-side with no uploads or registration.</p>
      </header>
      <main>
        <section>
          <h2>How to Test XPath Expressions Online in 3 Steps</h2>
          <ol>
            <li><strong>Step 1: Paste XML or Upload a File:</strong> Paste any XML, SOAP, XSD, or SAP IDoc payload, or upload an .xml, .txt, .soap, or .xsd file up to 5 MiB.</li>
            <li><strong>Step 2: Choose XPath 3.1 or 1.0 (CPI) &amp; Evaluate:</strong> Enter your XPath expression, toggle between XPath 3.1 and strict XPath 1.0 (CPI), optionally pick an explicit Return Type (Auto-Detect, Nodeset, String, Number, Boolean), and click Evaluate.</li>
            <li><strong>Step 3: Inspect Results, XML, JSON &amp; Namespaces:</strong> Review clean matched values, expand Technical Details for node types and replayable XPath paths, or copy and export well-formed XML (&lt;XPathResults&gt;) and typed JSON output.</li>
          </ol>
        </section>
        <section>
          <h2>XPath Tester Features for Developers &amp; SAP CPI Teams</h2>
          <ul>
            <li><strong>Dual Engine Evaluation (XPath 3.1 &amp; XPath 1.0):</strong> Run modern XPath 3.1 queries via FontoXPath (maps, arrays, sequences, simple map operator <code>!</code>, <code>upper-case()</code>, <code>avg()</code>) or switch to strict browser-native XPath 1.0 mode for SAP CPI compatibility testing.</li>
            <li><strong>Full XML Namespace Support:</strong> Read-only Namespace Inspector detects default (<code>xmlns="..."</code>) and prefixed namespaces automatically. Use the built-in <code>dft:</code> alias for default namespaces or the 1-click Namespace-Agnostic converter (<code>local-name()</code>).</li>
            <li><strong>Typed JSON &amp; Well-Formed XML Export:</strong> Preserves native JSON types for numbers, booleans, strings, sequences, arrays, maps, and empty sequences <code>()</code>. Single-node and multi-node XML exports produce standalone, well-formed XML 1.0 with preserved namespaces.</li>
            <li><strong>Explicit Return Type Casting:</strong> Switch between Auto-Detect, Nodeset, String, Number (with strict <code>FORG0001</code> validation on non-numeric values), and Boolean modes.</li>
            <li><strong>100% Client-Side Privacy &amp; XXE Safety:</strong> All XML parsing and XPath evaluation happen locally inside your browser with external DTD/XXE entity declarations blocked and zero network payload uploads.</li>
          </ul>
        </section>
        <section>
          <h2>XPath 1.0 vs XPath 3.1 Quick Comparison</h2>
          <table>
            <thead>
              <tr>
                <th>Feature / Function</th>
                <th>XPath 1.0 (CPI)</th>
                <th>XPath 3.1</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Basic paths, attributes &amp; axes (<code>//Order/@id</code>, <code>preceding-sibling::</code>)</td>
                <td>Supported</td>
                <td>Supported</td>
              </tr>
              <tr>
                <td>Core aggregates &amp; strings (<code>count()</code>, <code>sum()</code>, <code>contains()</code>, <code>normalize-space()</code>)</td>
                <td>Supported</td>
                <td>Supported</td>
              </tr>
              <tr>
                <td>Case &amp; modern string functions (<code>upper-case()</code>, <code>lower-case()</code>, <code>ends-with()</code>)</td>
                <td>Not supported</td>
                <td>Supported</td>
              </tr>
              <tr>
                <td>Sequences, Maps &amp; Arrays (<code>()</code>, <code>map {}</code>, <code>array {}</code>, <code>[]</code>)</td>
                <td>Not supported</td>
                <td>Supported</td>
              </tr>
              <tr>
                <td>Simple map operator (<code>!</code>), <code>avg()</code>, conditionals (<code>if / then / else</code>)</td>
                <td>Not supported</td>
                <td>Supported</td>
              </tr>
            </tbody>
          </table>
        </section>
        <section>
          <h2>Common XPath Expression Examples</h2>
          <ul>
            <li><strong>Select attribute values:</strong> <code>//Order/@status</code></li>
            <li><strong>Filter with numeric predicate:</strong> <code>//E1EDP01[number(MENGE) &gt;= 50]/POSEX</code></li>
            <li><strong>Default namespace query:</strong> <code>//dft:OrderID/text()</code></li>
            <li><strong>Namespace-agnostic lookup:</strong> <code>//*[local-name() = 'OrderID']</code></li>
            <li><strong>Case-insensitive match (XPath 3.1):</strong> <code>//Order[starts-with(upper-case(normalize-space(Customer)), 'ACME')]/OrderID/text()</code></li>
            <li><strong>Count &amp; average (XPath 3.1):</strong> <code>count(//Item)</code> and <code>avg(//Item/Quantity ! number(.))</code></li>
            <li><strong>Reverse-axis sibling lookup:</strong> <code>//Item[@sku = 'B']/preceding-sibling::Item[1]/@sku</code></li>
            <li><strong>Construct XPath 3.1 Map or Array:</strong> <code>array { //Order/OrderID ! string(.) }</code></li>
          </ul>
        </section>
        <section>
          <h2>Frequently Asked Questions (FAQ)</h2>
          <dl>
            <dt><strong>Should I use XPath 1.0 or XPath 3.1 for SAP Cloud Integration (CPI)?</strong></dt>
            <dd>Use XPath 1.0 (CPI) mode when testing conditions for SAP Cloud Integration Content-Based Routers, Splitters, or Content Modifiers, because SAP CPI uses XPath 1.0 natively. Use XPath 3.1 mode for modern string, regex (matches), and sequence functions.</dd>
            <dt><strong>Why does my XPath return 0 matches when the XML has a default namespace (xmlns="...")?</strong></dt>
            <dd>In XPath 1.0, unprefixed tag names only match elements without a namespace. ToolSAP automatically registers default namespaces under the dft: prefix (e.g., //dft:Item), or you can click Namespace-Agnostic to rewrite the query using local-name().</dd>
            <dt><strong>How do I test XPath expressions on SAP IDoc XML or SOAP envelopes?</strong></dt>
            <dd>Paste your XML payload or upload an .xml, .soap, .txt, or .xsd file. Enter expressions like //E1EDP01[number(MENGE) &gt; 10] and click Evaluate to inspect matched nodes in Results, XML, or JSON format.</dd>
            <dt><strong>Can I extract XPath results as JSON or well-formed XML?</strong></dt>
            <dd>Yes. Switch between the Results, XML, and JSON tabs to copy individual values, replayable paths, standalone well-formed XML documents, or type-preserving JSON output.</dd>
            <dt><strong>Is my XML document uploaded to a server during XPath testing?</strong></dt>
            <dd>No. All XPath 1.0 and 3.1 parsing and evaluation execute 100% locally in your browser. Your XML payloads, SAP messages, and customer records never leave your device.</dd>
          </dl>
        </section>
        <section>
          <h2>Explore More Free SAP &amp; XML Developer Tools</h2>
          <nav>
            <a href="/">ToolSAP Home</a> |
            <a href="/tools">All Tools</a> |
            <a href="/tools/xml-formatter">XML Formatter</a> |
            <a href="/tools/xml-validator">XML Validator</a> |
            <a href="/tools/xml-to-xsd">XML to XSD Generator</a> |
            <a href="/tools/xslt-generator">XSLT Generator</a> |
            <a href="/tools/groovy-tester">Groovy Script Tester</a> |
            <a href="/learning">SAP Learning Hub</a>
          </nav>
        </section>
      </main>
      <p>ToolSAP provides developer tools and practical learning for SAP developers. Please enable JavaScript to run this application.</p>
    </noscript>`;
        } else if (route.canonical === '/tools/xslt-generator') {
          noscriptContent = `
    <noscript>
      <header>
        <h1>Free XSLT Generator &amp; Tester for SAP CPI &amp; XML Online | ToolSAP</h1>
        <p>Generate XSLT transformations from source and target XML samples with live in-browser testing, 12 enterprise SAP CPI recipes, and namespace stripping.</p>
      </header>
      <main>
        <section>
          <h2>How to Generate &amp; Test XSLT Online in 3 Steps</h2>
          <ol>
            <li><strong>Step 1: Provide Source &amp; Target XML:</strong> Paste Source and Target XML samples or load an SAP IDoc mapping pair.</li>
            <li><strong>Step 2: Generate XSLT or Pick a CPI Recipe:</strong> Generate an inferred XSLT 1.0/2.0/3.0 stylesheet or pick from 12 enterprise SAP CPI recipes.</li>
            <li><strong>Step 3: Run Live Transform &amp; Export:</strong> Preview transformed XML in-browser and download the .xsl stylesheet.</li>
          </ol>
        </section>
        <section>
          <h2>Frequently Asked Questions (FAQ)</h2>
          <dl>
            <dt><strong>Can I use these XSLT stylesheets in SAP Cloud Integration (CPI)?</strong></dt>
            <dd>Yes. Includes SAP IDoc presets and 12 enterprise CPI recipes including Strip Namespaces, Sorting, and Empty Tag Removal.</dd>
            <dt><strong>Is my XML or XSLT data sent to an external server?</strong></dt>
            <dd>Never. Both XSLT generation and live execution run 100% client-side in your browser.</dd>
          </dl>
        </section>
        <section>
          <h2>Explore More Free SAP &amp; XML Developer Tools</h2>
          <nav>
            <a href="/">ToolSAP Home</a> |
            <a href="/tools">All Tools</a> |
            <a href="/tools/xml-formatter">XML Formatter</a> |
            <a href="/tools/xml-validator">XML Validator</a> |
            <a href="/tools/xml-to-xsd">XML to XSD Generator</a> |
            <a href="/tools/xpath-tester">XPath Tester</a> |
            <a href="/tools/groovy-tester">Groovy Script Tester</a> |
            <a href="/learning">SAP Learning Hub</a>
          </nav>
        </section>
      </main>
      <p>ToolSAP provides developer tools and practical learning for SAP developers. Please enable JavaScript to run this application.</p>
    </noscript>`;
        } else if (route.canonical === '/tools/groovy-tester') {
          noscriptContent = `
    <noscript>
      <header>
        <h1>Free SAP CPI Groovy Script Tester &amp; Simulator Online | ToolSAP</h1>
        <p>Test and debug SAP Cloud Integration (CPI) Groovy scripts locally in your browser. Simulate Message bodies, headers, exchange properties, XmlSlurper, JsonSlurper, and upgrade linting.</p>
      </header>
      <main>
        <section>
          <h2>How to Test SAP CPI Groovy Scripts Online in 3 Steps</h2>
          <ol>
            <li><strong>Step 1: Choose a Template or Paste Script:</strong> Load an SAP CPI Groovy template or paste your processData(Message message) script.</li>
            <li><strong>Step 2: Set Payload, Headers &amp; Properties:</strong> Configure XML/JSON body data, Camel headers, and Exchange Properties.</li>
            <li><strong>Step 3: Inspect Output, Diffs &amp; Logs:</strong> Run the script to view transformed output, header/property diffs, and Groovy 4.0 upgrade diagnostics.</li>
          </ol>
        </section>
        <section>
          <h2>Frequently Asked Questions (FAQ)</h2>
          <dl>
            <dt><strong>How does the SAP CPI Groovy Script Tester simulate the Message object?</strong></dt>
            <dd>Mocks com.sap.gateway.ip.core.customdev.util.Message (getBody, setBody, getHeaders, setHeader, getProperties, setProperty, messageLogFactory) in-browser.</dd>
            <dt><strong>Can I check Groovy 2.4 to Groovy 4.0 upgrade readiness?</strong></dt>
            <dd>Yes. Toggle runtime versions and review the Diagnostics tab for deprecated APIs and tenant-only service warnings.</dd>
            <dt><strong>Are my SAP CPI Groovy scripts and payloads kept private?</strong></dt>
            <dd>Yes, 100% private. Script execution happens completely client-side inside your browser sandbox.</dd>
          </dl>
        </section>
        <section>
          <h2>Explore More Free SAP &amp; XML Developer Tools</h2>
          <nav>
            <a href="/">ToolSAP Home</a> |
            <a href="/tools">All Tools</a> |
            <a href="/tools/xml-formatter">XML Formatter</a> |
            <a href="/tools/xml-validator">XML Validator</a> |
            <a href="/tools/xml-to-xsd">XML to XSD Generator</a> |
            <a href="/tools/xpath-tester">XPath Tester</a> |
            <a href="/tools/xslt-generator">XSLT Generator</a> |
            <a href="/learning">SAP Learning Hub</a>
          </nav>
        </section>
      </main>
      <p>ToolSAP provides developer tools and practical learning for SAP developers. Please enable JavaScript to run this application.</p>
    </noscript>`;
        } else {
          noscriptContent = `
    <noscript>
      <header>
        <h1>${escapedTitle}</h1>
        <p>${escapedDesc}</p>
      </header>
      <main>
        <section>
          <h2>About this Tool / Resource</h2>
          <p>${escapedDesc}</p>
          <nav>
            <a href="/">ToolSAP Home</a>
            <a href="/tools">All Developer Tools</a>
            <a href="/tools/xml-formatter">XML Formatter</a>
            <a href="/tools/xml-validator">XML Validator</a>
            <a href="/tools/xml-to-xsd">XML to XSD Generator</a>
            <a href="/tools/xpath-tester">XPath Tester</a>
            <a href="/tools/xslt-generator">XSLT Generator</a>
            <a href="/tools/groovy-tester">Groovy Script Tester</a>
            <a href="/learning">Learning Hub</a>
            <a href="/about">About</a>
          </nav>
        </section>
      </main>
      <p>ToolSAP provides developer tools and practical learning for SAP developers. Please enable JavaScript to run this application.</p>
    </noscript>`;
        }

        html = html.replace(/<noscript>[\s\S]*?<\/noscript>/i, noscriptContent);

        // Write output
        if (route.canonical === '/' || route.path === '/') {
          fs.writeFileSync(indexPath, html, 'utf-8');
          console.log(`  ✓ Prerendered [ / ] -> dist/index.html`);
        } else {
          const relPath = route.canonical.replace(/^\//, '');
          const targetHtmlFile = path.join(distDir, `${relPath}.html`);
          const targetDir = path.dirname(targetHtmlFile);

          fs.mkdirSync(targetDir, { recursive: true });
          fs.writeFileSync(targetHtmlFile, html, 'utf-8');
          console.log(`  ✓ Prerendered [ ${route.canonical} ] -> dist/${relPath}.html`);
        }
      }

      console.log(`[seo-prerender] Successfully generated static SEO pages for all ${routes.length} routes!`);

      // ── Auto-update vercel.json (both root and client/) with explicit rewrites ──
      // Vercel's catch-all rewrite "/(.*)" → "/index.html" intercepts requests before
      // cleanUrls can resolve them to their static .html files. By adding explicit
      // rewrites for every prerendered route *before* the catch-all, Vercel will serve
      // the correct per-page HTML (with unique title, description, canonical, JSON-LD)
      // instead of the generic homepage index.html.
      const rootVercelPath = path.resolve(import.meta.dirname, '../../vercel.json');
      const clientVercelPath = path.resolve(import.meta.dirname, '../vercel.json');
      const vercelConfigPaths = [rootVercelPath, clientVercelPath];

      // Build explicit rewrites for every prerendered non-homepage route
      const prerenderRewrites = routes
        .filter((r) => r.path !== '/' && r.canonical !== '/')
        .map((r) => {
          const cleanPath = r.canonical.replace(/^\//, '');
          return {
            source: r.canonical,
            destination: `/${cleanPath}.html`,
          };
        });

      // SPA catch-all fallback (must be last)
      const spaFallback = { source: '/(.*)', destination: '/index.html' };

      for (const vercelPath of vercelConfigPaths) {
        if (fs.existsSync(vercelPath)) {
          try {
            const vercelConfig = JSON.parse(fs.readFileSync(vercelPath, 'utf-8'));
            vercelConfig.cleanUrls = true;
            vercelConfig.trailingSlash = false;
            vercelConfig.rewrites = [...prerenderRewrites, spaFallback];

            fs.writeFileSync(vercelPath, JSON.stringify(vercelConfig, null, 2) + '\n', 'utf-8');
            const displayPath = path.relative(path.resolve(import.meta.dirname, '../..'), vercelPath) || 'vercel.json';
            console.log(`[seo-prerender] Updated ${displayPath} with ${prerenderRewrites.length} explicit rewrites + SPA fallback.`);
          } catch (err) {
            console.warn(`[seo-prerender] Warning: Could not update ${vercelPath}:`, err);
          }
        }
      }

      console.log(`[seo-prerender] Done!\n`);
    },
  };
}
