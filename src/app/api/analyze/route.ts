import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { FormSection, ExtractedField, PageInfo } from '@/lib/types'
import { extractFormFields, DetectedLabel } from '@/lib/document-ai'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_KEY,
})

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const pdfFile = formData.get('pdf') as File

    if (!pdfFile) {
      return NextResponse.json({ error: 'No PDF file provided' }, { status: 400 })
    }

    // Convert file to buffer
    const bytes = await pdfFile.arrayBuffer()
    const pdfBuffer = Buffer.from(bytes)
    const base64 = pdfBuffer.toString('base64')

    // Step 1: Extract form data using Document AI
    console.log('Extracting form data with Document AI...')
    let extractedFields: ExtractedField[] = []
    let pages: PageInfo[] = []
    let detectedLabels: DetectedLabel[] = []

    try {
      const result = await extractFormFields(pdfBuffer)
      extractedFields = result.extractedFields
      pages = result.pages
      detectedLabels = result.detectedLabels
      console.log(`Document AI extracted ${extractedFields.length} checkbox/radio fields, ${detectedLabels.length} text labels from ${pages.length} pages`)
    } catch (docAIError) {
      console.error('Document AI extraction failed:', docAIError)
      // Continue without coordinates - will use fallback in fill
    }

    // Step 2: Use Claude to analyze the PDF and calculate input positions based on label positions
    console.log('Analyzing form with Claude...')
    const sections = await analyzeWithClaudeVision(base64, extractedFields, detectedLabels)

    return NextResponse.json({
      sections,
      extractedFields,
      pages,
    })
  } catch (error) {
    console.error('Error analyzing PDF:', error)
    return NextResponse.json(
      { error: 'Failed to analyze PDF form' },
      { status: 500 }
    )
  }
}

/**
 * Use Claude vision to analyze PDF and extract ALL form fields
 * Pass Document AI checkbox data and label positions for accurate coordinate calculation
 */
async function analyzeWithClaudeVision(
  base64: string,
  extractedCheckboxes: ExtractedField[],
  detectedLabels: DetectedLabel[]
): Promise<FormSection[]> {
  // Create a summary of checkbox fields that have coordinates
  const checkboxInfo = extractedCheckboxes.length > 0
    ? `\n\nCHECKBOX/RADIO FIELDS WITH COORDINATES (use these IDs for extractedFieldIds):
${extractedCheckboxes.map(f => `- "${f.fieldName}" (id: ${f.id}, page: ${f.pageNumber})`).join('\n')}`
    : ''

  // Create label position data - filter to form-like labels on page 0
  const formLabels = detectedLabels.filter(l =>
    l.pageNumber === 0 &&
    l.text.match(/^(First|Last|Middle|Date|Age|Height|Weight|Gender|Primary|Occupation|Today|Preferred|Place|City|State|Zip|Address|Apt|Secondary|Email|Phone|Birth|Name)/i)
  )

  const labelInfo = formLabels.length > 0
    ? `\n\nEXACT LABEL POSITIONS FROM OCR (use these to calculate input field positions):
${formLabels.map(l => {
      const bbox = l.boundingBox
      return `- "${l.text}" at x=(${bbox.xMin.toFixed(3)} to ${bbox.xMax.toFixed(3)}), y=(${bbox.yMin.toFixed(3)} to ${bbox.yMax.toFixed(3)})`
    }).join('\n')}`
    : ''

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 16000,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'document',
            source: {
              type: 'base64',
              media_type: 'application/pdf',
              data: base64,
            },
          },
          {
            type: 'text',
            text: `Analyze this PDF form and extract ALL fields that need to be filled out.
${checkboxInfo}
${labelInfo}

Return a JSON object (no markdown, no code blocks) with this structure:
{"sections":[{"id":"section-id","title":"Section Title","description":"Brief description","fields":[{"id":"field-id","label":"Question to ask user","type":"text|textarea|number|date|email|phone|select|multiselect|radio|checkbox","required":true,"placeholder":"hint","options":["opt1","opt2"],"extractedFieldIds":["field-0-1"],"estimatedBoundingBox":{"pageNumber":0,"xMin":0.145,"xMax":0.35,"yMin":0.241,"yMax":0.255}}]}]}

IMPORTANT GUIDELINES:
1. Include ALL form fields - text inputs, dates, checkboxes, radio buttons, etc.
2. For checkbox/radio fields, use their exact IDs in extractedFieldIds (no estimatedBoundingBox needed)
3. For TEXT INPUT fields, calculate estimatedBoundingBox from the LABEL POSITIONS above
4. Group related fields into logical sections
5. Use appropriate types: "text" for names, "date" for dates, "radio" for single-select
6. For Gender with Male/Female checkboxes, use "radio" type with options ["Male", "Female"]
7. For Education Level checkboxes, use "radio" type

CALCULATING INPUT POSITIONS FROM LABEL POSITIONS:
- The input area starts RIGHT AFTER the label (xMin = label's xMax + 0.005)
- The input area ends at the NEXT label's xMin, or at ~0.95 if last in row
- yMin and yMax should match the label's y coordinates (same row)
- Example: "First Name" label ends at x=0.141, next label "Middle Name" starts at x=0.352
  So input box is: xMin=0.145, xMax=0.348, yMin=0.241, yMax=0.255

Return ONLY valid JSON, no markdown formatting.`,
          },
        ],
      },
    ],
  })

  return parseClaudeResponse(response)
}

/**
 * Parse Claude's response to extract form sections
 */
function parseClaudeResponse(response: Anthropic.Message): FormSection[] {
  const content = response.content[0]
  if (content.type !== 'text') {
    throw new Error('Unexpected response type')
  }

  let jsonStr = content.text.trim()

  // Remove markdown code blocks if present
  if (jsonStr.startsWith('```json')) {
    jsonStr = jsonStr.slice(7)
  } else if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.slice(3)
  }
  if (jsonStr.endsWith('```')) {
    jsonStr = jsonStr.slice(0, -3)
  }
  jsonStr = jsonStr.trim()

  // Try to find JSON object in the response
  const jsonMatch = jsonStr.match(/\{[\s\S]*\}/)
  if (jsonMatch) {
    jsonStr = jsonMatch[0]
  }

  const parsed = JSON.parse(jsonStr)
  const sections = parsed.sections

  if (!sections || !Array.isArray(sections)) {
    throw new Error('Invalid sections format')
  }

  return sections
}
