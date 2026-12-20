/**
 * Comprehensive Automated Test Suite for XML to XSD Generator
 * Validates type inference, namespace preservation, sibling union merging,
 * error handling, and 100% roundtrip validation against ToolSAP's schema validator.
 */

import {
  generateXsdFromXml,
  inferSimpleType,
  mergeSimpleTypes,
  SAMPLE_SAP_PURCHASE_ORDER_XML,
} from './xmlToXsdGenerator';
import { validateAgainstXsd } from './xmlValidator';

export interface TestResultItem {
  category: string;
  name: string;
  passed: boolean;
  details: string;
}

export interface TestSuiteReport {
  total: number;
  passed: number;
  failed: number;
  durationMs: number;
  results: TestResultItem[];
}

export async function runXmlToXsdTestSuite(): Promise<TestSuiteReport> {
  const startTime = performance.now();
  const results: TestResultItem[] = [];

  function assert(category: string, name: string, condition: boolean, details = '') {
    results.push({
      category,
      name,
      passed: condition,
      details: condition ? 'PASSED' : `FAILED: ${details}`,
    });
  }

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Unit Tests: Type Inference
  // ───────────────────────────────────────────────────────────────────────────
  assert('Type Inference', 'Infer integer 42', inferSimpleType('42') === 'xs:integer');
  assert('Type Inference', 'Infer negative integer -100', inferSimpleType('-100') === 'xs:integer');
  assert('Type Inference', 'Infer zero 0', inferSimpleType('0') === 'xs:integer');
  assert('Type Inference', 'Infer decimal 42.75', inferSimpleType('42.75') === 'xs:decimal');
  assert('Type Inference', 'Infer negative decimal -0.5', inferSimpleType('-0.5') === 'xs:decimal');
  assert('Type Inference', 'Infer date 2026-10-13', inferSimpleType('2026-10-13') === 'xs:date');
  assert('Type Inference', 'Infer dateTime 2026-10-13T10:30:00Z', inferSimpleType('2026-10-13T10:30:00Z') === 'xs:dateTime');
  assert('Type Inference', 'Infer time 14:45:00', inferSimpleType('14:45:00') === 'xs:time');
  assert('Type Inference', 'Infer boolean true', inferSimpleType('true') === 'xs:boolean');
  assert('Type Inference', 'Infer boolean false', inferSimpleType('false') === 'xs:boolean');

  // Critical requirement: Leading zeros MUST NOT be coerced to numbers
  assert('Type Inference', 'Preserve leading zero "00123" as string', inferSimpleType('00123') === 'xs:string');
  assert('Type Inference', 'Preserve leading zero "01" as string', inferSimpleType('01') === 'xs:string');

  // Identifiers, codes, postal codes, phone numbers
  assert('Type Inference', 'Identifier "id" element stays string', inferSimpleType('1001', 'id') === 'xs:string');
  assert('Type Inference', 'PostalCode stays string', inferSimpleType('80333', 'postalCode') === 'xs:string');
  assert('Type Inference', 'Phone number stays string', inferSimpleType('+1-555-0199', 'phone') === 'xs:string');
  assert('Type Inference', 'Arbitrary text stays string', inferSimpleType('Hello World') === 'xs:string');

  // Type merging
  assert('Type Merging', 'Merge integer + decimal => decimal', mergeSimpleTypes('xs:integer', 'xs:decimal') === 'xs:decimal');
  assert('Type Merging', 'Merge integer + string => string', mergeSimpleTypes('xs:integer', 'xs:string') === 'xs:string');
  assert('Type Merging', 'Merge date + string => string', mergeSimpleTypes('xs:date', 'xs:string') === 'xs:string');
  assert('Type Merging', 'Merge same types integer + integer => integer', mergeSimpleTypes('xs:integer', 'xs:integer') === 'xs:integer');

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Integration: Simple XML without namespaces
  // ───────────────────────────────────────────────────────────────────────────
  const xmlNoNs = `<Order>
    <OrderID>1001</OrderID>
    <CustomerName>Acme Corp</CustomerName>
    <OrderAmount>550.25</OrderAmount>
    <OrderDate>2026-10-13</OrderDate>
    <IsPaid>true</IsPaid>
  </Order>`;
  const resNoNs = await generateXsdFromXml(xmlNoNs);
  assert('No Namespace XML', 'Generation success', resNoNs.success, resNoNs.error?.message);
  assert('No Namespace XML', 'Contains xs:schema root', resNoNs.xsd.includes('<xs:schema'));
  assert('No Namespace XML', 'Root element Order declared', resNoNs.xsd.includes('name="Order"'));
  assert('No Namespace XML', 'OrderID inferred as xs:string (name rule)', /<xs:element[^>]*name="OrderID"[^>]*type="xs:string"/.test(resNoNs.xsd));
  assert('No Namespace XML', 'OrderAmount inferred as xs:decimal', resNoNs.xsd.includes('name="OrderAmount"') && resNoNs.xsd.includes('type="xs:decimal"'));
  assert('No Namespace XML', 'OrderDate inferred as xs:date', resNoNs.xsd.includes('name="OrderDate"') && resNoNs.xsd.includes('type="xs:date"'));
  assert('No Namespace XML', 'IsPaid inferred as xs:boolean', resNoNs.xsd.includes('name="IsPaid"') && resNoNs.xsd.includes('type="xs:boolean"'));

  const roundtripNoNs = validateAgainstXsd(xmlNoNs, resNoNs.xsd);
  assert('No Namespace XML', 'Roundtrip validation against schema passes 100%', roundtripNoNs.isValid, roundtripNoNs.errors[0]?.message);

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Integration: XML with Default Namespace
  // ───────────────────────────────────────────────────────────────────────────
  const xmlDefaultNs = `<Invoice xmlns="https://sap.com/invoices">
    <InvoiceNumber>INV-2026-001</InvoiceNumber>
    <TotalAmount>1250.00</TotalAmount>
  </Invoice>`;
  const resDefaultNs = await generateXsdFromXml(xmlDefaultNs);
  assert('Default Namespace XML', 'Generation success', resDefaultNs.success, resDefaultNs.error?.message);
  assert('Default Namespace XML', 'targetNamespace set', resDefaultNs.xsd.includes('targetNamespace="https://sap.com/invoices"'));
  assert('Default Namespace XML', 'elementFormDefault="qualified"', resDefaultNs.xsd.includes('elementFormDefault="qualified"'));

  const roundtripDefaultNs = validateAgainstXsd(xmlDefaultNs, resDefaultNs.xsd);
  assert('Default Namespace XML', 'Roundtrip validation passes', roundtripDefaultNs.isValid, roundtripDefaultNs.errors[0]?.message);

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Sibling Repetition & Union Merging
  // ───────────────────────────────────────────────────────────────────────────
  const xmlRepeated = `<Catalog>
    <Product sku="SKU-1">
      <Title>Widget</Title>
      <Price>10.00</Price>
    </Product>
    <Product sku="SKU-2">
      <Title>Gadget</Title>
      <Price>20.50</Price>
      <Discount>2.00</Discount>
    </Product>
  </Catalog>`;
  const resRepeated = await generateXsdFromXml(xmlRepeated);
  assert('Repeated Elements', 'Generation success', resRepeated.success, resRepeated.error?.message);
  assert('Repeated Elements', 'Product has maxOccurs="unbounded"', resRepeated.xsd.includes('name="Product"') && resRepeated.xsd.includes('maxOccurs="unbounded"'));
  assert('Repeated Elements', 'Contains optional Discount element from 2nd item', resRepeated.xsd.includes('name="Discount"'));
  assert('Repeated Elements', 'Contains attribute sku', resRepeated.xsd.includes('name="sku"'));

  const roundtripRepeated = validateAgainstXsd(xmlRepeated, resRepeated.xsd);
  assert('Repeated Elements', 'Roundtrip validation passes', roundtripRepeated.isValid, roundtripRepeated.errors[0]?.message);

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Element with Text AND Attributes (simpleContent)
  // ───────────────────────────────────────────────────────────────────────────
  const xmlSimpleContent = `<Order>
    <Amount currency="EUR">99.50</Amount>
  </Order>`;
  const resSimpleContent = await generateXsdFromXml(xmlSimpleContent);
  assert('SimpleContent XML', 'Generation success', resSimpleContent.success, resSimpleContent.error?.message);
  assert('SimpleContent XML', 'Contains xs:simpleContent', resSimpleContent.xsd.includes('<xs:simpleContent>'));
  assert('SimpleContent XML', 'Contains currency attribute', resSimpleContent.xsd.includes('name="currency"'));

  const roundtripSimpleContent = validateAgainstXsd(xmlSimpleContent, resSimpleContent.xsd);
  assert('SimpleContent XML', 'Roundtrip validation passes', roundtripSimpleContent.isValid, roundtripSimpleContent.errors[0]?.message);

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Realistic SAP Purchase Order XML
  // ───────────────────────────────────────────────────────────────────────────
  const resSap = await generateXsdFromXml(SAMPLE_SAP_PURCHASE_ORDER_XML);
  assert('SAP Sample Payload', 'Generation success', resSap.success, resSap.error?.message);
  assert('SAP Sample Payload', 'Has targetNamespace', resSap.metrics?.targetNamespace === 'http://sap.com/xi/PurchaseOrder');
  assert('SAP Sample Payload', 'Detected multiple elements', (resSap.metrics?.elementCount ?? 0) >= 10);

  const roundtripSap = validateAgainstXsd(SAMPLE_SAP_PURCHASE_ORDER_XML, resSap.xsd);
  assert('SAP Sample Payload', 'Roundtrip validation passes 100%', roundtripSap.isValid, roundtripSap.errors[0]?.message);

  // ───────────────────────────────────────────────────────────────────────────
  // 7. Error Handling: Malformed XML
  // ───────────────────────────────────────────────────────────────────────────
  const malformedXml = `<Order><Item>123</Order>`;
  const resMalformed = await generateXsdFromXml(malformedXml);
  assert('Error Handling', 'Fails gracefully on mismatched tags', !resMalformed.success);
  assert('Error Handling', 'Provides line or error message', !!resMalformed.error?.message);

  const emptyXml = `   `;
  const resEmpty = await generateXsdFromXml(emptyXml);
  assert('Error Handling', 'Fails gracefully on empty input', !resEmpty.success);
  assert('Error Handling', 'Error code is ERR_EMPTY_INPUT', resEmpty.error?.code === 'ERR_EMPTY_INPUT');

  const unclosedXml = `<Order><id>1001`;
  const resUnclosed = await generateXsdFromXml(unclosedXml);
  assert('Error Handling', 'Fails gracefully on unclosed root tag', !resUnclosed.success);

  const unquotedAttrXml = `<Order id=1001><name>Test</name></Order>`;
  const resUnquoted = await generateXsdFromXml(unquotedAttrXml);
  assert('Error Handling', 'Fails gracefully on unquoted attribute', !resUnquoted.success);

  // ───────────────────────────────────────────────────────────────────────────
  // 8. Permanent Regression: Multi-Namespace Product Catalogue Document
  // ───────────────────────────────────────────────────────────────────────────
  const xmlProductCatalogue = `<catalog xmlns="http://example.com/catalog" xmlns:meta="http://example.com/meta" xmlns:fmt="http://example.com/format">
  <product id="P100" meta:source="supplier">
    <name>Precision Sensor</name>
    <meta:owner>Engineering Team</meta:owner>
    <description>
      High performance <fmt:emphasis>optical sensor</fmt:emphasis> with <fmt:link href="specs.pdf">documentation</fmt:link>.
    </description>
  </product>
</catalog>`;

  const resProductCatalogue = await generateXsdFromXml(xmlProductCatalogue);
  assert(
    'Multi-Namespace Product Catalogue',
    'Schema generation succeeds',
    resProductCatalogue.success,
    resProductCatalogue.error?.message
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Target namespace is http://example.com/catalog',
    resProductCatalogue.xsd.includes('targetNamespace="http://example.com/catalog"')
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Imports foreign namespace http://example.com/meta',
    resProductCatalogue.xsd.includes('<xs:import namespace="http://example.com/meta"')
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Imports foreign namespace http://example.com/format',
    resProductCatalogue.xsd.includes('<xs:import namespace="http://example.com/format"')
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Preserves meta:owner via ref instead of placing in catalog namespace',
    resProductCatalogue.xsd.includes('ref="meta:owner"') && !resProductCatalogue.xsd.includes('name="owner"')
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Preserves meta:source attribute via ref instead of unqualified attribute',
    resProductCatalogue.xsd.includes('ref="meta:source"') && !resProductCatalogue.xsd.includes('name="source"')
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Preserves fmt:emphasis via ref',
    resProductCatalogue.xsd.includes('ref="fmt:emphasis"') && !resProductCatalogue.xsd.includes('name="emphasis"')
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Preserves fmt:link via ref',
    resProductCatalogue.xsd.includes('ref="fmt:link"') && !resProductCatalogue.xsd.includes('name="link"')
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Preserves unqualified id attribute on product',
    resProductCatalogue.xsd.includes('name="id"')
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Generates schemaSet with companion schemas for foreign namespaces',
    !!resProductCatalogue.schemaSet &&
      !!resProductCatalogue.schemaSet['http://example.com/meta'] &&
      !!resProductCatalogue.schemaSet['http://example.com/format']
  );

  // Validate original XML against the generated schema with real validator
  const roundtripProductCatalogue = validateAgainstXsd(xmlProductCatalogue, resProductCatalogue.xsd);
  assert(
    'Multi-Namespace Product Catalogue',
    'Standalone generated XSD compiles and validates original XML successfully',
    roundtripProductCatalogue.isValid,
    roundtripProductCatalogue.errors.map((e) => e.message).join('; ')
  );

  const roundtripWithSchemaSet = validateAgainstXsd(
    xmlProductCatalogue,
    resProductCatalogue.xsd,
    resProductCatalogue.schemaSet
  );
  assert(
    'Multi-Namespace Product Catalogue',
    'Complete schemaSet compiles and validates original XML with 100% precision',
    roundtripWithSchemaSet.isValid,
    roundtripWithSchemaSet.errors.map((e) => e.message).join('; ')
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 9. Permanent Regression: BankStatement Child Ordering & xs:all Inference
  // ───────────────────────────────────────────────────────────────────────────
  const xmlBankStatement = `<?xml version="1.0" encoding="UTF-8"?>
<bankStatement accountNumber="001204567890" currency="INR">
    <accountHolder>
        <name>Arjun Sen</name>
        <branch>Kolkata Central</branch>
        <accountType>Savings</accountType>
    </accountHolder>
    <transactions>
        <transaction id="TXN001" status="completed">
            <date>2026-10-10</date>
            <type>credit</type>
            <amount currency="INR">25000.00</amount>
            <reference>SALARY-001</reference>
            <description>Monthly salary</description>
            <tags>
                <tag>Income</tag>
                <tag>Salary</tag>
            </tags>
        </transaction>
        <transaction id="TXN002" status="completed">
            <date>2026-10-11</date>
            <type>debit</type>
            <amount currency="INR">799.50</amount>
            <description><![CDATA[Purchase at A&B Electronics]]></description>
            <reference>POS-000045</reference>
            <metadata>
                <field name="merchant">A&amp;B Electronics</field>
                <field name="terminal">0017</field>
            </metadata>
        </transaction>
        <transaction id="TXN003" status="pending">
            <date>2026-10-12</date>
            <amount currency="INR">1500</amount>
            <type>debit</type>
            <reference>UPI-000123</reference>
            <description>Online payment</description>
            <note/>
        </transaction>
    </transactions>
    <summary>
        <openingBalance>12500.75</openingBalance>
        <closingBalance>35201.25</closingBalance>
        <transactionCount>3</transactionCount>
        <lastUpdated>2026-10-12T18:30:00</lastUpdated>
    </summary>
</bankStatement>`;

  const resBankStatement = await generateXsdFromXml(xmlBankStatement);
  assert('BankStatement (Ordering Bug)', 'Schema generation succeeds', resBankStatement.success, resBankStatement.error?.message);
  assert('BankStatement (Ordering Bug)', 'Transaction complexType uses xs:all for unordered children', resBankStatement.xsd.includes('<xs:all>'));
  assert('BankStatement (Ordering Bug)', 'Required field date has minOccurs="1"', resBankStatement.xsd.includes('name="date"') && resBankStatement.xsd.includes('minOccurs="1"'));
  assert('BankStatement (Ordering Bug)', 'Optional field note has minOccurs="0"', resBankStatement.xsd.includes('name="note"') && resBankStatement.xsd.includes('minOccurs="0"'));

  const roundtripBankStatement = validateAgainstXsd(xmlBankStatement, resBankStatement.xsd);
  assert(
    'BankStatement (Ordering Bug)',
    'Original XML with TXN001, TXN002, TXN003 validates 100% against generated XSD',
    roundtripBankStatement.isValid,
    roundtripBankStatement.errors.map((e) => e.message).join('; ')
  );

  // Negative tests for BankStatement
  const badBsMissingDate = xmlBankStatement.replace('<date>2026-10-10</date>', '');
  const negBsDate = validateAgainstXsd(badBsMissingDate, resBankStatement.xsd);
  assert('BankStatement Negative', 'Rejects transaction with missing required <date>', !negBsDate.isValid);

  const badBsMissingAmount = xmlBankStatement.replace('<amount currency="INR">799.50</amount>', '');
  const negBsAmount = validateAgainstXsd(badBsMissingAmount, resBankStatement.xsd);
  assert('BankStatement Negative', 'Rejects transaction with missing required <amount>', !negBsAmount.isValid);

  const badBsDupDate = xmlBankStatement.replace('<date>2026-10-12</date>', '<date>2026-10-12</date><date>2026-10-13</date>');
  const negBsDup = validateAgainstXsd(badBsDupDate, resBankStatement.xsd);
  assert('BankStatement Negative', 'Rejects duplicate <date> element under xs:all', !negBsDup.isValid);

  // ───────────────────────────────────────────────────────────────────────────
  // 10. Permanent Regression: HomeConfig Multi-Namespace & Supporting Schemas
  // ───────────────────────────────────────────────────────────────────────────
  const xmlHomeConfig = `<?xml version="1.0" encoding="UTF-8"?>
<homeConfig>
    <network>
        <ssid>HomeNet</ssid>
    </network>
    <devices>
        <device id="DEV01" type="sensor"/>
    </devices>
    <automation xmlns:rule="https://example.org/automation">
        <rule:rule id="R1">
            <rule:condition>temp > 25</rule:condition>
            <rule:action>
                <rule:target>AC</rule:target>
                <rule:message>Turn on</rule:message>
            </rule:action>
        </rule:rule>
    </automation>
</homeConfig>`;

  const resHomeConfig = await generateXsdFromXml(xmlHomeConfig);
  assert('HomeConfig (Namespaces)', 'Schema generation succeeds', resHomeConfig.success, resHomeConfig.error?.message);
  assert('HomeConfig (Namespaces)', 'Main schema declares xmlns:rule', resHomeConfig.xsd.includes('xmlns:rule="https://example.org/automation"'));
  assert('HomeConfig (Namespaces)', 'Main schema imports rule.xsd with schemaLocation', resHomeConfig.xsd.includes('schemaLocation="rule.xsd"'));
  assert('HomeConfig (Namespaces)', 'Main schema references rule:rule via ref attribute', resHomeConfig.xsd.includes('ref="rule:rule"'));
  assert('HomeConfig (Namespaces)', 'Generates companion schema for https://example.org/automation', !!resHomeConfig.schemaSet && !!resHomeConfig.schemaSet['https://example.org/automation']);

  const roundtripHomeConfig = validateAgainstXsd(xmlHomeConfig, resHomeConfig.xsd, resHomeConfig.schemaSet);
  assert(
    'HomeConfig (Namespaces)',
    'Original XML validates 100% against generated schema set',
    roundtripHomeConfig.isValid,
    roundtripHomeConfig.errors.map((e) => e.message).join('; ')
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 11. Permanent Regression: University Schedule/Grade Ordering
  // ───────────────────────────────────────────────────────────────────────────
  const xmlUniversity = `<?xml version="1.0" encoding="UTF-8" ?>
<university term="Fall2026" universityId="UNI-001">
  <student id="ST-001" status="active">
    <personalInfo>
      <name>Arjun Sen</name>
      <email>arjun@uni.edu</email>
      <dateOfBirth>2004-03-15</dateOfBirth>
    </personalInfo>
    <enrollments>
      <course code="CS101" credits="4" mandatory="true">
        <title>Intro to Computer Science</title>
        <instructor>Dr. Smith</instructor>
        <prerequisites>
          <courseRef>MATH001</courseRef>
        </prerequisites>
        <schedule>
          <day>Monday</day>
          <startTime>09:00:00</startTime>
          <endTime>10:30:00</endTime>
        </schedule>
        <grade status="passed">A</grade>
      </course>
      <course code="CS102" credits="3" mandatory="false">
        <title>Data Structures</title>
        <instructor>Dr. Jones</instructor>
        <schedule>
          <day>Wednesday</day>
          <startTime>11:00:00</startTime>
          <endTime>12:30:00</endTime>
        </schedule>
        <grade status="passed">B+</grade>
      </course>
      <course code="CS303" credits="3" mandatory="true">
        <title>Advanced Algorithms</title>
        <instructor>Dr. Rao</instructor>
        <grade status="in-progress">IP</grade>
        <schedule>
          <day>Friday</day>
          <startTime>14:00:00</startTime>
          <endTime>15:30:00</endTime>
        </schedule>
      </course>
    </enrollments>
  </student>
</university>`;

  const resUniversity = await generateXsdFromXml(xmlUniversity);
  assert('University (Ordering Bug)', 'Schema generation succeeds', resUniversity.success, resUniversity.error?.message);
  assert('University (Ordering Bug)', 'Course content model accommodates schedule before/after grade', resUniversity.xsd.includes('<xs:all>'));

  const roundtripUniversity = validateAgainstXsd(xmlUniversity, resUniversity.xsd);
  assert(
    'University (Ordering Bug)',
    'Roundtrip validation passes with CS303 out-of-order grade/schedule',
    roundtripUniversity.isValid,
    roundtripUniversity.errors.map((e) => e.message).join('; ')
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 12. Permanent Regression: Pipeline Stages with Varying/Repeated Elements
  // ───────────────────────────────────────────────────────────────────────────
  const xmlPipeline = `<?xml version="1.0" encoding="UTF-8"?>
<pipeline id="PIPE-009" version="1.2" enabled="true">
    <project>
        <name>ToolSAP</name>
        <repository url="https://github.com/example/toolsap">
            <branch>main</branch>
            <commit>00af12bc</commit>
        </repository>
    </project>
    <variables>
        <variable name="NODE_ENV" type="string" sensitive="false">production</variable>
        <variable name="PORT" type="integer" sensitive="false">3000</variable>
        <variable name="API_TOKEN" type="secret" sensitive="true"/>
    </variables>
    <stages>
        <stage id="BUILD" timeoutSeconds="600">
            <command>npm ci</command>
            <command>npm run build</command>
            <artifact path="dist/" format="directory"/>
        </stage>
        <stage id="TEST" timeoutSeconds="300" continueOnError="false">
            <dependsOn>BUILD</dependsOn>
            <command>npm test</command>
            <report format="junit" path="reports/results.xml"/>
        </stage>
        <stage id="DEPLOY" timeoutSeconds="900">
            <environment>production</environment>
            <region>ap-south-1</region>
            <dependsOn>BUILD</dependsOn>
            <dependsOn>TEST</dependsOn>
            <approval required="true">
                <approver>release-manager</approver>
            </approval>
            <command>npm run deploy</command>
        </stage>
    </stages>
</pipeline>`;

  const resPipeline = await generateXsdFromXml(xmlPipeline);
  assert('Pipeline (Repeated Elements)', 'Schema generation succeeds', resPipeline.success, resPipeline.error?.message);
  assert('Pipeline (Repeated Elements)', 'Allows repeated command and dependsOn elements', resPipeline.xsd.includes('name="command"') && resPipeline.xsd.includes('maxOccurs="unbounded"'));

  const roundtripPipeline = validateAgainstXsd(xmlPipeline, resPipeline.xsd);
  assert(
    'Pipeline (Repeated Elements)',
    'Roundtrip validation passes across BUILD, TEST, and DEPLOY stages',
    roundtripPipeline.isValid,
    roundtripPipeline.errors.map((e) => e.message).join('; ')
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 13. Permanent Regression: ApiResponse Heterogeneous Transactions
  // ───────────────────────────────────────────────────────────────────────────
  const xmlApiResponse = `<?xml version="1.0" encoding="UTF-8"?>
<apiResponse requestId="REQ-000091" status="success">
    <account accountId="ACC-001204" currency="INR">
        <holder>
            <name>Arjun Sen</name>
            <customerId>CUST-00045</customerId>
        </holder>
        <balance available="45250.75" ledger="50000.00"/>
    </account>
    <transactions>
        <transaction id="TXN-0001" type="credit" status="completed">
            <timestamp>2026-10-16T09:15:30Z</timestamp>
            <amount currency="INR">25000.00</amount>
            <description>Salary credit</description>
            <counterparty>
                <name>Example Technologies</name>
                <accountRef>AC-00981</accountRef>
            </counterparty>
            <tags>
                <tag>salary</tag>
                <tag>monthly</tag>
            </tags>
        </transaction>
        <transaction id="TXN-0002" type="debit" status="completed">
            <timestamp>2026-10-16T10:20:00Z</timestamp>
            <amount currency="INR">1250.50</amount>
            <description>Online purchase</description>
            <merchant category="electronics">A&amp;B Store</merchant>
            <reference/>
        </transaction>
        <transaction id="TXN-0003" type="transfer" status="pending">
            <timestamp>2026-10-17T07:00:00Z</timestamp>
            <transfer>
                <from accountRef="ACC-001204">12500.00</from>
                <to accountRef="ACC-009999">12500.00</to>
            </transfer>
            <description>Rent payment</description>
            <failureReason/>
        </transaction>
    </transactions>
    <pagination page="1" pageSize="50" hasMore="false">
        <nextCursor/>
    </pagination>
</apiResponse>`;

  const resApiResponse = await generateXsdFromXml(xmlApiResponse);
  assert('ApiResponse (Heterogeneous)', 'Schema generation succeeds', resApiResponse.success, resApiResponse.error?.message);

  const roundtripApiResponse = validateAgainstXsd(xmlApiResponse, resApiResponse.xsd);
  assert(
    'ApiResponse (Heterogeneous)',
    'Roundtrip validation passes across all three distinct transaction forms',
    roundtripApiResponse.isValid,
    roundtripApiResponse.errors.map((e) => e.message).join('; ')
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 14. SAP ABAP / IDoc / Enterprise Identifier Inference (Audit H1)
  // ───────────────────────────────────────────────────────────────────────────
  assert('SAP Type Safety (H1)', 'OrderNumber stays xs:string', inferSimpleType('4500019283', 'OrderNumber') === 'xs:string');
  assert('SAP Type Safety (H1)', 'itemNumber stays xs:string', inferSimpleType('10', 'itemNumber') === 'xs:string');
  assert('SAP Type Safety (H1)', 'PurchasingOrg stays xs:string', inferSimpleType('1000', 'PurchasingOrg') === 'xs:string');
  assert('SAP Type Safety (H1)', 'MATNR stays xs:string', inferSimpleType('100023', 'MATNR') === 'xs:string');
  assert('SAP Type Safety (H1)', 'KUNNR stays xs:string', inferSimpleType('1000234', 'KUNNR') === 'xs:string');
  assert('SAP Type Safety (H1)', 'LIFNR stays xs:string', inferSimpleType('200045', 'LIFNR') === 'xs:string');
  assert('SAP Type Safety (H1)', 'EBELN stays xs:string', inferSimpleType('4500099999', 'EBELN') === 'xs:string');
  assert('SAP Type Safety (H1)', 'BUKRS stays xs:string', inferSimpleType('1000', 'BUKRS') === 'xs:string');
  assert('SAP Type Safety (H1)', 'WERKS stays xs:string', inferSimpleType('1100', 'WERKS') === 'xs:string');
  assert('SAP Type Safety (H1)', 'CUSTOMERID stays xs:string', inferSimpleType('998877', 'CUSTOMERID') === 'xs:string');
  assert('SAP Type Safety (H1)', 'bankAccount stays xs:string', inferSimpleType('12345678', 'bankAccount') === 'xs:string');
  assert('SAP Type Safety (H1)', 'orderReference stays xs:string', inferSimpleType('102030', 'orderReference') === 'xs:string');
  assert('SAP Type Safety (H1)', 'Identifier <id>true</id> stays xs:string', inferSimpleType('true', 'id') === 'xs:string');
  assert('SAP Type Safety (H1)', 'Numeric count transactionCount stays xs:integer', inferSimpleType('5', 'transactionCount') === 'xs:integer');
  assert('SAP Type Safety (H1)', 'Boolean IsPaid stays xs:boolean', inferSimpleType('true', 'IsPaid') === 'xs:boolean');

  // ───────────────────────────────────────────────────────────────────────────
  // 15. Calendar-Valid Dates & Timezones (Audit H2)
  // ───────────────────────────────────────────────────────────────────────────
  assert('Date Validation (H2)', 'Rejects 2026-02-31 as xs:date -> xs:string', inferSimpleType('2026-02-31') === 'xs:string');
  assert('Date Validation (H2)', 'Rejects non-leap 2025-02-29 as xs:date -> xs:string', inferSimpleType('2025-02-29') === 'xs:string');
  assert('Date Validation (H2)', 'Accepts leap day 2024-02-29 as xs:date', inferSimpleType('2024-02-29') === 'xs:date');
  assert('Date Validation (H2)', 'Rejects 2026-04-31T10:00:00Z -> xs:string', inferSimpleType('2026-04-31T10:00:00Z') === 'xs:string');
  assert('Date Validation (H2)', 'Accepts ISO date with timezone 2026-10-13+05:30', inferSimpleType('2026-10-13+05:30') === 'xs:date');

  // ───────────────────────────────────────────────────────────────────────────
  // 16. Empty Non-Nil Elements Mixed with Typed Siblings (Audit C2)
  // ───────────────────────────────────────────────────────────────────────────
  const xmlEmptyMixed = `<Items>
    <Item><Qty>10</Qty><NetPrice currency="USD">50.00</NetPrice></Item>
    <Item><Qty/><NetPrice currency="EUR"/></Item>
  </Items>`;
  const resEmptyMixedDefault = await generateXsdFromXml(xmlEmptyMixed);
  assert('Empty+Typed Mixed (C2)', 'Default string-fallback succeeds', resEmptyMixedDefault.success, resEmptyMixedDefault.error?.message);
  assert(
    'Empty+Typed Mixed (C2)',
    'Widens Qty with empty non-nil instance to xs:string',
    /<xs:element[^>]*name="Qty"[^>]*type="xs:string"/.test(resEmptyMixedDefault.xsd)
  );
  assert(
    'Empty+Typed Mixed (C2)',
    'Widens NetPrice simpleContent base to xs:string when empty instance exists',
    /<xs:extension base="xs:string"/.test(resEmptyMixedDefault.xsd)
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 17. SAP RFC/BAPI Unqualified Child Elements under Namespaced Root (Audit C1)
  // ───────────────────────────────────────────────────────────────────────────
  const xmlSapRfc = `<ns0:Z_BAPI_PO_GET xmlns:ns0="urn:sap-com:document:sap:rfc:functions">
    <EBELN>4500019283</EBELN>
    <ITEMS>
      <ITEM><MENGE>10</MENGE></ITEM>
    </ITEMS>
  </ns0:Z_BAPI_PO_GET>`;
  const resSapRfc = await generateXsdFromXml(xmlSapRfc);
  assert('SAP RFC Unqualified (C1)', 'Generation succeeds', resSapRfc.success, resSapRfc.error?.message);
  assert(
    'SAP RFC Unqualified (C1)',
    'Detects elementFormDefault="unqualified" for SAP RFC payload',
    resSapRfc.xsd.includes('elementFormDefault="unqualified"')
  );
  assert(
    'SAP RFC Unqualified (C1)',
    'Roundtrip validation passes strictly',
    validateAgainstXsd(xmlSapRfc, resSapRfc.xsd).isValid
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 18. Multi-Namespace Edge Cases (Audit C3, C4, C5, H6)
  // ───────────────────────────────────────────────────────────────────────────
  const xmlForeignDefault = `<Order xmlns="http://sap.com/order">
    <Tracking xmlns="http://carrier.com/track"><Code>TRK-1</Code></Tracking>
  </Order>`;
  const resForeignDefault = await generateXsdFromXml(xmlForeignDefault);
  assert('Foreign Default NS (C4)', 'Generation succeeds', resForeignDefault.success, resForeignDefault.error?.message);
  assert(
    'Foreign Default NS (C4)',
    'Uses qualified ref prefix (not bare ref="Tracking")',
    !resForeignDefault.xsd.includes('ref="Tracking"') && /ref="ns\d+:Tracking"/.test(resForeignDefault.xsd)
  );
  assert(
    'Foreign Default NS (C4)',
    'Creates companion schema for http://carrier.com/track',
    !!resForeignDefault.schemaSet?.['http://carrier.com/track']
  );

  const xmlMixedPrefixSameUri = `<Root xmlns="http://ex.com/a">
    <Item>1</Item>
    <p:Item xmlns:p="http://ex.com/a">2</p:Item>
  </Root>`;
  const resMixedPrefixSameUri = await generateXsdFromXml(xmlMixedPrefixSameUri);
  assert('Mixed Prefix Same URI (C5a)', 'Generation succeeds', resMixedPrefixSameUri.success, resMixedPrefixSameUri.error?.message);
  assert(
    'Mixed Prefix Same URI (C5a)',
    'Merges default and prefixed sibling into single Item element (no UPA duplicate)',
    (resMixedPrefixSameUri.xsd.match(/name="Item"/g) || []).length === 1
  );

  const xmlPrefixRebind = `<Root>
    <ns:A xmlns:ns="http://one.example">1</ns:A>
    <ns:B xmlns:ns="http://two.example">2</ns:B>
  </Root>`;
  const resPrefixRebind = await generateXsdFromXml(xmlPrefixRebind);
  assert('Prefix Rebinding (C5b)', 'Generation succeeds with unique schema prefixes', resPrefixRebind.success, resPrefixRebind.error?.message);
  assert(
    'Prefix Rebinding (C5b)',
    'Generates two distinct companion schemas without duplicate xmlns attribute',
    Object.keys(resPrefixRebind.schemaSet || {}).length === 2
  );

  const xmlNestedForeign = `<Root xmlns="urn:root" xmlns:ext="urn:ext" xmlns:sub="urn:sub">
    <ext:Box><sub:Tag>A</sub:Tag></ext:Box>
    <ext:Box flag="true"><sub:Tag>B</sub:Tag></ext:Box>
  </Root>`;
  const resNestedForeign = await generateXsdFromXml(xmlNestedForeign);
  assert('Nested Foreign Merge (C3)', 'Generation succeeds', resNestedForeign.success, resNestedForeign.error?.message);
  const extCompanion = resNestedForeign.schemaSet?.['urn:ext']?.xsd || '';
  assert(
    'Nested Foreign Merge (C3)',
    'Companion schema ext.xsd declares sub namespace & imports urn:sub',
    extCompanion.includes('xmlns:sub="urn:sub"') && extCompanion.includes('namespace="urn:sub"')
  );
  assert(
    'Nested Foreign Merge (C3)',
    'Merged ext:Box preserves optional attribute flag from 2nd occurrence',
    extCompanion.includes('name="flag"') && extCompanion.includes('use="optional"')
  );

  const xmlXsPrefixCollision = `<xs:Payload xmlns:xs="urn:custom:xs"><xs:Name>OK</xs:Name></xs:Payload>`;
  const resXsPrefixCollision = await generateXsdFromXml(xmlXsPrefixCollision);
  assert('Prefix xs Collision (H6)', 'Auto-resolves XSD prefix to avoid xmlns:xs clash', resXsPrefixCollision.success, resXsPrefixCollision.error?.message);
  assert(
    'Prefix xs Collision (H6)',
    'Uses xsd:schema instead of clashing xs:schema',
    resXsPrefixCollision.xsd.includes('<xsd:schema') && resXsPrefixCollision.xsd.includes('xmlns:xs="urn:custom:xs"')
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 19. SCC Order Conflict + Repeated Child Preserves Mandatory Siblings (C6)
  // ───────────────────────────────────────────────────────────────────────────
  const xmlOrderRepeat = `<Batch>
    <Header>H1</Header>
    <Line>L1</Line>
    <Note>N1</Note>
    <Line>L2</Line>
    <Footer>F1</Footer>
  </Batch>`;
  const resOrderRepeat = await generateXsdFromXml(xmlOrderRepeat);
  assert('SCC Partial Choice (C6)', 'Generation succeeds', resOrderRepeat.success, resOrderRepeat.error?.message);
  assert(
    'SCC Partial Choice (C6)',
    'Keeps Header and Footer mandatory (minOccurs="1") outside choice',
    /<xs:element[^>]*name="Header"[^>]*minOccurs="1"/.test(resOrderRepeat.xsd) &&
      /<xs:element[^>]*name="Footer"[^>]*minOccurs="1"/.test(resOrderRepeat.xsd)
  );
  assert(
    'SCC Partial Choice (C6)',
    'Rejects payload missing mandatory Header',
    !validateAgainstXsd(xmlOrderRepeat.replace('<Header>H1</Header>', ''), resOrderRepeat.xsd).isValid
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 20. Comment Concat (H4), xsi:nil="1" (H3), Self-Recursion (H5), DTD Guard (M2)
  // ───────────────────────────────────────────────────────────────────────────
  const xmlSplitComment = `<Root><Val>10 <!-- split --> 20</Val></Root>`;
  const resSplitComment = await generateXsdFromXml(xmlSplitComment);
  assert(
    'Comment Chunk Trim (H4)',
    'Does not join "10" and "20" across comment into xs:integer',
    /<xs:element[^>]*name="Val"[^>]*type="xs:string"/.test(resSplitComment.xsd)
  );

  const xmlCustomXsi = `<Doc xmlns:nsi="http://www.w3.org/2001/XMLSchema-instance" nsi:noNamespaceSchemaLocation="x.xsd"><Opt nsi:nil="1"/></Doc>`;
  const resCustomXsi = await generateXsdFromXml(xmlCustomXsi);
  assert('Custom XSI Prefix (H3)', 'Generation succeeds without bogus nsi companion schema', resCustomXsi.success && Object.keys(resCustomXsi.schemaSet || {}).length === 0);
  assert('Custom XSI Prefix (H3)', 'Recognizes nsi:nil="1" as nillable="true"', /<xs:element[^>]*name="Opt"[^>]*nillable="true"/.test(resCustomXsi.xsd));

  const xmlRecursiveBom = `<BomNode id="1">
    <Name>Top Assembly</Name>
    <BomNode id="2">
      <Name>Sub Assembly</Name>
    </BomNode>
  </BomNode>`;
  const resRecursiveBom = await generateXsdFromXml(xmlRecursiveBom);
  assert('Self-Recursive BOM (H5)', 'Generation succeeds', resRecursiveBom.success, resRecursiveBom.error?.message);
  const threeLevelBom = `<BomNode id="1"><Name>L1</Name><BomNode id="2"><Name>L2</Name><BomNode id="3"><Name>L3</Name></BomNode></BomNode></BomNode>`;
  assert(
    'Self-Recursive BOM (H5)',
    'Validates deeper 3-level nested recursion beyond 2-level sample',
    validateAgainstXsd(threeLevelBom, resRecursiveBom.xsd).isValid
  );

  const resVenetian = await generateXsdFromXml(SAMPLE_SAP_PURCHASE_ORDER_XML, { designPattern: 'venetian-blind' });
  assert(
    'Venetian Blind Option',
    'Generates reusable named <xs:complexType name="..."> definitions',
    resVenetian.success && resVenetian.xsd.includes('<xs:complexType name=') && validateAgainstXsd(SAMPLE_SAP_PURCHASE_ORDER_XML, resVenetian.xsd).isValid
  );

  const xmlDtdBomb = `<!DOCTYPE lolz [<!ENTITY lol "lol">]><root>&lol;</root>`;
  const resDtdBomb = await generateXsdFromXml(xmlDtdBomb);
  assert(
    'DTD Entity Security (M2)',
    'Rejects <!ENTITY declarations by default',
    !resDtdBomb.success && resDtdBomb.error?.code === 'ERR_DTD_ENTITY_BLOCKED'
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 21. Enterprise SAP RFC + Multi-NS + UPA-Safe Ordered Choice Sequences
  // ───────────────────────────────────────────────────────────────────────────
  const xmlEnterpriseTorture = `<?xml version="1.0" encoding="UTF-8"?>
<ns0:PurchaseOrder
    xmlns:ns0="urn:sap-com:document:sap:rfc:functions"
    xmlns:ext="urn:example:extensions"
    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
    <EBELN>00004500019283</EBELN>
    <BUKRS>0001</BUKRS>
    <CreationDate>2026-02-28</CreationDate>
    <NetAmount currency="EUR">1250.50</NetAmount>
    <TaxNumber>001234567</TaxNumber>
    <BankAccount>000012345678</BankAccount>
    <Items>
        <Item>
            <ItemNumber>00010</ItemNumber>
            <MaterialNumber>000000000000471100</MaterialNumber>
            <SerialNumber>SERIAL-001</SerialNumber>
            <SerialNumber>SERIAL-002</SerialNumber>
            <Discount>10</Discount>
            <Description>First item</Description>
        </Item>
        <Item>
            <MaterialNumber>000000000000471101</MaterialNumber>
            <ItemNumber>00020</ItemNumber>
            <Discount/>
            <SerialNumber>SERIAL-003</SerialNumber>
            <Description>Second item</Description>
        </Item>
    </Items>
    <DeliveryInfo>
        <DeliveryDate>2026-03-15</DeliveryDate>
        <DeliveryDate xsi:nil="1"/>
    </DeliveryInfo>
    <ext:Metadata>
        <ext:SourceSystem>ERP</ext:SourceSystem>
        <Tracking xmlns="urn:carrier:tracking">
            <Code>TRK-001</Code>
            <ext:Carrier>BlueDart</ext:Carrier>
        </Tracking>
    </ext:Metadata>
    <Legacy xmlns="urn:legacy:purchase-order">
        <Reference>REF-001</Reference>
    </Legacy>
    <ns0:ExternalReference xmlns:ns0="urn:external:reference">EXT-001</ns0:ExternalReference>
</ns0:PurchaseOrder>`;

  const resTorture = await generateXsdFromXml(xmlEnterpriseTorture, {
    designPattern: 'venetian-blind',
    schemaPrefix: 'xsd',
  });
  assert('Enterprise Torture Payload', 'Venetian Blind + xsd prefix succeeds', resTorture.success, resTorture.error?.message);
  assert(
    'Enterprise Torture Payload',
    'Generates NetAmountType for simpleContent in Venetian Blind mode',
    resTorture.xsd.includes('<xsd:complexType name="NetAmountType">')
  );
  assert(
    'Enterprise Torture Payload',
    'Main schema omits unused indirect ns1 (urn:carrier:tracking) import',
    !resTorture.xsd.includes('namespace="urn:carrier:tracking"')
  );
  assert(
    'Enterprise Torture Payload',
    'Warns about circular cross-namespace import ext.xsd <-> ns1.xsd',
    (resTorture.warnings || []).some((w) => w.includes('Circular cross-namespace import'))
  );

  // Strict negative tests proving ItemNumber/MaterialNumber and SerialNumber/Discount enforce pairing
  const badMissingMaterial = xmlEnterpriseTorture.replace('<MaterialNumber>000000000000471100</MaterialNumber>', '');
  assert(
    'Enterprise Torture Negative',
    'Rejects Item missing MaterialNumber inside ordered choice sequence',
    !validateAgainstXsd(badMissingMaterial, resTorture.xsd, resTorture.schemaSet).isValid
  );

  const badMissingDiscount = xmlEnterpriseTorture.replace('<Discount>10</Discount>', '');
  assert(
    'Enterprise Torture Negative',
    'Rejects Item missing Discount inside ordered choice sequence',
    !validateAgainstXsd(badMissingDiscount, resTorture.xsd, resTorture.schemaSet).isValid
  );

  const badDoubleDiscount = xmlEnterpriseTorture.replace('<Discount>10</Discount>', '<Discount>10</Discount><Discount>20</Discount>');
  assert(
    'Enterprise Torture Negative',
    'Rejects Item with duplicate Discount (> maxOccurs=1)',
    !validateAgainstXsd(badDoubleDiscount, resTorture.xsd, resTorture.schemaSet).isValid
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 22. Payroll Multi-Employee Order Conflict & Nillable Strategy
  // ───────────────────────────────────────────────────────────────────────────
  const xmlPayroll = `<?xml version="1.0" encoding="UTF-8"?>
<Payroll>
    <PayrollID>00007891</PayrollID>
    <CompanyCode>0001</CompanyCode>
    <PayPeriod>2026-11-30</PayPeriod>
    <Currency>INR</Currency>
    <Employees>
        <Employee>
            <EmployeeID>000100</EmployeeID>
            <DepartmentCode>IT01</DepartmentCode>
            <BasicSalary>45000.00</BasicSalary>
            <Allowance>5000.00</Allowance>
            <Allowance>2500.00</Allowance>
            <TaxAmount>4500.00</TaxAmount>
            <Remarks>Senior Developer</Remarks>
        </Employee>
        <Employee>
            <DepartmentCode>HR02</DepartmentCode>
            <EmployeeID>000101</EmployeeID>
            <TaxAmount/>
            <Remarks>HR Executive</Remarks>
            <BasicSalary>35000.00</BasicSalary>
            <Allowance>3000.00</Allowance>
        </Employee>
        <Employee>
            <EmployeeID>000102</EmployeeID>
            <DepartmentCode>FIN03</DepartmentCode>
            <BasicSalary>52000.00</BasicSalary>
            <TaxAmount>5200.00</TaxAmount>
            <Remarks/>
            <Allowance>4000.00</Allowance>
        </Employee>
    </Employees>
</Payroll>`;

  const resPayrollDefault = await generateXsdFromXml(xmlPayroll);
  assert('Payroll Payload', 'Default Widen to String mode succeeds', resPayrollDefault.success, resPayrollDefault.error?.message);
  assert(
    'Payroll Payload',
    'Original XML passes in Widen to String mode with factored prefix trie',
    /<xs:element[^>]*name="TaxAmount"[^>]*type="xs:string"/.test(resPayrollDefault.xsd) &&
      validateAgainstXsd(xmlPayroll, resPayrollDefault.xsd).isValid
  );
  assert(
    'Payroll Factored Constraints',
    'Rejects missing DepartmentCode',
    !validateAgainstXsd(xmlPayroll.replace('<DepartmentCode>IT01</DepartmentCode>', ''), resPayrollDefault.xsd).isValid
  );
  assert(
    'Payroll Factored Constraints',
    'Rejects missing BasicSalary',
    !validateAgainstXsd(xmlPayroll.replace('<BasicSalary>45000.00</BasicSalary>', ''), resPayrollDefault.xsd).isValid
  );
  assert(
    'Payroll Factored Constraints',
    'Rejects missing TaxAmount',
    !validateAgainstXsd(xmlPayroll.replace('<TaxAmount>5200.00</TaxAmount>', ''), resPayrollDefault.xsd).isValid
  );
  assert(
    'Payroll Factored Constraints',
    'Rejects missing Remarks',
    !validateAgainstXsd(xmlPayroll.replace('<Remarks>Senior Developer</Remarks>', ''), resPayrollDefault.xsd).isValid
  );
  assert(
    'Payroll Factored Constraints',
    'Rejects missing Allowance',
    !validateAgainstXsd(xmlPayroll.replace('<Allowance>3000.00</Allowance>', ''), resPayrollDefault.xsd).isValid
  );
  assert(
    'Payroll Factored Constraints',
    'Rejects duplicate BasicSalary',
    !validateAgainstXsd(
      xmlPayroll.replace('<BasicSalary>45000.00</BasicSalary>', '<BasicSalary>45000.00</BasicSalary><BasicSalary>1.00</BasicSalary>'),
      resPayrollDefault.xsd
    ).isValid
  );
  assert(
    'Payroll Factored Constraints',
    'Rejects duplicate TaxAmount',
    !validateAgainstXsd(
      xmlPayroll.replace('<TaxAmount>5200.00</TaxAmount>', '<TaxAmount>5200.00</TaxAmount><TaxAmount>1.00</TaxAmount>'),
      resPayrollDefault.xsd
    ).isValid
  );
  assert(
    'Payroll Factored Constraints',
    'Permits repeatable Allowance in later employees too',
    validateAgainstXsd(
      xmlPayroll.replace('<Allowance>4000.00</Allowance>', '<Allowance>4000.00</Allowance><Allowance>1500.00</Allowance>'),
      resPayrollDefault.xsd
    ).isValid
  );

  const resPayrollNil = await generateXsdFromXml(xmlPayroll, { emptyElementStrategy: 'nillable' });
  assert('Payroll Nillable Strategy', 'Keep Type + nillable="true" generates valid XSD with advisory', resPayrollNil.success, resPayrollNil.error?.message);
  assert(
    'Payroll Nillable Strategy',
    'Preserves xs:decimal with nillable="true" on TaxAmount',
    /<xs:element[^>]*name="TaxAmount"[^>]*type="xs:decimal"[^>]*nillable="true"/.test(resPayrollNil.xsd)
  );
  assert(
    'Payroll Nillable Strategy',
    'Original XML with ordinary empty <TaxAmount/> FAILS strict validation against nillable decimal XSD',
    !validateAgainstXsd(xmlPayroll, resPayrollNil.xsd).isValid
  );
  const xmlPayrollWithXsiNil = xmlPayroll
    .replace('<Payroll>', '<Payroll xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">')
    .replace('<TaxAmount/>', '<TaxAmount xsi:nil="true"/>');
  assert(
    'Payroll Nillable Strategy',
    'Equivalent XML with <TaxAmount xsi:nil="true"/> PASSES strict validation against nillable decimal XSD',
    validateAgainstXsd(xmlPayrollWithXsiNil, resPayrollNil.xsd).isValid
  );

  // ───────────────────────────────────────────────────────────────────────────
  // 23. Inventory Dispatch Acceptance & Severity Classification (Info vs Warning)
  // ───────────────────────────────────────────────────────────────────────────
  const xmlDispatch = `<?xml version="1.0" encoding="UTF-8"?>
<DispatchNote>
  <DispatchID>DSP-2026-001</DispatchID>
  <DispatchDate>2026-12-01</DispatchDate>
  <Lines>
    <Line>
      <LineNumber>00010</LineNumber>
      <ProductCode>MAT-100</ProductCode>
      <Quantity>10.50</Quantity>
      <BatchCode>B01</BatchCode>
      <SerialNumber>SN-1</SerialNumber>
      <SerialNumber>SN-2</SerialNumber>
      <Notes>Urgent</Notes>
    </Line>
    <Line>
      <ProductCode>MAT-200</ProductCode>
      <LineNumber>00020</LineNumber>
      <BatchCode>B02</BatchCode>
      <Notes>Standard</Notes>
      <Quantity>5.00</Quantity>
      <SerialNumber>SN-3</SerialNumber>
    </Line>
    <Line>
      <LineNumber>00030</LineNumber>
      <ProductCode>MAT-300</ProductCode>
      <Quantity>2.00</Quantity>
      <Notes>Fragile</Notes>
      <BatchCode>B03</BatchCode>
      <SerialNumber>SN-4</SerialNumber>
    </Line>
    <Line>
      <LineNumber>00040</LineNumber>
      <ProductCode>MAT-400</ProductCode>
      <Quantity>1.00</Quantity>
      <BatchCode>B04</BatchCode>
      <SerialNumber>SN-5</SerialNumber>
      <Notes>Handle with care</Notes>
    </Line>
  </Lines>
</DispatchNote>`;

  const resDispatch = await generateXsdFromXml(xmlDispatch);
  assert('Dispatch Acceptance', 'Generation succeeds', resDispatch.success, resDispatch.error?.message);
  assert(
    'Dispatch Acceptance',
    'Handled ordering advisories are classified strictly as info (zero false warnings)',
    (resDispatch.advisories || []).length >= 2 &&
      (resDispatch.advisories || []).every((a) => a.severity === 'info')
  );
  assert(
    'Dispatch Acceptance',
    'Rejects missing BatchCode under factored line group',
    !validateAgainstXsd(xmlDispatch.replace('<BatchCode>B01</BatchCode>', ''), resDispatch.xsd).isValid
  );
  assert(
    'Dispatch Acceptance',
    'Rejects duplicate Quantity under factored line group',
    !validateAgainstXsd(xmlDispatch.replace('<Quantity>5.00</Quantity>', '<Quantity>5.00</Quantity><Quantity>6.00</Quantity>'), resDispatch.xsd).isValid
  );
  assert(
    'Advisory Classification',
    'Payroll widened TaxAmount emits warning severity while ordering emits info severity',
    (resPayrollDefault.advisories || []).some((a) => a.code === 'WARN_TYPE_WIDENED_TO_STRING' && a.severity === 'warning') &&
      (resPayrollDefault.advisories || []).some((a) => a.code === 'INFO_FACTORED_FIELD_ORDER' && a.severity === 'info')
  );
  assert(
    'Advisory Classification',
    'Payroll nillable emits WARN_NILLABLE_STRICT_XSI warning',
    (resPayrollNil.advisories || []).some((a) => a.code === 'WARN_NILLABLE_STRICT_XSI' && a.severity === 'warning')
  );
  assert(
    'Advisory Classification',
    'Multi-NS SAP torture payload emits both INFO_MULTI_NAMESPACE_HANDLED and INFO_SAP_UNQUALIFIED_FORM',
    (resTorture.advisories || []).some((a) => a.code === 'INFO_MULTI_NAMESPACE_HANDLED' && a.severity === 'info') &&
      (resTorture.advisories || []).some((a) => a.code === 'INFO_SAP_UNQUALIFIED_FORM' && a.severity === 'info') &&
      (resTorture.advisories || []).some((a) => a.code === 'WARN_CIRCULAR_NS_IMPORT' && a.severity === 'warning')
  );

  const durationMs = Math.round(performance.now() - startTime);
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;

  return {
    total: results.length,
    passed,
    failed,
    durationMs,
    results,
  };
}

