/**
 * Google Document AI integration for form field extraction
 */

import { DocumentProcessorServiceClient } from '@google-cloud/documentai';
import { ExtractedField, PageInfo, NormalizedBoundingBox } from './types';
import * as fs from 'fs';
import * as path from 'path';

// Load credentials from environment variable (base64) or file
let credentials: any = null;

if (process.env.GOOGLE_CREDENTIALS_BASE64) {
  // Vercel/production: load from base64-encoded env var
  try {
    const decoded = Buffer.from(process.env.GOOGLE_CREDENTIALS_BASE64, 'base64').toString('utf-8');
    credentials = JSON.parse(decoded);
  } catch (e) {
    console.error('Failed to parse GOOGLE_CREDENTIALS_BASE64:', e);
  }
} else {
  // Local development: load from file
  const credentialsPath = path.join(process.cwd(), 'form-chat-485020-01f77a0be586.json');
  try {
    credentials = JSON.parse(fs.readFileSync(credentialsPath, 'utf-8'));
  } catch {
    console.warn('Could not load GCP credentials from file');
  }
}

const projectId = credentials?.project_id || process.env.GCP_PROJECT_ID || 'form-chat-485020';
const location = 'us';
const processorId = process.env.DOCUMENT_AI_PROCESSOR_ID || 'c05924817d3bbc47';

// Create the Document AI client
let client: DocumentProcessorServiceClient | null = null;

function getClient(): DocumentProcessorServiceClient {
  if (!client) {
    client = new DocumentProcessorServiceClient({
      credentials: credentials || undefined,
      apiEndpoint: `${location}-documentai.googleapis.com`,
    });
  }
  return client;
}

// Label detected by OCR with its position
export interface DetectedLabel {
  text: string;
  pageNumber: number;
  boundingBox: NormalizedBoundingBox;
}

export interface DocumentAIResult {
  extractedFields: ExtractedField[];
  pages: PageInfo[];
  detectedLabels: DetectedLabel[];  // All text labels found by OCR
}

/**
 * Extract text from a text anchor using the full document text
 */
function getTextFromAnchor(fullText: string, textAnchor: any): string {
  if (!textAnchor || !textAnchor.textSegments) return '';
  let text = '';
  for (const segment of textAnchor.textSegments) {
    const startIndex = Number(segment.startIndex) || 0;
    const endIndex = Number(segment.endIndex) || 0;
    text += fullText.substring(startIndex, endIndex);
  }
  return text.trim();
}

/**
 * Convert Document AI bounding poly to normalized bounding box
 */
function getBoundingBox(boundingPoly: any): NormalizedBoundingBox | null {
  if (!boundingPoly?.normalizedVertices || boundingPoly.normalizedVertices.length < 4) {
    return null;
  }

  const vertices = boundingPoly.normalizedVertices;

  // Document AI returns vertices in order: top-left, top-right, bottom-right, bottom-left
  // Extract min/max coordinates
  let xMin = 1, xMax = 0, yMin = 1, yMax = 0;

  for (const vertex of vertices) {
    const x = vertex.x || 0;
    const y = vertex.y || 0;
    xMin = Math.min(xMin, x);
    xMax = Math.max(xMax, x);
    yMin = Math.min(yMin, y);
    yMax = Math.max(yMax, y);
  }

  return { xMin, xMax, yMin, yMax };
}

/**
 * Determine field type from Document AI field data
 */
function determineFieldType(field: any): ExtractedField['fieldType'] {
  // Check for checkbox markers in the value
  const valueText = field.fieldValue?.textAnchor?.content || '';
  if (valueText.includes('☐') || valueText.includes('☑') || valueText.includes('✓') || valueText.includes('✗')) {
    return 'CHECKBOX';
  }

  // Check field name for common patterns
  const fieldName = (field.fieldName?.textAnchor?.content || '').toLowerCase();

  if (fieldName.includes('date') || fieldName.includes('dob') || fieldName.includes('birth')) {
    return 'DATE';
  }

  if (fieldName.includes('signature') || fieldName.includes('sign here')) {
    return 'SIGNATURE';
  }

  // Check for yes/no patterns which are often radio buttons
  if (/^(yes|no)$/i.test(fieldName.trim())) {
    return 'RADIO';
  }

  return 'TEXT';
}

/**
 * Process a PDF with Document AI Form Parser
 */
export async function extractFormFields(pdfBuffer: Buffer): Promise<DocumentAIResult> {
  const client = getClient();
  const processorName = `projects/${projectId}/locations/${location}/processors/${processorId}`;

  const request = {
    name: processorName,
    rawDocument: {
      content: pdfBuffer.toString('base64'),
      mimeType: 'application/pdf',
    },
  };

  const [result] = await client.processDocument(request);
  const document = result.document;

  if (!document) {
    throw new Error('Document AI returned no document');
  }

  const fullText = document.text || '';
  const extractedFields: ExtractedField[] = [];
  const pages: PageInfo[] = [];
  const detectedLabels: DetectedLabel[] = [];

  // Process each page
  if (document.pages) {
    for (const page of document.pages) {
      const pageNumber = (page.pageNumber || 1) - 1; // Convert to 0-indexed

      // Get page dimensions
      // Document AI returns pixel dimensions, we need to convert to points for PDF
      // Standard PDF assumes 72 points per inch
      const widthPixels = page.dimension?.width || 0;
      const heightPixels = page.dimension?.height || 0;

      // Estimate points: medical forms are typically letter size (8.5 x 11 inches)
      // The pixel dimensions suggest ~206 DPI (1758 / 8.5 ≈ 206)
      const dpi = widthPixels > 0 ? widthPixels / 8.5 : 200;
      const widthPoints = (widthPixels / dpi) * 72;
      const heightPoints = (heightPixels / dpi) * 72;

      pages.push({
        pageNumber,
        widthPoints,
        heightPoints,
        widthPixels,
        heightPixels,
      });

      // Process form fields
      if (page.formFields) {
        for (const field of page.formFields) {
          const fieldName = field.fieldName?.textAnchor?.content ||
            getTextFromAnchor(fullText, field.fieldName?.textAnchor);

          const fieldValue = field.fieldValue?.textAnchor?.content ||
            getTextFromAnchor(fullText, field.fieldValue?.textAnchor);

          const valueBoundingBox = getBoundingBox(field.fieldValue?.boundingPoly);
          const nameBoundingBox = getBoundingBox(field.fieldName?.boundingPoly);

          // Skip fields without valid bounding boxes
          if (!valueBoundingBox || !nameBoundingBox) {
            continue;
          }

          // Skip fields with empty names
          if (!fieldName.trim()) {
            continue;
          }

          const confidence = field.fieldValue?.confidence || field.fieldName?.confidence || 0;

          extractedFields.push({
            id: `field-${pageNumber}-${extractedFields.length}`,
            fieldName: fieldName.trim(),
            fieldValue: fieldValue.trim() || null,
            pageNumber,
            valueBoundingBox,
            nameBoundingBox,
            fieldType: determineFieldType(field),
            confidence,
          });
        }
      }

      // Extract text lines as labels (for calculating input field positions)
      if (page.lines) {
        for (const line of page.lines) {
          const text = getTextFromAnchor(fullText, line.layout?.textAnchor);
          const boundingBox = getBoundingBox(line.layout?.boundingPoly);

          if (text && boundingBox) {
            detectedLabels.push({
              text: text.trim(),
              pageNumber,
              boundingBox,
            });
          }
        }
      }
    }
  }

  return { extractedFields, pages, detectedLabels };
}

/**
 * Convert normalized coordinates to PDF points
 * Document AI: origin top-left, y increases downward
 * PDF: origin bottom-left, y increases upward
 */
export function normalizedToPdfCoordinates(
  boundingBox: NormalizedBoundingBox,
  pageInfo: PageInfo,
  padding: { left: number; bottom: number } = { left: 2, bottom: 2 }
): { x: number; y: number; width: number; height: number } {
  const { xMin, xMax, yMin, yMax } = boundingBox;
  const { widthPoints, heightPoints } = pageInfo;

  // Calculate position in PDF coordinates
  // x: straight mapping
  const x = xMin * widthPoints + padding.left;

  // y: flip the coordinate (PDF origin is bottom-left)
  // yMax in Document AI coords becomes the bottom of the field
  // In PDF, we want the baseline of the text, which should be near the bottom of the field
  const y = heightPoints - (yMax * heightPoints) + padding.bottom;

  // Calculate dimensions
  const width = (xMax - xMin) * widthPoints - (2 * padding.left);
  const height = (yMax - yMin) * heightPoints - (2 * padding.bottom);

  return { x, y, width, height };
}

/**
 * Calculate appropriate font size to fit text in a bounding box
 */
export function calculateFontSize(
  text: string,
  maxWidth: number,
  maxHeight: number,
  defaultSize: number = 10,
  minSize: number = 6
): number {
  // Start with the smaller of default size or what fits the height
  let fontSize = Math.min(defaultSize, maxHeight * 0.8);

  // Estimate text width (rough approximation: 0.5 * fontSize per character for Helvetica)
  const charWidthFactor = 0.55;
  let estimatedWidth = text.length * fontSize * charWidthFactor;

  // Reduce font size until text fits
  while (estimatedWidth > maxWidth * 0.95 && fontSize > minSize) {
    fontSize -= 0.5;
    estimatedWidth = text.length * fontSize * charWidthFactor;
  }

  return Math.max(fontSize, minSize);
}
