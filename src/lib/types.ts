export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'email'
  | 'phone'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'radio'
  | 'address'
  | 'name'

// Bounding box in normalized coordinates (0.0 to 1.0)
// Origin is top-left corner
export interface NormalizedBoundingBox {
  xMin: number  // 0.0 to 1.0, left edge
  xMax: number  // 0.0 to 1.0, right edge
  yMin: number  // 0.0 to 1.0, top edge
  yMax: number  // 0.0 to 1.0, bottom edge
}

// Page dimensions from Document AI
export interface PageInfo {
  pageNumber: number        // 0-indexed
  widthPoints: number       // PDF width in points (1 inch = 72 points)
  heightPoints: number      // PDF height in points
  widthPixels: number       // Document AI image width
  heightPixels: number      // Document AI image height
}

// Field extracted directly from Document AI
export interface ExtractedField {
  id: string
  fieldName: string                        // Label text (e.g., "Patient Name:")
  fieldValue: string | null                // Pre-filled value if any
  pageNumber: number

  // Bounding box for the VALUE area (where we write)
  valueBoundingBox: NormalizedBoundingBox

  // Bounding box for the LABEL area
  nameBoundingBox: NormalizedBoundingBox

  fieldType: 'TEXT' | 'CHECKBOX' | 'RADIO' | 'SIGNATURE' | 'DATE' | 'UNKNOWN'
  confidence: number                       // Document AI confidence score (0.0 to 1.0)
}

// Form field for the UI wizard
export interface FormField {
  id: string
  label: string
  type: FieldType
  required: boolean
  placeholder?: string
  helpText?: string
  options?: string[]  // For select, multiselect, radio, checkbox
  validation?: {
    pattern?: string
    min?: number
    max?: number
    minLength?: number
    maxLength?: number
  }
  // Mapping to extracted PDF fields (multiple PDF fields may map to one UI field)
  extractedFieldIds?: string[]
  // Claude-estimated bounding box for text fields without Document AI coordinates
  estimatedBoundingBox?: {
    pageNumber: number  // 0-indexed
    xMin: number        // 0.0 to 1.0, normalized coordinates
    xMax: number
    yMin: number
    yMax: number
  }
}

export interface FormSection {
  id: string
  title: string
  description?: string
  icon?: string
  fields: FormField[]
}

export interface CollectedData {
  [fieldId: string]: string | string[] | boolean
}

// Response from analyze endpoint - includes both raw extraction and categorized fields
export interface AnalyzeResponse {
  sections: FormSection[]              // Categorized fields for the UI
  extractedFields: ExtractedField[]    // Raw fields from Document AI with coordinates
  pages: PageInfo[]                    // Page dimension info
  formTitle?: string
  formDescription?: string
}

export interface FillResponse {
  success: boolean
  pdfUrl?: string
  error?: string
}

// Mapping from UI field value to PDF field coordinate for filling
export interface FieldValueMapping {
  extractedFieldId: string
  valueToWrite: string
  pageNumber: number
  boundingBox: NormalizedBoundingBox
}
