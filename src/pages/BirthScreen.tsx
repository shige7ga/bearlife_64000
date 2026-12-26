import { GameButton, TitleButton } from '../components/GameButton'
import { PixelArt } from '../components/PixelArt'
import { SiteInformation } from '../components/SiteInformation'
import { StatusGauge } from '../components/StatusGauge'
import type { BirthProfile } from '../gameSession'

interface BirthScreenProps {
  birth: BirthProfile
  onContinue: () => void
  onTitle: () => void
}

export function BirthScreen({ birth, onContinue, onTitle }: BirthScreenProps) {
  const fields = [
    ['出生地域', birth.region],
    ['性別', birth.sex],
    ['年齢', `${birth.age}歳`],
    ['季節', birth.season],
    ['きょうだい', birth.siblings === 0 ? 'ひとりっ子' : `${birth.siblings}頭`],
    ['家族構成', birth.mother === '同行中' ? '母と一緒' : birth.mother],
  ]

  return (
    <section className="reading-page">
      <header className="text-center">
        <PixelArt id="sleepingCub" className="w-32 sm:w-36" />
        <h1 className="page-title" id="screen-title">
          {birth.season}の森に生まれました
        </h1>
        <p className="subtitle">ニホンツキノワグマの誕生記録</p>
      </header>

      <dl className="record-grid">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="note">{label}</dt>
            <dd className="mt-1 font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mb-8 grid gap-4">
        <StatusGauge label="栄養状態" value={birth.nutrition} max={birth.maxPoints} />
        <StatusGauge label="健康状態" value={birth.health} max={birth.maxPoints} />
      </div>
      <GameButton onClick={onContinue}>人生を始める</GameButton>
      <TitleButton onClick={onTitle} />
      <footer>
        <SiteInformation />
      </footer>
    </section>
  )
}
