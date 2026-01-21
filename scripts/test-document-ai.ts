/**
 * Test script to verify Google Document AI Form Parser connection
 * Run with: npx tsx scripts/test-document-ai.ts [path-to-pdf]
 */

import { DocumentProcessorServiceClient } from '@google-cloud/documentai';
import * as fs from 'fs';
import * as path from 'path';

// Load the service account key
const keyPath = path.join(process.cwd(), 'form-chat-485020-01f77a0be586.json');
const credentials = JSON.parse(fs.readFileSync(keyPath, 'utf-8'));

const projectId = credentials.project_id;
const location = 'us'; // Document AI location

// Form Parser processor ID - needs to be created in GCP console
// or via API if the service account has permissions
const processorId = process.env.DOCUMENT_AI_PROCESSOR_ID || '';

async function testWithProcessor(client: DocumentProcessorServiceClient, pdfPath: string) {
  if (!processorId) {
    console.log('\nNo processor ID specified. Set DOCUMENT_AI_PROCESSOR_ID environment variable.');
    console.log('Or create a Form Parser processor in the GCP console:');
    console.log('  https://console.cloud.google.com/ai/document-ai/processors');
    return;
  }

  const processorName = `projects/${projectId}/locations/${location}/processors/${processorId}`;
  console.log(`\nTesting processor: ${processorName}`);

  // Read the PDF file
  const pdfBuffer = fs.readFileSync(pdfPath);
  const base64Content = pdfBuffer.toString('base64');

  console.log(`Processing PDF: ${pdfPath} (${pdfBuffer.length} bytes)`);

  const request = {
    name: processorName,
    rawDocument: {
      content: base64Content,
      mimeType: 'application/pdf',
    },
  };

  const [result] = await client.processDocument(request);
  const { document } = result;

  if (!document) {
    console.log('No document returned');
    return;
  }

  console.log('\n=== Document AI Results ===');
  console.log(`Pages: ${document.pages?.length || 0}`);

  // Show page dimensions
  if (document.pages) {
    for (const page of document.pages) {
      console.log(`\nPage ${page.pageNumber}:`);
      console.log(`  Dimensions: ${page.dimension?.width} x ${page.dimension?.height} ${page.dimension?.unit}`);

      // Show form fields
      if (page.formFields && page.formFields.length > 0) {
        console.log(`  Form fields: ${page.formFields.length}`);
        for (const field of page.formFields.slice(0, 5)) {
          const fieldName = field.fieldName?.textAnchor?.content ||
            getText(document.text || '', field.fieldName?.textAnchor);
          const fieldValue = field.fieldValue?.textAnchor?.content ||
            getText(document.text || '', field.fieldValue?.textAnchor);
          console.log(`    - "${fieldName?.trim()}": "${fieldValue?.trim()}"`);
          if (field.fieldValue?.boundingPoly?.normalizedVertices) {
            const verts = field.fieldValue.boundingPoly.normalizedVertices;
            console.log(`      BoundingBox: (${verts[0]?.x?.toFixed(3)}, ${verts[0]?.y?.toFixed(3)}) to (${verts[2]?.x?.toFixed(3)}, ${verts[2]?.y?.toFixed(3)})`);
          }
        }
        if (page.formFields.length > 5) {
          console.log(`    ... and ${page.formFields.length - 5} more fields`);
        }
      }
    }
  }

  console.log('\n✓ Document AI processing successful!');
}

function getText(fullText: string, textAnchor: any): string {
  if (!textAnchor || !textAnchor.textSegments) return '';
  let text = '';
  for (const segment of textAnchor.textSegments) {
    const startIndex = Number(segment.startIndex) || 0;
    const endIndex = Number(segment.endIndex) || 0;
    text += fullText.substring(startIndex, endIndex);
  }
  return text;
}

async function listProcessors(client: DocumentProcessorServiceClient) {
  const parent = `projects/${projectId}/locations/${location}`;
  console.log(`\nListing processors in: ${parent}`);

  try {
    const [processors] = await client.listProcessors({ parent });

    if (processors.length === 0) {
      console.log('\nNo processors found. You need to create a Form Parser processor in the GCP console.');
      console.log('Visit: https://console.cloud.google.com/ai/document-ai/processors');
      console.log(`Make sure you're in project: ${projectId}`);
    } else {
      console.log(`\nFound ${processors.length} processor(s):`);
      for (const processor of processors) {
        console.log(`  - ${processor.displayName} (${processor.type})`);
        console.log(`    Name: ${processor.name}`);
        console.log(`    State: ${processor.state}`);
        // Extract processor ID from name
        const parts = processor.name?.split('/');
        const id = parts?.[parts.length - 1];
        console.log(`    Processor ID: ${id}`);
      }
    }
  } catch (error: any) {
    if (error.code === 7) {
      console.log('\nCannot list processors - service account may not have documentai.processors.list permission.');
      console.log('But we can still try to use a processor directly if we have its ID.');
    } else {
      throw error;
    }
  }
}

async function main() {
  console.log('Testing Document AI connection...');
  console.log(`Project ID: ${projectId}`);
  console.log(`Location: ${location}`);

  // Create the client with explicit credentials
  const client = new DocumentProcessorServiceClient({
    credentials: credentials,
    apiEndpoint: `${location}-documentai.googleapis.com`,
  });

  // Try to list processors first
  await listProcessors(client);

  // If a PDF path is provided, test processing
  const pdfPath = process.argv[2];
  if (pdfPath) {
    await testWithProcessor(client, pdfPath);
  } else if (processorId) {
    console.log('\nNo PDF path provided. Usage: npx tsx scripts/test-document-ai.ts <path-to-pdf>');
  }

  console.log('\n✓ Document AI connection test complete!');
}

main().catch(error => {
  console.error('\n✗ Document AI connection failed:');
  console.error(error);
  process.exit(1);
});
