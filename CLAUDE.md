# Form Chat - Project Summary

## What This Project Does

Form Chat is a web application that helps users fill out complex PDF forms (like medical intake forms) through a friendly, conversational interface. Instead of staring at a dense multi-page form, users answer questions one at a time in a Typeform-style experience.

## User Flow

1. **Upload**: User uploads a PDF form (drag-and-drop or file picker)
2. **Analysis**: Claude AI analyzes the PDF and extracts all fillable fields, grouping them into logical sections
3. **Q&A Wizard**: User answers questions one at a time with a clean, focused UI
4. **PDF Generation**: The app fills the original PDF with the collected data
5. **Download**: User previews and downloads the filled form

## Tech Stack

- **Framework**: Next.js 16 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4
- **AI**: Anthropic Claude API (claude-sonnet-4-20250514)
- **PDF Processing**: pdf-lib for PDF manipulation

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── analyze/route.ts   # PDF analysis endpoint
│   │   └── fill/route.ts      # PDF filling endpoint
│   ├── globals.css            # Tailwind + custom styles
│   ├── layout.tsx             # Root layout
│   └── page.tsx               # Main app page (state machine)
├── components/
│   ├── FileUpload.tsx         # Drag-and-drop PDF upload
│   ├── FormWizard.tsx         # Step-by-step question UI
│   ├── FormFieldInput.tsx     # Input components for each field type
│   └── CompletedForm.tsx      # Success page with preview/download
└── lib/
    └── types.ts               # TypeScript interfaces
```

## Key Files Explained

### `/api/analyze/route.ts`
- Receives uploaded PDF as base64
- Sends to Claude with a prompt to extract all form fields
- Claude returns structured JSON with sections and fields
- Supports field types: text, textarea, number, date, email, phone, select, multiselect, radio, checkbox

### `/api/fill/route.ts`
- Receives original PDF + collected form data
- Sends PDF to Claude asking for exact coordinates to place each piece of text
- Uses pdf-lib to draw text at those coordinates
- Returns the modified PDF

### `FormWizard.tsx`
- Typeform-style one-question-at-a-time interface
- Progress bar showing completion
- Section tabs for navigation context
- Keyboard support (Enter to continue)
- Handles all field types with appropriate inputs

## Environment Variables

```
ANTHROPIC_KEY=sk-ant-api03-...  # Claude API key
```

## Running the Project

```bash
npm install
npm run dev
# Visit http://localhost:3000
```

## Known Issues / Areas for Improvement

### PDF Filling Accuracy
The biggest challenge is placing text at correct coordinates on the PDF. Claude can see the PDF but can't measure pixel positions accurately. Current approach:
- Detailed prompt explaining PDF coordinate system (origin at bottom-left, 72 points per inch)
- Small font size (9pt) to fit in fields
- Claude guesses coordinates based on visual layout

**Potential improvements:**
- Use OCR to detect exact text positions and calculate field locations
- For forms with actual form fields (AcroForm), use pdf-lib's form filling API
- Create a template system for common form types with hardcoded coordinates
- Multi-pass approach: have Claude verify its coordinate guesses

### Large Forms
The medical intake form is 14 pages with hundreds of fields. Required:
- Increased max_tokens to 16000 for analysis
- Optimized prompt to be concise
- Still may hit limits on very complex forms

### Form Completion UX
- "Complete" button may feel slow (waiting for PDF generation)
- Could add a loading state or progress indicator

## Sample Form for Testing

`sample-forms/medical-history-intake-form.pdf` - A 14-page Cleveland Clinic medical history intake form with:
- Personal information
- Contact details
- Medical history (conditions, surgeries, medications)
- Family history
- Lifestyle questions (diet, exercise, sleep)
- Symptom checklists

## Commits History

1. Initial scaffold with Next.js + Tailwind
2. Landing page with file upload
3. API routes for analyze and fill
4. Typeform-style form wizard
5. Fixed Tailwind v4 configuration
6. Fixed form analysis for large PDFs (increased tokens)
7. Fixed blurry text (removed CSS transforms)
8. Fixed input text colors (added text-gray-900)
9. Improved PDF filling with better coordinate prompt

## Future Ideas

- Support for forms with actual fillable fields (AcroForm)
- Save/resume form filling sessions
- Multiple form templates with known field positions
- Export to other formats (Word, Google Docs)
- Form validation and error checking
- Signature field support
