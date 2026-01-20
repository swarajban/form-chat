import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { FormSection } from '@/lib/types'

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

    // Convert file to base64
    const bytes = await pdfFile.arrayBuffer()
    const base64 = Buffer.from(bytes).toString('base64')

    // Call Claude to analyze the PDF
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 8000,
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
              text: `You are an expert at analyzing PDF forms and extracting the fields that need to be filled out.

Analyze this PDF form and extract ALL fillable fields. For each field, identify:
1. The field label/name
2. The type of input needed (text, date, checkbox, radio, select, etc.)
3. Whether it appears to be required
4. Any options for select/radio/checkbox fields
5. Any helpful context about what information is expected

Group related fields into logical sections (e.g., "Personal Information", "Contact Details", "Medical History", etc.).

Return your analysis as a JSON object with this exact structure:
{
  "sections": [
    {
      "id": "unique-section-id",
      "title": "Section Title",
      "description": "Brief description of this section",
      "fields": [
        {
          "id": "unique-field-id",
          "label": "Field Label (as a question or clear prompt)",
          "type": "text|textarea|number|date|email|phone|select|multiselect|checkbox|radio|address|name",
          "required": true|false,
          "placeholder": "Example placeholder text",
          "helpText": "Additional context to help user understand what to enter",
          "options": ["Option 1", "Option 2"] // only for select, multiselect, radio, checkbox types
        }
      ]
    }
  ]
}

Important guidelines:
- Convert field labels into friendly, conversational questions where appropriate
- Group related fields logically (personal info together, address fields together, medical conditions together, etc.)
- For checkbox lists (like medical conditions), use "multiselect" type with all options
- For Yes/No questions, use "radio" type with ["Yes", "No"] options
- For single checkboxes, use "checkbox" type
- For tables (like medications, allergies), create appropriate text/textarea fields
- Make placeholder text helpful and specific
- Add helpText for complex or sensitive questions
- Use appropriate field types: date for dates, email for emails, phone for phone numbers
- For address fields that span multiple inputs (street, city, state, zip), you can either create separate fields or use the "address" type
- For name fields (first, middle, last), create separate fields or use "name" type for full name

Return ONLY the JSON object, no other text.`,
            },
          ],
        },
      ],
    })

    // Extract the JSON from Claude's response
    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type')
    }

    // Parse the JSON response
    let sections: FormSection[]
    try {
      // Try to extract JSON from the response (handle potential markdown code blocks)
      let jsonStr = content.text.trim()
      if (jsonStr.startsWith('```json')) {
        jsonStr = jsonStr.slice(7)
      }
      if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.slice(3)
      }
      if (jsonStr.endsWith('```')) {
        jsonStr = jsonStr.slice(0, -3)
      }
      jsonStr = jsonStr.trim()

      const parsed = JSON.parse(jsonStr)
      sections = parsed.sections
    } catch (parseError) {
      console.error('Failed to parse Claude response:', content.text)
      throw new Error('Failed to parse form analysis')
    }

    return NextResponse.json({ sections })
  } catch (error) {
    console.error('Error analyzing PDF:', error)
    return NextResponse.json(
      { error: 'Failed to analyze PDF form' },
      { status: 500 }
    )
  }
}
