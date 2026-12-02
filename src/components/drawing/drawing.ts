// A scheme as Excalidraw saves it, with the SVG it made of it for previews.
export type DrawingPayload = {
  scene: Record<string, unknown>
  preview: string
}

export const MAX_NOTE_DRAWINGS = 5

// For a scheme not saved yet, the browser shows the preview it has in memory.
export const previewDataUrl = (preview: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(preview)}`
