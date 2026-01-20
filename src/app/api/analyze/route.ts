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
              text: `Analyze this PDF form and extract the key fields that need to be filled out. Be concise - consolidate similar fields and focus on the most important information.

Return a JSON object (no markdown, no code blocks) with this structure:
{"sections":[{"id":"section-id","title":"Section Title","description":"Brief description","fields":[{"id":"field-id","label":"Question to ask user","type":"text|textarea|number|date|email|phone|select|multiselect|radio","required":true,"placeholder":"hint","options":["opt1","opt2"]}]}]}

Guidelines:
- Group related fields into 8-12 logical sections max
- Combine similar checkbox lists into single multiselect fields
- For large lists of conditions (medical history, symptoms), group into categories with multiselect
- Use "radio" for Yes/No, "multiselect" for check-all-that-apply, "select" for pick-one
- Keep field labels as friendly questions
- Only include placeholder for text inputs, options for select/radio/multiselect
- Skip helpText to save space - make labels self-explanatory
- Prioritize: personal info, contact, medical history, current medications, allergies, lifestyle

Return ONLY valid JSON, no markdown formatting.`,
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
      sections = parsed.sections

      if (!sections || !Array.isArray(sections)) {
        throw new Error('Invalid sections format')
      }
    } catch (parseError) {
      console.error('Failed to parse Claude response:', content.text.substring(0, 500))
      console.error('Parse error:', parseError)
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
