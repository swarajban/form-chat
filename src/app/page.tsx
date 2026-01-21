'use client'

import { useState } from 'react'
import FileUpload from '@/components/FileUpload'
import FormWizard from '@/components/FormWizard'
import CompletedForm from '@/components/CompletedForm'
import { FormSection, CollectedData, ExtractedField, PageInfo } from '@/lib/types'

type AppState = 'upload' | 'analyzing' | 'filling' | 'generating' | 'complete'

export default function Home() {
  const [appState, setAppState] = useState<AppState>('upload')
  const [formSections, setFormSections] = useState<FormSection[]>([])
  const [extractedFields, setExtractedFields] = useState<ExtractedField[]>([])
  const [pages, setPages] = useState<PageInfo[]>([])
  const [collectedData, setCollectedData] = useState<CollectedData>({})
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [filledPdfUrl, setFilledPdfUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleFileSelect = async (file: File) => {
    setPdfFile(file)
    setAppState('analyzing')
    setError(null)

    try {
      const formData = new FormData()
      formData.append('pdf', file)

      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error('Failed to analyze form')
      }

      const data = await response.json()
      setFormSections(data.sections)
      setExtractedFields(data.extractedFields || [])
      setPages(data.pages || [])
      setAppState('filling')
    } catch (err) {
      console.error('Error analyzing form:', err)
      setError('Failed to analyze the form. Please try again.')
      setAppState('upload')
    }
  }

  const handleFormComplete = async (data: CollectedData) => {
    setCollectedData(data)
    setAppState('generating')

    if (!pdfFile) return

    try {
      const formData = new FormData()
      formData.append('pdf', pdfFile)
      formData.append('data', JSON.stringify(data))

      // Pass Document AI extracted data if available
      if (extractedFields.length > 0) {
        formData.append('extractedFields', JSON.stringify(extractedFields))
        formData.append('pages', JSON.stringify(pages))
        formData.append('sections', JSON.stringify(formSections))
      }

      const response = await fetch('/api/fill', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error('Failed to fill form')
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      setFilledPdfUrl(url)
      setAppState('complete')
    } catch (err) {
      console.error('Error filling form:', err)
      setError('Failed to generate the filled form. Please try again.')
      setAppState('filling')
    }
  }

  const handleStartOver = () => {
    setAppState('upload')
    setFormSections([])
    setExtractedFields([])
    setPages([])
    setCollectedData({})
    setPdfFile(null)
    setFilledPdfUrl(null)
    setError(null)
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-purple-600 rounded-xl flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">Form Chat</h1>
              <p className="text-xs text-gray-500">AI-Powered Form Assistant</p>
            </div>
          </div>
          {appState !== 'upload' && (
            <button
              onClick={handleStartOver}
              className="text-sm text-gray-600 hover:text-gray-900 flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Start Over
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 flex items-center gap-3">
            <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {appState === 'upload' && (
          <div className="animate-fade-in">
            <div className="text-center mb-12">
              <h2 className="text-4xl font-bold text-gray-900 mb-4">
                Fill Complex Forms with Ease
              </h2>
              <p className="text-xl text-gray-600 max-w-2xl mx-auto">
                Upload any PDF form and we&apos;ll guide you through filling it out with a
                friendly, step-by-step experience.
              </p>
            </div>
            <FileUpload onFileSelect={handleFileSelect} />

            {/* Features */}
            <div className="mt-16 grid md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="w-14 h-14 mx-auto mb-4 bg-blue-100 rounded-2xl flex items-center justify-center">
                  <svg className="w-7 h-7 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Smart Analysis</h3>
                <p className="text-gray-600">AI understands your form and organizes questions logically</p>
              </div>
              <div className="text-center">
                <div className="w-14 h-14 mx-auto mb-4 bg-purple-100 rounded-2xl flex items-center justify-center">
                  <svg className="w-7 h-7 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Conversational</h3>
                <p className="text-gray-600">Answer questions one at a time, like chatting with a friend</p>
              </div>
              <div className="text-center">
                <div className="w-14 h-14 mx-auto mb-4 bg-green-100 rounded-2xl flex items-center justify-center">
                  <svg className="w-7 h-7 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Ready to Download</h3>
                <p className="text-gray-600">Get your completed form filled out and ready to submit</p>
              </div>
            </div>
          </div>
        )}

        {appState === 'analyzing' && (
          <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
            <div className="w-16 h-16 mb-6 relative">
              <div className="absolute inset-0 border-4 border-primary-200 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-primary-600 rounded-full border-t-transparent animate-spin"></div>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Analyzing Your Form</h2>
            <p className="text-gray-600 text-center max-w-md">
              Using Document AI to extract form fields and their positions...
            </p>
          </div>
        )}

        {appState === 'filling' && (
          <FormWizard
            sections={formSections}
            onComplete={handleFormComplete}
          />
        )}

        {appState === 'generating' && (
          <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
            <div className="w-16 h-16 mb-6 relative">
              <div className="absolute inset-0 border-4 border-green-200 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-green-600 rounded-full border-t-transparent animate-spin"></div>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Generating Your Filled Form</h2>
            <p className="text-gray-600 text-center max-w-md">
              Placing your data at the exact field positions...
            </p>
          </div>
        )}

        {appState === 'complete' && filledPdfUrl && (
          <CompletedForm
            pdfUrl={filledPdfUrl}
            onStartOver={handleStartOver}
          />
        )}
      </div>
    </main>
  )
}
