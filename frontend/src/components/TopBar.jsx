import { MODE_LABELS } from '../lib/constants'

export default function TopBar({ mode, episode, trained, reward, successRate, onHome }) {
  return (
    <div id="bar">
      <button
        onClick={onHome}
        style={{
          background: 'transparent',
          color: 'var(--accent, var(--cyan))',
          border: '1px solid var(--accent, var(--cyan))',
          padding: '4px 12px',
          borderRadius: '4px',
          cursor: 'pointer',
          marginRight: '16px',
          fontSize: '0.8rem',
          fontWeight: 'bold'
        }}
      >
        ⬅ MENU
      </button>
      <div className="logo">LUNAR ROVER</div>
      <div id="mode-pill" className={mode === 'idle' ? '' : mode}>{MODE_LABELS[mode] || mode.toUpperCase()}</div>
      <div className="top-stats">
        <div>EPISODE<b>{episode}</b></div>
        <div>TRAINED<b>{trained}</b></div>
        <div>REWARD<b>{reward}</b></div>
        <div>SUCCESS<b>{successRate}</b></div>
      </div>
    </div>
  )
}
