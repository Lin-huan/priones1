import React, { useMemo } from 'react'
// @ts-ignore marked module typing is unavailable in this template
import { marked } from 'marked'
import './LocalMarkdownViewer.css'

interface LocalMarkdownViewerProps {
  content: string
}

const LocalMarkdownViewer = ({ content }: LocalMarkdownViewerProps) => {
  const html = useMemo(() => {
    return marked.parse(content) as string
  }, [content])

  return <div className="local-markdown-viewer" dangerouslySetInnerHTML={{ __html: html }} />
}

export default LocalMarkdownViewer
