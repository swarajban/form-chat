'use client'

import { useState, useEffect, useCallback } from 'react'
import { FormSection, FormField, CollectedData } from '@/lib/types'
import FormFieldInput from './FormFieldInput'

interface FormWizardProps {
  sections: FormSection[]
  onComplete: (data: CollectedData) => void
}

export default function FormWizard({ sections, onComplete }: FormWizardProps) {
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0)
  const [currentFieldIndex, setCurrentFieldIndex] = useState(0)
  const [formData, setFormData] = useState<CollectedData>({})
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [visitedFields, setVisitedFields] = useState<Set<string>>(new Set())

  // Flatten all fields for progress calculation
  const allFields = sections.flatMap(s => s.fields)
  const currentSection = sections[currentSectionIndex]
  const currentField = currentSection?.fields[currentFieldIndex]

  // Calculate current position
  const fieldsBeforeCurrentSection = sections
    .slice(0, currentSectionIndex)
    .reduce((sum, s) => sum + s.fields.length, 0)
  const currentPosition = fieldsBeforeCurrentSection + currentFieldIndex + 1
  const totalFields = allFields.length
  const progress = (currentPosition / totalFields) * 100

  const goToNext = useCallback(() => {
    if (isTransitioning) return

    // Mark current field as visited
    if (currentField) {
      setVisitedFields(prev => new Set(prev).add(currentField.id))
    }

    setIsTransitioning(true)

    setTimeout(() => {
      if (currentFieldIndex < currentSection.fields.length - 1) {
        setCurrentFieldIndex(prev => prev + 1)
      } else if (currentSectionIndex < sections.length - 1) {
        setCurrentSectionIndex(prev => prev + 1)
        setCurrentFieldIndex(0)
      } else {
        // Complete
        onComplete(formData)
        return
      }
      setIsTransitioning(false)
    }, 300)
  }, [currentFieldIndex, currentSection?.fields.length, currentSectionIndex, sections.length, formData, onComplete, isTransitioning, currentField])

  const goToPrevious = useCallback(() => {
    if (isTransitioning) return

    setIsTransitioning(true)

    setTimeout(() => {
      if (currentFieldIndex > 0) {
        setCurrentFieldIndex(prev => prev - 1)
      } else if (currentSectionIndex > 0) {
        const prevSection = sections[currentSectionIndex - 1]
        setCurrentSectionIndex(prev => prev - 1)
        setCurrentFieldIndex(prevSection.fields.length - 1)
      }
      setIsTransitioning(false)
    }, 300)
  }, [currentFieldIndex, currentSectionIndex, sections, isTransitioning])

  const handleFieldChange = (fieldId: string, value: string | string[] | boolean) => {
    setFormData(prev => ({
      ...prev,
      [fieldId]: value
    }))
  }

  const handleContinue = () => {
    if (!currentField) return

    // Check if required field has value
    if (currentField.required) {
      const value = formData[currentField.id]
      if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
        return // Don't proceed if required field is empty
      }
    }

    goToNext()
  }

  const handleSkip = () => {
    goToNext()
  }

  const handleSkipToEnd = () => {
    // Complete form with whatever data we have so far
    onComplete(formData)
  }

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleContinue()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [formData, currentField])

  const isLastField = currentSectionIndex === sections.length - 1 &&
    currentFieldIndex === currentSection?.fields.length - 1

  // Check if a section is complete (all fields visited)
  const isSectionComplete = (sectionIndex: number) => {
    const section = sections[sectionIndex]
    return section.fields.every(field => visitedFields.has(field.id))
  }

  const canContinue = !currentField?.required ||
    (formData[currentField?.id] !== undefined &&
     formData[currentField?.id] !== '' &&
     !(Array.isArray(formData[currentField?.id]) && (formData[currentField?.id] as string[]).length === 0))

  if (!currentSection || !currentField) {
    return null
  }

  return (
    <div className="min-h-[600px] flex flex-col">
      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-600">
            {currentSection.title}
          </span>
          <span className="text-sm text-gray-500">
            {currentPosition} of {totalFields}
          </span>
        </div>
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className="progress-bar"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Section indicator - clickable to jump */}
      <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
        {sections.map((section, idx) => {
          const isComplete = isSectionComplete(idx)
          return (
            <button
              key={section.id}
              onClick={() => {
                if (idx !== currentSectionIndex) {
                  setIsTransitioning(true)
                  setTimeout(() => {
                    setCurrentSectionIndex(idx)
                    setCurrentFieldIndex(0)
                    setIsTransitioning(false)
                  }, 300)
                }
              }}
              className={`
                flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all cursor-pointer
                hover:scale-105
                ${idx === currentSectionIndex
                  ? 'bg-primary-100 text-primary-700'
                  : isComplete
                    ? 'bg-green-100 text-green-700 hover:bg-green-200'
                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                }
              `}
            >
              {isComplete && (
                <svg className="w-4 h-4 inline mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              )}
              {section.title}
            </button>
          )
        })}
      </div>

      {/* Main content area */}
      <div className="flex-1 flex flex-col">
        <div
          className={`
            flex-1 transition-opacity duration-300
            ${isTransitioning ? 'opacity-0' : 'opacity-100'}
          `}
        >
          {/* Field label and description */}
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">
              {currentField.label}
              {currentField.required && <span className="text-red-500 ml-1">*</span>}
            </h2>
            {currentField.helpText && (
              <p className="text-lg text-gray-600">{currentField.helpText}</p>
            )}
          </div>

          {/* Field input */}
          <div className="mb-8">
            <FormFieldInput
              field={currentField}
              value={formData[currentField.id]}
              onChange={(value) => handleFieldChange(currentField.id, value)}
            />
          </div>
        </div>

        {/* Navigation buttons */}
        <div className="flex items-center justify-between pt-6 border-t mt-auto">
          <button
            onClick={goToPrevious}
            disabled={currentSectionIndex === 0 && currentFieldIndex === 0}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-all"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSkip}
              className="px-4 py-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-all"
            >
              Skip
            </button>
            <button
              onClick={handleSkipToEnd}
              className="px-4 py-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-all"
              title="Complete form with current data"
            >
              Skip to End
            </button>
            <button
              onClick={handleContinue}
              disabled={!canContinue}
              className="btn-primary flex items-center gap-2"
            >
              {isLastField ? 'Complete' : 'Continue'}
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        <p className="text-center text-sm text-gray-400 mt-4">
          Press <kbd className="px-2 py-1 bg-gray-100 rounded text-gray-600">Enter ↵</kbd> to continue
        </p>
      </div>
    </div>
  )
}
