import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Form Chat - Fill Complex Forms with AI',
  description: 'Upload any PDF form and fill it out with an easy, conversational experience powered by AI',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  )
}
