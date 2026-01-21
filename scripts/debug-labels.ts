/**
 * Debug script to extract label positions for calculating input field locations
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
  const page = document.pages[0];

  console.log('=== Page 1 Dimensions ===');
  console.log(`Width: ${page.dimension?.width}, Height: ${page.dimension?.height}`);

  console.log('\n=== Line Analysis (form labels) ===');
  if (page.lines) {
    for (const line of page.lines) {
      const text = getText(fullText, line.layout?.textAnchor);
      const bbox = line.layout?.boundingPoly?.normalizedVertices;

      // Only show lines that look like form labels
      if (text.match(/^(First|Last|Middle|Date|Age|Height|Weight|Gender|Primary|Occupation|Today|Preferred|Place|City|State|Zip|Address|Apt|Secondary)/i)) {
        if (bbox && bbox.length >= 4) {
          const x1 = (bbox[0]?.x || 0).toFixed(3);
          const y1 = (bbox[0]?.y || 0).toFixed(3);
          const x2 = (bbox[2]?.x || 0).toFixed(3);
          const y2 = (bbox[2]?.y || 0).toFixed(3);
          console.log(`\nLine: "${text.substring(0, 80)}"`);
          console.log(`  BBox: x=(${x1} to ${x2}), y=(${y1} to ${y2})`);
        }
      }
    }
  }

  console.log('\n=== All Form Fields (from Document AI) ===');
  if (page.formFields) {
    for (const field of page.formFields) {
      const fieldName = getText(fullText, field.fieldName?.textAnchor);
      const fieldValue = getText(fullText, field.fieldValue?.textAnchor);
      const nameBbox = field.fieldName?.boundingPoly?.normalizedVertices;
      const valueBbox = field.fieldValue?.boundingPoly?.normalizedVertices;

      console.log(`\nField Name: "${fieldName}" -> Value: "${fieldValue}"`);
      if (nameBbox && nameBbox.length >= 4) {
        const x1 = (nameBbox[0]?.x || 0).toFixed(3);
        const y1 = (nameBbox[0]?.y || 0).toFixed(3);
        const x2 = (nameBbox[2]?.x || 0).toFixed(3);
        const y2 = (nameBbox[2]?.y || 0).toFixed(3);
        console.log(`  Name BBox: x=(${x1} to ${x2}), y=(${y1} to ${y2})`);
      }
      if (valueBbox && valueBbox.length >= 4) {
        const x1 = (valueBbox[0]?.x || 0).toFixed(3);
        const y1 = (valueBbox[0]?.y || 0).toFixed(3);
        const x2 = (valueBbox[2]?.x || 0).toFixed(3);
        const y2 = (valueBbox[2]?.y || 0).toFixed(3);
        console.log(`  Value BBox: x=(${x1} to ${x2}), y=(${y1} to ${y2})`);
      }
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
