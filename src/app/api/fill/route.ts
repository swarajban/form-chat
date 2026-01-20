import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { CollectedData } from '@/lib/types'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_KEY,
})

interface TextAnnotation {
  text: string
  page: number
  x: number
  y: number
  fontSize?: number
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const pdfFile = formData.get('pdf') as File
    const dataStr = formData.get('data') as string

    if (!pdfFile || !dataStr) {
      return NextResponse.json({ error: 'Missing PDF or form data' }, { status: 400 })
    }

    const collectedData: CollectedData = JSON.parse(dataStr)

    // Load the original PDF
    const pdfBytes = await pdfFile.arrayBuffer()
    const base64 = Buffer.from(pdfBytes).toString('base64')

    // Use Claude to determine where to place text on the PDF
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
              text: `You are an expert at filling out PDF forms. I have collected the following information from a user:

${JSON.stringify(collectedData, null, 2)}

Looking at this PDF form, determine the exact coordinates where each piece of information should be placed.

Return a JSON array of text annotations with this structure:
[
  {
    "text": "The text to write",
    "page": 0,  // 0-indexed page number
    "x": 150,   // X coordinate from left edge in points (1 inch = 72 points)
    "y": 700,   // Y coordinate from bottom edge in points
    "fontSize": 10  // Optional, defaults to 10
  }
]

Guidelines:
- PDF coordinates start from bottom-left corner
- Standard letter size is 612 x 792 points
- Form fields are typically around y=700 at the top, y=50 at the bottom
- X coordinates typically range from 50 (left margin) to 550 (right edge)
- Place text where the blank lines or form fields appear
- For checkboxes, use "X" or "✓" as the text and position it in the checkbox
- For multiple choice, only mark the selected option
- Match the field labels in the form to map the collected data appropriately
- Account for the actual field_id names when mapping - they describe what data goes where

Return ONLY the JSON array, no other text.`,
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

    let annotations: TextAnnotation[]
    try {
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

      annotations = JSON.parse(jsonStr)
    } catch (parseError) {
      console.error('Failed to parse Claude response:', content.text)
      throw new Error('Failed to determine form field positions')
    }

    // Load the PDF and add text annotations
    const pdfDoc = await PDFDocument.load(pdfBytes)
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const pages = pdfDoc.getPages()

    for (const annotation of annotations) {
      const pageIndex = annotation.page || 0
      if (pageIndex >= 0 && pageIndex < pages.length) {
        const page = pages[pageIndex]
        const fontSize = annotation.fontSize || 10

        // Draw the text
        page.drawText(annotation.text || '', {
          x: annotation.x,
          y: annotation.y,
          size: fontSize,
          font: font,
          color: rgb(0, 0, 0),
        })
      }
    }

    // Save the modified PDF
    const filledPdfBytes = await pdfDoc.save()

    // Return the filled PDF
    return new NextResponse(Buffer.from(filledPdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="filled-form.pdf"',
      },
    })
  } catch (error) {
    console.error('Error filling PDF:', error)
    return NextResponse.json(
      { error: 'Failed to fill PDF form' },
      { status: 500 }
    )
  }
}
