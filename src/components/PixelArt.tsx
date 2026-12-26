import { pixelArt, type PixelArtId } from '../assets/pixelArt'

export function PixelArt({
  id,
  alt = '',
  className = '',
}: {
  id: PixelArtId
  alt?: string
  className?: string
}) {
  const { src, width, height } = pixelArt[id]
  return (
    <img src={src} width={width} height={height} alt={alt} className={`pixel-art ${className}`} />
  )
}

export function SceneIllustration({
  bear,
  landscape,
}: {
  bear?: PixelArtId
  landscape: PixelArtId
}) {
  return (
    <div className="scene-illustration">
      <PixelArt id={landscape} className="w-full" />
      {bear && <PixelArt id={bear} className="scene-bear" />}
    </div>
  )
}
