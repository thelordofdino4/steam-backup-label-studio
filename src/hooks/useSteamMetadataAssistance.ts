import { useApplicationDiagnostics } from './useApplicationDiagnostics.ts'
import { commandFailed, commandSucceeded } from '../lifecycle/applicationCommandTypes.ts'
import { observeSteamWorkflowSafely, steamWorkflowError, type SteamWorkflowStage } from '../steam/steamWorkflowDiagnostics.ts'
import { useProjectAsyncWork } from './useProjectAsyncWork.ts'
import type { ProjectAsyncRequest } from '../lifecycle/projectAsyncWork.ts'
import { useCallback, useState } from 'react'
import {
  buildSteamMetadataCandidatesFromImportedGame,
  discoverSteamMetadataCandidates,
  type LegalTextCandidate,
  type RatingBoardCandidate,
  type SteamMetadataCandidateSourceStatus,
} from '../steam/steamMetadataCandidates'
import type { SteamImportedGame } from '../steam/steamApi'
import type { ProjectMetadata } from '../project/projectTypes'

export type SteamMetadataAssistanceState = {
  ratingCandidates: RatingBoardCandidate[]
  legalCandidates: LegalTextCandidate[]
  sourceStatuses: SteamMetadataCandidateSourceStatus[]
  isLoading: boolean
  error: string | null
  lastSearchedLabel: string | null
  inputKey: string | null
  sessionId?: string | null
}

type UseSteamMetadataAssistanceParams = {
  selectedSteamGame: SteamImportedGame | null
  projectMetadata: ProjectMetadata
  announceStatus: (message: string) => void
}

const EMPTY_METADATA_ASSISTANCE: SteamMetadataAssistanceState = {
  ratingCandidates: [],
  legalCandidates: [],
  sourceStatuses: [],
  isLoading: false,
  error: null,
  lastSearchedLabel: null,
  inputKey: null,
}

function getNumericSteamAppId(value: string) {
  const trimmedValue = value.trim()

  return /^\d+$/.test(trimmedValue) ? trimmedValue : ''
}

function getDiscoveryInputKey(
  selectedSteamGame: SteamImportedGame | null,
  projectMetadata: ProjectMetadata,
) {
  return selectedSteamGame
    ? String(selectedSteamGame.appId)
    : getNumericSteamAppId(projectMetadata.steamAppId)
}

function getDiscoveryInputKeyForGame(game: SteamImportedGame) {
  return String(game.appId)
}

function getSearchLabel(
  selectedSteamGame: SteamImportedGame | null,
  projectMetadata: ProjectMetadata,
) {
  if (selectedSteamGame?.title) return selectedSteamGame.title

  const steamAppId = getNumericSteamAppId(projectMetadata.steamAppId)
  if (steamAppId) return `Steam App ID ${steamAppId}`

  return projectMetadata.title || 'this project'
}

function getCandidateCountMessage(
  ratingCount: number,
  legalCount: number,
  label: string,
) {
  const totalCount = ratingCount + legalCount

  if (totalCount === 0) {
    return `No rating or legal candidates found for ${label}. Manual metadata editing remains available.`
  }

  const pieces = [
    ratingCount > 0
      ? `${ratingCount} rating candidate${ratingCount === 1 ? '' : 's'}`
      : '',
    legalCount > 0
      ? `${legalCount} legal snippet${legalCount === 1 ? '' : 's'}`
      : '',
  ].filter(Boolean)

  return `Found ${pieces.join(' and ')} for ${label}. Review them in Game metadata.`
}

export function useSteamMetadataAssistance({
  selectedSteamGame,
  projectMetadata,
  announceStatus,
}: UseSteamMetadataAssistanceParams) {
  const asyncWork = useProjectAsyncWork()
  const { observeSteamWorkflow } = useApplicationDiagnostics()
  const [pendingSearch, setPendingSearch] = useState<ProjectAsyncRequest | null>(null)
  const [metadataAssistance, setMetadataAssistance] =
    useState<SteamMetadataAssistanceState>(EMPTY_METADATA_ASSISTANCE)
  const discoveryInputKey = getDiscoveryInputKey(selectedSteamGame, projectMetadata)
  const canFindMetadataCandidates = Boolean(discoveryInputKey)

  const loadImportedSteamMetadataCandidates = useCallback((game: SteamImportedGame) => {
    asyncWork.invalidate('steam-metadata')
    const result = buildSteamMetadataCandidatesFromImportedGame(game)
    const ratingCount = result.ratingCandidates.length
    const legalCount = result.legalCandidates.length

    setMetadataAssistance({
      ...result,
      isLoading: false,
      error: null,
      lastSearchedLabel: game.title,
      inputKey: getDiscoveryInputKeyForGame(game),
      sessionId: asyncWork.getCurrentSessionId(),
    })

    if (ratingCount + legalCount > 0) {
      announceStatus(getCandidateCountMessage(ratingCount, legalCount, game.title))
    }

    return result
  }, [announceStatus, asyncWork])

  const findSteamMetadataCandidates = useCallback(async (
    applyCandidates?: (result: Awaited<ReturnType<typeof discoverSteamMetadataCandidates>>) => undefined,
  ) => {
    const request = asyncWork.begin('steam-metadata')
    setPendingSearch(request)
    const lastSearchedLabel = getSearchLabel(selectedSteamGame, projectMetadata)

    if (!canFindMetadataCandidates) {
      announceStatus(
        'Import a Steam game or enter a numeric Steam App ID before finding rating/legal candidates.',
      )
      return null
    }

    const workflowId = 'steam.metadata-discovery'
    const observation = observeSteamWorkflowSafely(observeSteamWorkflow, { workflowId, requestId: request.requestId })
    let stage: SteamWorkflowStage = 'fetch-and-normalize'
    observation.stage(stage)
    const cancelled = () => observation.complete({ status: 'cancelled', reason: 'operation-cancelled' })
    const fail = (error: unknown) => {
      const failure = steamWorkflowError(workflowId, stage, error)
      const accepted = asyncWork.publish(request, () => {
        setMetadataAssistance((currentState) => ({
          ...currentState,
          isLoading: false,
          error: failure.userMessage,
          lastSearchedLabel,
          inputKey: discoveryInputKey,
          sessionId: request.sessionId,
        }))
        announceStatus(failure.userMessage)
      })
      if (accepted) observation.complete(commandFailed(failure))
      else cancelled()
    }

    setMetadataAssistance((currentState) => ({
      ...(currentState.inputKey === discoveryInputKey && currentState.sessionId === request.sessionId
        ? currentState
        : EMPTY_METADATA_ASSISTANCE),
      isLoading: true,
      error: null,
      lastSearchedLabel,
      inputKey: discoveryInputKey,
      sessionId: request.sessionId,
    }))
    announceStatus(`Finding rating/legal candidates for ${lastSearchedLabel}...`)

    try {
      const result = await discoverSteamMetadataCandidates({
        selectedSteamGame,
        projectMetadata,
      })
      if (result.sourceStatuses.some(source => source.status === 'error') &&
          !result.sourceStatuses.some(source => source.status === 'searched')) {
        fail(undefined)
        return
      }
      stage = 'apply'
      observation.stage(stage)
      const publish = (): undefined => {
        const ratingCount = result.ratingCandidates.length
        const legalCount = result.legalCandidates.length

        setMetadataAssistance({
          ...result,
          isLoading: false,
          error: null,
          lastSearchedLabel,
          inputKey: discoveryInputKey,
          sessionId: request.sessionId,
        })
        announceStatus(getCandidateCountMessage(ratingCount, legalCount, lastSearchedLabel))
        applyCandidates?.(result)
      }
      const accepted = applyCandidates ? asyncWork.commit(request, publish) : asyncWork.publish(request, publish)
      if (accepted) observation.complete(commandSucceeded(undefined))
      else cancelled()
    } catch (error) {
      fail(error)
    }
  }, [
    asyncWork,
    announceStatus,
    canFindMetadataCandidates,
    discoveryInputKey,
    observeSteamWorkflow,
    projectMetadata,
    selectedSteamGame,
  ])

  return {
    steamMetadataAssistance:
      metadataAssistance.inputKey === discoveryInputKey &&
        metadataAssistance.sessionId === asyncWork.getCurrentSessionId()
        ? { ...metadataAssistance, isLoading: metadataAssistance.isLoading && pendingSearch !== null && asyncWork.isCurrent(pendingSearch) }
        : EMPTY_METADATA_ASSISTANCE,
    canFindMetadataCandidates,
    findSteamMetadataCandidates,
    loadImportedSteamMetadataCandidates,
  }
}
