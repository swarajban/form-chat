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
  // For mapping back to PDF
  pdfFieldMapping?: {
    fieldName?: string
    page?: number
    x?: number
    y?: number
    width?: number
    height?: number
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

export interface AnalyzeResponse {
  sections: FormSection[]
  formTitle?: string
  formDescription?: string
}

export interface FillResponse {
  success: boolean
  pdfUrl?: string
  error?: string
}
