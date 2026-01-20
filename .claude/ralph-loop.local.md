---
active: true
iteration: 1
max_iterations: 0
completion_promise: "FORM CHAT COMPLETE"
started_at: "2026-01-20T21:41:59Z"
---

I need your help building a new web app called Form Chat that helps a user fill in a complex medical form

User story
- User visits site, site asks user to select a form (PDF) to help fill in (select file from local)
- Site uploads file, and uses an LLM to analyze
- Given the data required to complete the form, the app provides a beautiful, easy-to-use, step-by-step UX asking the user the provide the information needed
    - The app nicely groups similar requests for information, e.g., address or specific medical conditions
- Once all required information is collected, the app populates the form correctly and makes it available for download

Technical
- This is a new, basically empty repo called form-chat, where you will do all your work. Commit progress along the way
- There is a .env file with that contains ANTHROPIC_KEY which you can use for all LLM requests


Steps
- Determine plan for how to architect app
- Determine ideal UX for the interactive experience for collecting information. TurboTax and Typeform are great inspirations for this
- Scaffold web app (node or python)
- Build out initial landing page + file upload form
- Build and iterate on LLM prompt that takes form and transforms into an interactive form data collector
- Build out interactive conversational UX based on output. The interactive part may use an LLM to parse info from user
- Build out ability to populate form based on collected information
- Build out ability to present completed form (view in page + download)

Testing / example: there is a form at sample-forms/medical-history-intake-form.pdf you should use as primary use case to solve for

Output <promise>FORM CHAT COMPLETE</promise> when there is a local web server running that I can test the end-to-end flow
