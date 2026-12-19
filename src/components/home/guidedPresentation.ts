import { createContext } from 'react'

export const GuidedPanelContext = createContext(false)
export const GuidedReviewTarget = createContext<HTMLElement | null>(null)
