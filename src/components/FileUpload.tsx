'use client'

import { useState, useCallback } from 'react'

interface FileUploadProps {
  onFileSelect: (file: File) => void
}

export default function FileUpload({ onFileSelect }: FileUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false)
  const [fileName, setFileName] = useState<string | null>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)

    const files = e.dataTransfer.files
    if (files.length > 0) {
      const file = files[0]
      if (file.type === 'application/pdf') {
        setFileName(file.name)
        onFileSelect(file)
      }
    }
  }, [onFileSelect])

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) {
      const file = files[0]
      if (file.type === 'application/pdf') {
        setFileName(file.name)
        onFileSelect(file)
      }
    }
  }, [onFileSelect])

  return (
    <div
      className={`
        relative border-2 border-dashed rounded-3xl p-12
        transition-all duration-300 cursor-pointer
        ${isDragOver
          ? 'border-primary-500 bg-primary-50 scale-[1.02]'
          : 'border-gray-300 hover:border-primary-400 hover:bg-gray-50'
        }
      `}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => document.getElementById('file-input')?.click()}
    >
      <input
        id="file-input"
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileInput}
        className="hidden"
      />

      <div className="flex flex-col items-center">
        <div className={`
          w-20 h-20 mb-6 rounded-2xl flex items-center justify-center
          transition-colors duration-300
          ${isDragOver ? 'bg-primary-100' : 'bg-gray-100'}
        `}>
          <svg
            className={`w-10 h-10 transition-colors duration-300 ${isDragOver ? 'text-primary-600' : 'text-gray-400'}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
            />
          </svg>
        </div>

        {fileName ? (
          <div className="text-center">
            <p className="text-lg font-semibold text-gray-900 mb-1">{fileName}</p>
            <p className="text-sm text-gray-500">Click or drag to replace</p>
          </div>
        ) : (
          <div className="text-center">
            <p className="text-xl font-semibold text-gray-900 mb-2">
              {isDragOver ? 'Drop your PDF here' : 'Upload your form'}
            </p>
            <p className="text-gray-600 mb-4">
              Drag and drop your PDF form, or click to browse
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg font-medium hover:bg-primary-700 transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Select PDF
            </div>
          </div>
        )}

        <p className="mt-6 text-sm text-gray-400">
          Supports PDF files up to 10MB
        </p>
      </div>
    </div>
  )
}
