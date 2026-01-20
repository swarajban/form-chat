import { NextRequest, NextResponse } from 'next/server'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { CollectedData } from '@/lib/types'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const pdfFile = formData.get('pdf') as File
    const dataStr = formData.get('data') as string

    if (!pdfFile || !dataStr) {
      return NextResponse.json({ error: 'Missing PDF or form data' }, { status: 400 })
    }

    const collectedData: CollectedData = JSON.parse(dataStr)

    // Create a new PDF with the collected data as a clean summary
    const summaryDoc = await PDFDocument.create()
    const font = await summaryDoc.embedFont(StandardFonts.Helvetica)
    const boldFont = await summaryDoc.embedFont(StandardFonts.HelveticaBold)

    // Format the data nicely
    const formatValue = (value: string | string[] | boolean): string => {
      if (Array.isArray(value)) {
        return value.join(', ')
      }
      if (typeof value === 'boolean') {
        return value ? 'Yes' : 'No'
      }
      return String(value || '')
    }

    // Group data by sections based on field ID prefixes
    const sections: { [key: string]: { [key: string]: string } } = {}

    for (const [key, value] of Object.entries(collectedData)) {
      const formattedValue = formatValue(value)
      if (!formattedValue) continue

      // Try to determine section from key
      const parts = key.split('-')
      let sectionName = 'General Information'

      if (key.includes('address') || key.includes('city') || key.includes('state') || key.includes('zip')) {
        sectionName = 'Address Information'
      } else if (key.includes('phone') || key.includes('email') || key.includes('fax')) {
        sectionName = 'Contact Information'
      } else if (key.includes('medical') || key.includes('condition') || key.includes('disease') || key.includes('history')) {
        sectionName = 'Medical History'
      } else if (key.includes('medication') || key.includes('supplement') || key.includes('allergy')) {
        sectionName = 'Medications & Allergies'
      } else if (key.includes('emergency')) {
        sectionName = 'Emergency Contact'
      } else if (key.includes('pharmacy')) {
        sectionName = 'Pharmacy Information'
      } else if (key.includes('physician') || key.includes('doctor')) {
        sectionName = 'Physician Information'
      } else if (parts[0] && parts[0].length > 2) {
        sectionName = parts[0].charAt(0).toUpperCase() + parts[0].slice(1).replace(/-/g, ' ')
      }

      if (!sections[sectionName]) {
        sections[sectionName] = {}
      }

      // Clean up the key for display
      const displayKey = key
        .replace(/-/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase())

      sections[sectionName][displayKey] = formattedValue
    }

    // Create pages with the summary
    let currentPage = summaryDoc.addPage([612, 792]) // Letter size
    let yPosition = 750
    const leftMargin = 50
    const lineHeight = 16
    const sectionSpacing = 25

    // Title
    currentPage.drawText('Form Data Summary', {
      x: leftMargin,
      y: yPosition,
      size: 20,
      font: boldFont,
      color: rgb(0, 0, 0),
    })
    yPosition -= 30

    currentPage.drawText('Use this summary to fill out your form', {
      x: leftMargin,
      y: yPosition,
      size: 10,
      font: font,
      color: rgb(0.4, 0.4, 0.4),
    })
    yPosition -= 40

    // Draw sections
    for (const [sectionName, fields] of Object.entries(sections)) {
      // Check if we need a new page
      if (yPosition < 100) {
        currentPage = summaryDoc.addPage([612, 792])
        yPosition = 750
      }

      // Section header
      currentPage.drawText(sectionName, {
        x: leftMargin,
        y: yPosition,
        size: 14,
        font: boldFont,
        color: rgb(0.1, 0.4, 0.7),
      })
      yPosition -= 5

      // Draw line under section header
      currentPage.drawLine({
        start: { x: leftMargin, y: yPosition },
        end: { x: 562, y: yPosition },
        thickness: 1,
        color: rgb(0.8, 0.8, 0.8),
      })
      yPosition -= lineHeight

      // Fields
      for (const [fieldName, fieldValue] of Object.entries(fields)) {
        if (yPosition < 50) {
          currentPage = summaryDoc.addPage([612, 792])
          yPosition = 750
        }

        // Field name
        currentPage.drawText(`${fieldName}:`, {
          x: leftMargin,
          y: yPosition,
          size: 10,
          font: boldFont,
          color: rgb(0.3, 0.3, 0.3),
        })

        // Field value - handle long text
        const maxWidth = 350
        const valueX = 200
        let valueText = fieldValue

        // Truncate if too long
        if (valueText.length > 60) {
          // Wrap text
          const words = valueText.split(' ')
          let line = ''
          let lines: string[] = []

          for (const word of words) {
            if ((line + word).length > 55) {
              lines.push(line.trim())
              line = word + ' '
            } else {
              line += word + ' '
            }
          }
          if (line.trim()) lines.push(line.trim())

          for (let i = 0; i < Math.min(lines.length, 3); i++) {
            currentPage.drawText(lines[i], {
              x: valueX,
              y: yPosition - (i * lineHeight),
              size: 10,
              font: font,
              color: rgb(0, 0, 0),
            })
          }
          yPosition -= (Math.min(lines.length, 3) - 1) * lineHeight
        } else {
          currentPage.drawText(valueText, {
            x: valueX,
            y: yPosition,
            size: 10,
            font: font,
            color: rgb(0, 0, 0),
          })
        }

        yPosition -= lineHeight
      }

      yPosition -= sectionSpacing
    }

    // Add a final note
    if (yPosition < 100) {
      currentPage = summaryDoc.addPage([612, 792])
      yPosition = 750
    }

    yPosition -= 20
    currentPage.drawText('Generated by Form Chat', {
      x: leftMargin,
      y: 30,
      size: 8,
      font: font,
      color: rgb(0.6, 0.6, 0.6),
    })

    // Save the summary PDF
    const summaryPdfBytes = await summaryDoc.save()

    // Return the filled PDF
    return new NextResponse(Buffer.from(summaryPdfBytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="form-data-summary.pdf"',
      },
    })
  } catch (error) {
    console.error('Error creating PDF summary:', error)
    return NextResponse.json(
      { error: 'Failed to create PDF summary' },
      { status: 500 }
    )
  }
}
