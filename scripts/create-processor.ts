/**
 * Script to create a Form Parser processor in Document AI
 * Run with: npx tsx scripts/create-processor.ts
 */

import { DocumentProcessorServiceClient } from '@google-cloud/documentai';
import * as fs from 'fs';
import * as path from 'path';

// Load the service account key
const keyPath = path.join(process.cwd(), 'form-chat-485020-01f77a0be586.json');
const credentials = JSON.parse(fs.readFileSync(keyPath, 'utf-8'));

const projectId = credentials.project_id;
const location = 'us'; // Document AI location

async function main() {
  console.log('Creating Form Parser processor...');
  console.log(`Project ID: ${projectId}`);
  console.log(`Location: ${location}`);

  // Create the client with explicit credentials
  const client = new DocumentProcessorServiceClient({
    credentials: credentials,
    apiEndpoint: `${location}-documentai.googleapis.com`,
  });

  const parent = `projects/${projectId}/locations/${location}`;

  try {
    // Create a Form Parser processor
    const [processor] = await client.createProcessor({
      parent,
      processor: {
        displayName: 'form-chat-form-parser',
        type: 'FORM_PARSER_PROCESSOR',
      },
    });

    console.log('\n✓ Processor created successfully!');
    console.log(`  Name: ${processor.name}`);
    console.log(`  Display Name: ${processor.displayName}`);
    console.log(`  Type: ${processor.type}`);
    console.log(`  State: ${processor.state}`);

    // Extract and display the processor ID
    const parts = processor.name?.split('/');
    const processorId = parts?.[parts.length - 1];
    console.log(`\n  Processor ID: ${processorId}`);
    console.log(`\nSet this in your .env.local file:`);
    console.log(`  DOCUMENT_AI_PROCESSOR_ID=${processorId}`);
  } catch (error: any) {
    if (error.code === 6) {
      console.log('\nProcessor may already exist. Error:', error.message);
    } else if (error.code === 7) {
      console.log('\nPermission denied to create processor.');
      console.log('Please create a Form Parser processor manually in the GCP console:');
      console.log('  https://console.cloud.google.com/ai/document-ai/processors');
      console.log(`  Project: ${projectId}`);
      console.log('  Then set the processor ID in .env.local:');
      console.log('  DOCUMENT_AI_PROCESSOR_ID=<your-processor-id>');
    } else {
      throw error;
    }
  }
}

main().catch(error => {
  console.error('\n✗ Failed to create processor:');
  console.error(error);
  process.exit(1);
});
