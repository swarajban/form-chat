'use client'

import { useEffect, useRef } from 'react'
import { FormField } from '@/lib/types'

interface FormFieldInputProps {
  field: FormField
  value: string | string[] | boolean | undefined
  onChange: (value: string | string[] | boolean) => void
}

export default function FormFieldInput({ field, value, onChange }: FormFieldInputProps) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(null)

  // Auto-focus on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus()
    }, 100)
    return () => clearTimeout(timer)
  }, [field.id])

  const commonInputClasses = "w-full px-5 py-4 text-xl text-gray-900 bg-white border-2 border-gray-200 rounded-2xl focus:border-primary-500 focus:ring-4 focus:ring-primary-100 transition-all outline-none placeholder:text-gray-400"

  switch (field.type) {
    case 'text':
    case 'email':
    case 'phone':
      return (
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type={field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : 'text'}
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || `Enter your ${field.label.toLowerCase()}`}
          className={commonInputClasses}
        />
      )

    case 'number':
      return (
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type="number"
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || 'Enter a number'}
          min={field.validation?.min}
          max={field.validation?.max}
          className={commonInputClasses}
        />
      )

    case 'date':
      return (
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type="date"
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value)}
          className={commonInputClasses}
        />
      )

    case 'textarea':
      return (
        <textarea
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || `Enter your ${field.label.toLowerCase()}`}
          rows={4}
          className={`${commonInputClasses} resize-none`}
        />
      )

    case 'select':
      return (
        <div className="space-y-3">
          {field.options?.map((option) => (
            <button
              key={option}
              onClick={() => onChange(option)}
              className={`
                w-full px-5 py-4 text-left text-lg rounded-2xl border-2 transition-all cursor-pointer
                ${value === option
                  ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm'
                  : 'border-gray-200 bg-white text-gray-900 hover:border-primary-300 hover:bg-primary-50/50 hover:shadow-sm'
                }
              `}
            >
              <div className="flex items-center justify-between">
                <span>{option}</span>
                {value === option && (
                  <svg className="w-6 h-6 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
            </button>
          ))}
        </div>
      )

    case 'multiselect':
      const selectedValues = (value as string[]) || []
      return (
        <div className="space-y-3">
          <p className="text-sm text-gray-600 mb-2">Select all that apply</p>
          {field.options?.map((option) => (
            <button
              key={option}
              onClick={() => {
                const newValues = selectedValues.includes(option)
                  ? selectedValues.filter(v => v !== option)
                  : [...selectedValues, option]
                onChange(newValues)
              }}
              className={`
                w-full px-5 py-4 text-left text-lg rounded-2xl border-2 transition-all cursor-pointer
                ${selectedValues.includes(option)
                  ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm'
                  : 'border-gray-200 bg-white text-gray-900 hover:border-primary-300 hover:bg-primary-50/50 hover:shadow-sm'
                }
              `}
            >
              <div className="flex items-center gap-3">
                <div className={`
                  w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all
                  ${selectedValues.includes(option)
                    ? 'border-primary-500 bg-primary-500'
                    : 'border-gray-300 group-hover:border-primary-300'
                  }
                `}>
                  {selectedValues.includes(option) && (
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
                <span>{option}</span>
              </div>
            </button>
          ))}
        </div>
      )

    case 'radio':
      return (
        <div className="space-y-3">
          {field.options?.map((option) => (
            <button
              key={option}
              onClick={() => onChange(option)}
              className={`
                w-full px-5 py-4 text-left text-lg rounded-2xl border-2 transition-all cursor-pointer
                ${value === option
                  ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm'
                  : 'border-gray-200 bg-white text-gray-900 hover:border-primary-300 hover:bg-primary-50/50 hover:shadow-sm'
                }
              `}
            >
              <div className="flex items-center gap-3">
                <div className={`
                  w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all
                  ${value === option
                    ? 'border-primary-500'
                    : 'border-gray-300'
                  }
                `}>
                  {value === option && (
                    <div className="w-3 h-3 rounded-full bg-primary-500" />
                  )}
                </div>
                <span>{option}</span>
              </div>
            </button>
          ))}
        </div>
      )

    case 'checkbox':
      return (
        <button
          onClick={() => onChange(!value)}
          className={`
            px-5 py-4 text-left text-lg rounded-2xl border-2 transition-all inline-flex items-center gap-3 cursor-pointer
            ${value
              ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm'
              : 'border-gray-200 bg-white text-gray-900 hover:border-primary-300 hover:bg-primary-50/50 hover:shadow-sm'
            }
          `}
        >
          <div className={`
            w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all
            ${value
              ? 'border-primary-500 bg-primary-500'
              : 'border-gray-300'
            }
          `}>
            {value && (
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </div>
          <span>Yes</span>
        </button>
      )

    case 'address':
      const addressValue = (value as string) || ''
      return (
        <textarea
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          value={addressValue}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter your full address"
          rows={3}
          className={`${commonInputClasses} resize-none`}
        />
      )

    case 'name':
      return (
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type="text"
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || 'Enter your full name'}
          className={commonInputClasses}
        />
      )

    default:
      return (
        <input
          ref={inputRef as React.RefObject<HTMLInputElement>}
          type="text"
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          className={commonInputClasses}
        />
      )
  }
}
