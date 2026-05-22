import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import TopBar from './components/TopBar'
import FloatingControls from './components/FloatingControls'
import HudPanel from './components/HudPanel'
import RewardChart from './components/RewardChart'
import ConnectionOverlay from './components/ConnectionOverlay'
import StatusToast from './components/StatusToast'
import { usePixiRenderer } from './hooks/usePixiRenderer'
import { useSim } from './context/SimulationContext'

export default function App() {
  const hostRef = useRef(null)
  const rendererRef = usePixiRenderer(hostRef)
  const navigate = useNavigate()

  const {
    mode, state, rewards, fps, wsStats, status,
    speedText, showTrail, selectedMap, models, maps,
    successRate, connected,
    safeSend, handleSpeedChange, toggleTrail, setSelectedMap,
    rendererRef: ctxRendererRef, trailRef,
  } = useSim()

  // Sync the pixi renderer instance into context so the context can call it
  useEffect(() => {
    ctxRendererRef.current = rendererRef.current
  }, [rendererRef.current])

  // Redraw terrain and actors when the renderer becomes ready
  useEffect(() => {
    if (rendererRef.current && state.craters && state.rocks) {
      rendererRef.current.drawTerrain(state.craters, state.rocks)
      rendererRef.current.drawActors(state.rover_pos, state.target_pos)
    }
  }, [rendererRef.current, state.craters, state.rocks, state.rover_pos, state.target_pos])

  function goHome() {
    safeSend({ action: 'stop' })
    navigate('/')
  }

  return (
    <>
      <TopBar
        mode={mode}
        episode={state.episode ?? 0}
        trained={state.trained_eps ?? 0}
        reward={Number(state.total_reward ?? 0).toFixed(1)}
        successRate={successRate}
        onHome={goHome}
      />

      <div id="main">
        <div id="vp">
          <div id="pixi-host" ref={hostRef} />
          <RewardChart rewards={rewards} />
          <HudPanel
            roverPos={state.rover_pos}
            targetPos={state.target_pos}
            fps={fps}
            wsIn={`${wsStats.kb.toFixed(1)} KB/s | ${wsStats.msg.toFixed(1)} msg/s`}
          />
          <StatusToast kind={status.kind} message={status.message} />

          <FloatingControls
            mode={mode}
            step={state.step ?? 0}
            epsilon={Number(state.epsilon ?? 0).toFixed(3)}
            outcome={state.last_outcome || '-'}
            maps={maps}
            selectedMap={selectedMap}
            showTrail={showTrail}
            speedLabelText={speedText}
            personality={state.personality || 'explorer'}
            availablePersonalities={state.available_personalities || []}
            onTrain={() => safeSend({ action: 'train' })}
            onRun={() => safeSend({ action: 'run' })}
            onStop={() => safeSend({ action: 'stop' })}
            onPause={() => safeSend({ action: 'pause' })}
            onResume={() => safeSend({ action: 'resume' })}
            onNewMap={() => safeSend({ action: 'new_map' })}
            onToggleTrail={toggleTrail}
            onLoadMap={(name) => {
              setSelectedMap(name)
              safeSend({ action: 'load_map', name })
            }}
            onPersonality={(name) => safeSend({ action: 'set_personality', name })}
            onSpeed={handleSpeedChange}
          />

          <ConnectionOverlay connected={connected} />
        </div>
      </div>
    </>
  )
}
