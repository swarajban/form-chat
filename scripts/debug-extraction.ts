/**
 * Debug script to see all fields extracted by Document AI
 */

import { DocumentProcessorServiceClient } from '@google-cloud/documentai';
import * as fs from 'fs';
import * as path from 'path';

const keyPath = path.join(process.cwd(), 'form-chat-485020-01f77a0be586.json');
const credentials = JSON.parse(fs.readFileSync(keyPath, 'utf-8'));

const projectId = credentials.project_id;
const location = 'us';
const processorId = 'c05924817d3bbc47';

async function main() {
  const client = new DocumentProcessorServiceClient({
    credentials,
    apiEndpoint: `${location}-documentai.googleapis.com`,
  });

  const pdfPath = process.argv[2] || 'sample-forms/test-form-light.pdf';
  const pdfBuffer = fs.readFileSync(pdfPath);

  const processorName = `projects/${projectId}/locations/${location}/processors/${processorId}`;

  const [result] = await client.processDocument({
    name: processorName,
    rawDocument: {
      content: pdfBuffer.toString('base64'),
      mimeType: 'application/pdf',
    },
  });

  const document = result.document;
  if (!document || !document.pages) {
    console.log('No document or pages');
    return;
  }

  const fullText = document.text || '';

  // Only look at page 1
  const page = document.pages[0];
  console.log('=== Page 1 Analysis ===');
  console.log(`Dimensions: ${page.dimension?.width} x ${page.dimension?.height}`);

  console.log('\n=== Form Fields ===');
  if (page.formFields) {
    for (const field of page.formFields) {
      const fieldName = getText(fullText, field.fieldName?.textAnchor);
      const fieldValue = getText(fullText, field.fieldValue?.textAnchor);
      const valueBBox = field.fieldValue?.boundingPoly?.normalizedVertices;
      const nameBBox = field.fieldName?.boundingPoly?.normalizedVertices;

      console.log(`\nField: "${fieldName}"`);
      console.log(`  Value: "${fieldValue}"`);
      if (nameBBox && nameBBox.length >= 4) {
        console.log(`  Name BBox: (${nameBBox[0]?.x?.toFixed(3)}, ${nameBBox[0]?.y?.toFixed(3)}) to (${nameBBox[2]?.x?.toFixed(3)}, ${nameBBox[2]?.y?.toFixed(3)})`);
      }
      if (valueBBox && valueBBox.length >= 4) {
        console.log(`  Value BBox: (${valueBBox[0]?.x?.toFixed(3)}, ${valueBBox[0]?.y?.toFixed(3)}) to (${valueBBox[2]?.x?.toFixed(3)}, ${valueBBox[2]?.y?.toFixed(3)})`);
      }
    }
  }

  console.log('\n=== Tables ===');
  if (page.tables) {
    console.log(`Found ${page.tables.length} tables`);
  }

  console.log('\n=== Lines / Paragraphs ===');
  if (page.lines) {
    console.log(`Found ${page.lines.length} lines`);
    for (const line of page.lines.slice(0, 20)) {
      const text = getText(fullText, line.layout?.textAnchor);
      console.log(`  Line: "${text.substring(0, 50)}..."`);
    }
  }
}

function getText(fullText: string, textAnchor: any): string {
  if (!textAnchor || !textAnchor.textSegments) return '';
  let text = '';
  for (const segment of textAnchor.textSegments) {
    const startIndex = Number(segment.startIndex) || 0;
    const endIndex = Number(segment.endIndex) || 0;
    text += fullText.substring(startIndex, endIndex);
  }
  return text.trim();
}

main().catch(console.error);
