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

    // Format collected data for the prompt
    const formattedData: { [key: string]: string } = {}
    for (const [key, value] of Object.entries(collectedData)) {
      if (Array.isArray(value)) {
        formattedData[key] = value.join(', ')
      } else if (typeof value === 'boolean') {
        formattedData[key] = value ? 'Yes' : 'No'
      } else if (value) {
        formattedData[key] = String(value)
      }
    }

    // Load the original PDF
    const pdfBytes = await pdfFile.arrayBuffer()
    const base64 = Buffer.from(pdfBytes).toString('base64')

    // Use Claude to determine precise coordinates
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
              text: `You are a PDF form filling expert. Your task is to place text at EXACT coordinates on this form.

CRITICAL COORDINATE SYSTEM INFO:
- PDF uses points (1 inch = 72 points)
- Letter size: 612 points wide, 792 points tall
- Origin (0,0) is BOTTOM-LEFT corner
- Y increases going UP (so y=792 is top, y=0 is bottom)
- X increases going RIGHT (x=0 is left edge, x=612 is right edge)

FORM LAYOUT REFERENCE (for page 1 of typical medical form):
- Top margin starts around y=750
- Each line of text is roughly 18-20 points apart
- Left margin is around x=50-70
- Form field blanks (lines) typically start after the label
- First Name field is usually around x=100, Last Name around x=400

USER'S DATA TO PLACE:
${JSON.stringify(formattedData, null, 2)}

TASK: Look at each page of the PDF carefully. For each piece of user data, find the EXACT blank field where it belongs and calculate precise coordinates.

OUTPUT FORMAT - Return a JSON array (no markdown):
[{"text":"value","page":0,"x":123,"y":456,"fontSize":9}]

RULES:
1. Use fontSize 9 or 10 (small enough to fit in fields)
2. Place text INSIDE the blank lines, not on top of labels
3. For checkboxes, use "X" centered in the box
4. Page numbers are 0-indexed (first page = 0)
5. Measure carefully - look at where blank underlines START
6. For multi-word fields, start at the LEFT edge of the blank
7. Y coordinate should place text ABOVE the underline (add ~3 points)
8. Only include fields that have data to fill

EXAMPLE for a name field with underline from x=100 to x=200 at y=700:
{"text":"John","page":0,"x":102,"y":703,"fontSize":9}

Be VERY precise. Look at each field location carefully before outputting coordinates.

Return ONLY the JSON array.`,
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

      // Find JSON array in response
      const arrayMatch = jsonStr.match(/\[[\s\S]*\]/)
      if (arrayMatch) {
        jsonStr = arrayMatch[0]
      }

      annotations = JSON.parse(jsonStr)

      if (!Array.isArray(annotations)) {
        throw new Error('Response is not an array')
      }
    } catch (parseError) {
      console.error('Failed to parse Claude response:', content.text.substring(0, 1000))
      console.error('Parse error:', parseError)
      throw new Error('Failed to determine form field positions')
    }

    console.log(`Placing ${annotations.length} text annotations on PDF`)

    // Load the PDF and add text annotations
    const pdfDoc = await PDFDocument.load(pdfBytes)
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const pages = pdfDoc.getPages()

    for (const annotation of annotations) {
      const pageIndex = annotation.page || 0
      if (pageIndex >= 0 && pageIndex < pages.length && annotation.text) {
        const page = pages[pageIndex]
        const fontSize = annotation.fontSize || 9

        // Validate coordinates are reasonable
        const x = Math.max(0, Math.min(612, annotation.x))
        const y = Math.max(0, Math.min(792, annotation.y))

        try {
          page.drawText(String(annotation.text), {
            x: x,
            y: y,
            size: fontSize,
            font: font,
            color: rgb(0, 0, 0),
          })
        } catch (drawError) {
          console.error(`Error drawing text "${annotation.text}" at (${x}, ${y}):`, drawError)
        }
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
