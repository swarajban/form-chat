import { NextRequest, NextResponse } from 'next/server'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { CollectedData, ExtractedField, PageInfo, FormSection, FormField } from '@/lib/types'
import { normalizedToPdfCoordinates, calculateFontSize } from '@/lib/document-ai'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const pdfFile = formData.get('pdf') as File
    const dataStr = formData.get('data') as string
    const extractedFieldsStr = formData.get('extractedFields') as string
    const pagesStr = formData.get('pages') as string
    const sectionsStr = formData.get('sections') as string

    if (!pdfFile || !dataStr) {
      return NextResponse.json({ error: 'Missing PDF or form data' }, { status: 400 })
    }

    const collectedData: CollectedData = JSON.parse(dataStr)

    // Load the original PDF
    const pdfBytes = await pdfFile.arrayBuffer()
    const pdfDoc = await PDFDocument.load(pdfBytes)
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const pdfPages = pdfDoc.getPages()

    // Track fields that couldn't be placed with coordinates
    const unplacedFields: { label: string; value: string }[] = []

    // Parse sections (always needed for estimatedBoundingBox)
    const sections: FormSection[] = sectionsStr ? JSON.parse(sectionsStr) : []

    // Check if we have extracted field data from Document AI
    if (sectionsStr) {
      const extractedFields: ExtractedField[] = extractedFieldsStr ? JSON.parse(extractedFieldsStr) : []
      let pages: PageInfo[] = pagesStr ? JSON.parse(pagesStr) : []

      // If no pages from Document AI, create page info from PDF pages
      if (pages.length === 0) {
        pages = pdfPages.map((page, idx) => {
          const { width, height } = page.getSize()
          return {
            pageNumber: idx,
            widthPoints: width,
            heightPoints: height,
            widthPixels: width * (200 / 72), // Estimate pixels at 200 DPI
            heightPixels: height * (200 / 72),
          }
        })
      }

      console.log(`Filling PDF using ${extractedFields.length} Document AI extracted fields`)

      // Build a map from UI field ID to form field definition
      const formFieldMap = new Map<string, FormField>()
      for (const section of sections) {
        for (const field of section.fields) {
          formFieldMap.set(field.id, field)
        }
      }

      // Build a map of extracted fields by ID
      const extractedFieldMap = new Map<string, ExtractedField>()
      for (const field of extractedFields) {
        extractedFieldMap.set(field.id, field)
      }

      // Process each collected data value
      for (const [uiFieldId, value] of Object.entries(collectedData)) {
        if (value === undefined || value === null || value === '') continue

        const formField = formFieldMap.get(uiFieldId)
        if (!formField) {
          console.log(`Form field not found for UI field: ${uiFieldId}`)
          continue
        }

        const extractedFieldIds = formField.extractedFieldIds || []

        // Handle based on field type
        if (formField.type === 'radio') {
          // Radio: only check the option that matches the selected value
          const selectedValue = String(value).toLowerCase().trim()
          let placed = false

          for (const extractedFieldId of extractedFieldIds) {
            const extractedField = extractedFieldMap.get(extractedFieldId)
            if (!extractedField) continue

            // Use EXACT match for radio buttons
            const fieldName = extractedField.fieldName.toLowerCase().trim()
            if (fieldName === selectedValue) {
              writeCheckmark(extractedField, pages, pdfPages, font)
              placed = true
            }
          }

          if (!placed && extractedFieldIds.length === 0) {
            unplacedFields.push({ label: formField.label, value: String(value) })
          }
        } else if (formField.type === 'multiselect' || formField.type === 'checkbox') {
          // Multiselect/Checkbox: check all selected options
          const selectedValues = Array.isArray(value) ? value : [value]
          let anyPlaced = false

          for (const selectedOption of selectedValues) {
            for (const extractedFieldId of extractedFieldIds) {
              const extractedField = extractedFieldMap.get(extractedFieldId)
              if (!extractedField) continue

              // Use exact match for multiselect too
              const optionStr = String(selectedOption).toLowerCase().trim()
              const fieldName = extractedField.fieldName.toLowerCase().trim()
              if (fieldName === optionStr) {
                writeCheckmark(extractedField, pages, pdfPages, font)
                anyPlaced = true
              }
            }
          }

          if (!anyPlaced && extractedFieldIds.length === 0) {
            const displayValue = Array.isArray(value) ? value.join(', ') : String(value)
            unplacedFields.push({ label: formField.label, value: displayValue })
          }
        } else {
          // Text fields
          const textValue = String(value)
          let placed = false

          // First try Document AI extracted fields
          for (const extractedFieldId of extractedFieldIds) {
            const extractedField = extractedFieldMap.get(extractedFieldId)
            if (extractedField) {
              writeTextField(extractedField, textValue, pages, pdfPages, font)
              placed = true
            }
          }

          // If no Document AI coordinates, try Claude's estimated bounding box
          if (!placed && formField.estimatedBoundingBox) {
            const bbox = formField.estimatedBoundingBox
            const pageInfo = pages.find(p => p.pageNumber === bbox.pageNumber)
            const page = pdfPages[bbox.pageNumber]

            if (page && pageInfo) {
              const { width: actualWidth, height: actualHeight } = page.getSize()
              const { x, y, width, height } = normalizedToPdfCoordinates(
                { xMin: bbox.xMin, xMax: bbox.xMax, yMin: bbox.yMin, yMax: bbox.yMax },
                { ...pageInfo, widthPoints: actualWidth, heightPoints: actualHeight },
                { left: 2, bottom: 2 }
              )

              const fontSize = calculateFontSize(textValue, width, height, 10, 6)

              try {
                page.drawText(textValue, {
                  x,
                  y,
                  size: fontSize,
                  font,
                  color: rgb(0, 0, 0),
                })
                console.log(`Drew text "${textValue}" at estimated position (${x.toFixed(1)}, ${y.toFixed(1)}) page ${bbox.pageNumber}`)
                placed = true
              } catch (error) {
                console.error(`Error writing "${textValue}" at estimated position:`, error)
              }
            }
          }

          // If still no coordinates available, add to unplaced list
          if (!placed) {
            unplacedFields.push({ label: formField.label, value: textValue })
          }
        }
      }
    } else {
      // No Document AI data - all fields are unplaced
      for (const [key, value] of Object.entries(collectedData)) {
        if (!value) continue
        let displayValue: string
        if (Array.isArray(value)) {
          displayValue = value.join(', ')
        } else if (typeof value === 'boolean') {
          displayValue = value ? 'Yes' : 'No'
        } else {
          displayValue = String(value)
        }
        const label = key.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
        unplacedFields.push({ label, value: displayValue })
      }
    }

    // Add summary of unplaced fields to a new page at the end
    if (unplacedFields.length > 0) {
      console.log(`Adding summary page for ${unplacedFields.length} unplaced fields`)
      const summaryPage = pdfDoc.addPage([612, 792]) // Letter size

      let yPosition = 750
      const lineHeight = 16
      const fontSize = 10
      const titleSize = 14

      summaryPage.drawText('Form Data Summary', {
        x: 50,
        y: yPosition,
        size: titleSize,
        font,
        color: rgb(0, 0, 0),
      })
      yPosition -= lineHeight * 2

      for (const field of unplacedFields) {
        // Truncate long values
        let displayValue = field.value
        if (displayValue.length > 70) {
          displayValue = displayValue.substring(0, 67) + '...'
        }

        const text = `${field.label}: ${displayValue}`

        if (yPosition < 50) {
          // Add a new page if we run out of space
          yPosition = 750
          const newPage = pdfDoc.addPage([612, 792])
          newPage.drawText(text, {
            x: 50,
            y: yPosition,
            size: fontSize,
            font,
            color: rgb(0, 0, 0),
          })
        } else {
          summaryPage.drawText(text, {
            x: 50,
            y: yPosition,
            size: fontSize,
            font,
            color: rgb(0, 0, 0),
          })
        }
        yPosition -= lineHeight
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

/**
 * Write a checkmark to a checkbox/radio field
 */
function writeCheckmark(
  field: ExtractedField,
  pages: PageInfo[],
  pdfPages: any[],
  font: any
) {
  const pageInfo = pages.find(p => p.pageNumber === field.pageNumber)
  if (!pageInfo) {
    console.log(`Page info not found for page ${field.pageNumber}`)
    return
  }

  const page = pdfPages[field.pageNumber]
  if (!page) {
    console.log(`PDF page not found: ${field.pageNumber}`)
    return
  }

  const { width: actualWidth, height: actualHeight } = page.getSize()

  const { x, y, width, height } = normalizedToPdfCoordinates(
    field.valueBoundingBox,
    { ...pageInfo, widthPoints: actualWidth, heightPoints: actualHeight },
    { left: 0, bottom: 0 }
  )

  const checkSize = Math.min(8, Math.min(width, height) * 0.9)
  const centerX = x + (width - checkSize * 0.6) / 2
  const centerY = y + (height - checkSize) / 2

  try {
    page.drawText('X', {
      x: centerX,
      y: centerY,
      size: checkSize,
      font,
      color: rgb(0, 0, 0),
    })
    console.log(`Drew checkmark for "${field.fieldName}" at (${centerX.toFixed(1)}, ${centerY.toFixed(1)})`)
  } catch (error) {
    console.error(`Error writing checkmark to field ${field.fieldName}:`, error)
  }
}

/**
 * Write text to a text field
 */
function writeTextField(
  field: ExtractedField,
  text: string,
  pages: PageInfo[],
  pdfPages: any[],
  font: any
) {
  const pageInfo = pages.find(p => p.pageNumber === field.pageNumber)
  if (!pageInfo) return

  const page = pdfPages[field.pageNumber]
  if (!page) return

  const { width: actualWidth, height: actualHeight } = page.getSize()

  const { x, y, width, height } = normalizedToPdfCoordinates(
    field.valueBoundingBox,
    { ...pageInfo, widthPoints: actualWidth, heightPoints: actualHeight },
    { left: 2, bottom: 2 }
  )

  const fontSize = calculateFontSize(text, width, height, 10, 6)

  try {
    page.drawText(text, {
      x,
      y,
      size: fontSize,
      font,
      color: rgb(0, 0, 0),
    })
  } catch (error) {
    console.error(`Error writing "${text}" to field ${field.fieldName}:`, error)
  }
}
