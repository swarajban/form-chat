'use client'

import { useState } from 'react'

interface CompletedFormProps {
  pdfUrl: string
  onStartOver: () => void
}

export default function CompletedForm({ pdfUrl, onStartOver }: CompletedFormProps) {
  const [showPreview, setShowPreview] = useState(true)

  const handleDownload = () => {
    const link = document.createElement('a')
    link.href = pdfUrl
    link.download = 'form-data-summary.pdf'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="animate-fade-in">
      {/* Success header */}
      <div className="text-center mb-8">
        <div className="w-20 h-20 mx-auto mb-6 bg-green-100 rounded-full flex items-center justify-center">
          <svg className="w-10 h-10 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-3xl font-bold text-gray-900 mb-3">Your Data Summary is Ready!</h2>
        <p className="text-lg text-gray-600">
          We&apos;ve organized all your information into a clean, printable summary.
        </p>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-4 justify-center mb-8">
        <button
          onClick={handleDownload}
          className="btn-primary flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Download Summary PDF
        </button>
        <button
          onClick={() => setShowPreview(!showPreview)}
          className="btn-secondary flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          {showPreview ? 'Hide Preview' : 'Show Preview'}
        </button>
        <button
          onClick={onStartOver}
          className="btn-secondary flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Fill Another Form
        </button>
      </div>

      {/* PDF Preview */}
      {showPreview && (
        <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
          <div className="bg-gray-100 px-4 py-3 flex items-center justify-between border-b">
            <span className="text-sm font-medium text-gray-700">Data Summary Preview</span>
            <div className="flex gap-2">
              <button
                onClick={() => window.open(pdfUrl, '_blank')}
                className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
                Open in new tab
              </button>
            </div>
          </div>
          <iframe
            src={pdfUrl}
            className="w-full h-[800px]"
            title="Form data summary preview"
          />
        </div>
      )}

      {/* How to use */}
      <div className="mt-8 p-6 bg-blue-50 rounded-2xl">
        <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          How to use this summary
        </h3>
        <ul className="text-blue-800 space-y-2 text-sm">
          <li className="flex items-start gap-2">
            <span className="font-bold text-blue-600">1.</span>
            Download and print this summary alongside your original form
          </li>
          <li className="flex items-start gap-2">
            <span className="font-bold text-blue-600">2.</span>
            Use the summary as a reference to fill in the original form quickly
          </li>
          <li className="flex items-start gap-2">
            <span className="font-bold text-blue-600">3.</span>
            All your answers are organized by section for easy lookup
          </li>
        </ul>
      </div>
    </div>
  )
}
