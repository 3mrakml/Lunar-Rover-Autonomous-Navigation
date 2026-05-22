import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useSimulationSocket } from '../hooks/useSimulationSocket'
import { speedLabel } from '../lib/constants'

const SimCtx = createContext(null)

export function SimulationProvider({ children }) {
  const [mode, setMode] = useState('idle')
  const [modelName, setModelName] = useState('')
  const [models, setModels] = useState([])
  const [maps, setMaps] = useState([])
  const [rewards, setRewards] = useState([])
  const [fps, setFps] = useState('-')
  const [wsStats, setWsStats] = useState({ kb: 0, msg: 0 })
  const [state, setState] = useState({
    episode: 0, trained_eps: 0, total_reward: 0, step: 0,
    epsilon: 1, last_outcome: '-', rover_pos: [0, 0], target_pos: [0, 0]
  })
  const [success, setSuccess] = useState({ total: 0, wins: 0 })
  const [speedText, setSpeedText] = useState('Normal')
  const [selectedModel, setSelectedModel] = useState('')
  const [selectedMap, setSelectedMap] = useState('')
  const [status, setStatus] = useState({ kind: 'info', message: '' })
  const [showTrail, setShowTrail] = useState(true)

  const trailRef = useRef([])
  const lastEpisodeRef = useRef(-1)
  const fpsRef = useRef({ frames: 0, start: performance.now() })
  const speedTimeoutRef = useRef(null)
  const rendererRef = useRef(null)

  const onState = useCallback((s) => {
    if (s.__event === 'saved') {
      if (s.models) setModels(s.models)
      setStatus({ kind: 'info', message: `Model saved: ${s.model_name || ''}` })
      return
    }
    if (s.__event === 'error') {
      setStatus({ kind: 'error', message: s.message || 'Operation failed.' })
      return
    }
    if (s.__event === 'info') {
      setStatus({ kind: 'info', message: s.message || '' })
      return
    }
    if (s.__event === 'stopped') {
      setMode('idle')
      trailRef.current = []
      if (rendererRef.current) rendererRef.current.updateTrail([], 'idle', showTrail)
      return
    }

    if (s.mode) {
      setMode(s.mode)
      if (s.mode === 'idle') {
        trailRef.current = []
        if (rendererRef.current) rendererRef.current.updateTrail([], 'idle', showTrail)
      }
    }
    if (s.models) setModels(s.models)
    if (s.maps) setMaps(s.maps)
    if (s.model_name) { setModelName(s.model_name); setSelectedModel(s.model_name) }
    if (s.map_name) setSelectedMap(s.map_name)
    if (s.perf) setWsStats({ kb: s.perf.ws_kb_per_sec || 0, msg: s.perf.ws_msgs_per_sec || 0 })
    // Use server reward_history ONLY for initial load (when we have no local history yet).
    // After that, we track episodes locally to avoid double-counting.
    if (s.reward_history && s.reward_history.length > 0) {
      setRewards((prev) => {
        if (prev.length === 0) {
          const startEp = Math.max(0, s.trained_eps - s.reward_history.length)
          return s.reward_history.map((reward, idx) => ({ episode: startEp + idx, reward }))
        }
        return prev  // already have local data — ignore server history
      })
    }

    setState((prev) => ({ ...prev, ...s }))

    if (s.craters && s.rocks && rendererRef.current) {
      rendererRef.current.drawTerrain(s.craters, s.rocks)
    }

    if (s.episode !== undefined && s.episode !== lastEpisodeRef.current) {
      if (lastEpisodeRef.current >= 0 && s.total_reward !== undefined && s.episode > 0) {
        // Only add if this is a real per-episode reward (not cumulative)
        // total_reward is reset to 0 at start of each episode by the server
        setRewards((prev) => [...prev.slice(-199), { episode: lastEpisodeRef.current, reward: s.total_reward }])
        setSuccess((prev) => ({ total: prev.total + 1, wins: prev.wins + (s.last_outcome === 'success' ? 1 : 0) }))
      }
      if (s.episode === 0) { setRewards([]); setSuccess({ total: 0, wins: 0 }) }
      lastEpisodeRef.current = s.episode
    }

    if (s.step === 0) {
      trailRef.current = []
      if (rendererRef.current) rendererRef.current.updateTrail([], s.mode, showTrail)
    }

    if (s.target_pos && s.rover_pos && rendererRef.current) {
      rendererRef.current.drawActors(s.rover_pos, s.target_pos)
      if (s.rover_pos && s.mode === 'training' && showTrail) {
        const pGrid = s.rover_pos
        const lastPGrid = trailRef.current[trailRef.current.length - 1]
        if (!lastPGrid || pGrid[0] !== lastPGrid[0] || pGrid[1] !== lastPGrid[1]) {
          trailRef.current = [...trailRef.current.slice(-199), pGrid]
          rendererRef.current.updateTrail(trailRef.current, s.mode, showTrail)
        }
      }
    }

    fpsRef.current.frames += 1
    const now = performance.now()
    if (now - fpsRef.current.start > 500) {
      const value = (fpsRef.current.frames * 1000) / (now - fpsRef.current.start)
      setFps(value.toFixed(1))
      fpsRef.current.frames = 0
      fpsRef.current.start = now
    }
  }, [mode, showTrail])

  const { connected, send } = useSimulationSocket(onState)

  useEffect(() => {
    if (!status.message) return
    const id = setTimeout(() => setStatus((prev) => ({ ...prev, message: '' })), 2200)
    return () => clearTimeout(id)
  }, [status.message])

  const safeSend = useCallback((payload, failMessage = 'Server not connected yet.') => {
    const ok = send(payload)
    if (!ok) setStatus({ kind: 'error', message: failMessage })
    return ok
  }, [send])

  const successRate = useMemo(() => {
    if (success.total === 0) return '-'
    return `${Math.round((success.wins / success.total) * 100)}%`
  }, [success])

  const handleSpeedChange = useCallback((v) => {
    setSpeedText(speedLabel(v))
    if (speedTimeoutRef.current) clearTimeout(speedTimeoutRef.current)
    speedTimeoutRef.current = setTimeout(() => {
      safeSend({ action: 'set_speed', value: v })
    }, 100)
  }, [safeSend])

  const toggleTrail = useCallback(() => {
    const next = !showTrail
    setShowTrail(next)
    if (rendererRef.current) rendererRef.current.updateTrail(trailRef.current, mode, next)
  }, [showTrail, mode])

  return (
    <SimCtx.Provider value={{
      // state
      mode, state, rewards, fps, wsStats, status, speedText, showTrail,
      selectedModel, selectedMap, models, maps, modelName, successRate,
      connected,
      // refs
      rendererRef, trailRef,
      // actions
      safeSend, handleSpeedChange, toggleTrail,
      setSelectedMap, setSelectedModel,
    }}>
      {children}
    </SimCtx.Provider>
  )
}

export function useSim() {
  return useContext(SimCtx)
}
