import { useNavigate } from 'react-router-dom'
import MissionMenu from '../components/MissionMenu'
import { useSim } from '../context/SimulationContext'

export default function MenuPage() {
  const navigate = useNavigate()
  const { safeSend } = useSim()

  function start(action) {
    if (action) safeSend({ action })
    navigate('/simulation')
  }

  return (
    <div className="menu-page">
      <MissionMenu
        onTrain={() => start('train')}
        onRun={() => start('run')}
        onNewMap={() => {
          safeSend({ action: 'new_map' })
          start()
        }}
      />
    </div>
  )
}
