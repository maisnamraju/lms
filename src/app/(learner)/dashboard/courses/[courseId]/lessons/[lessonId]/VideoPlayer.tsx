'use client'

import { useRef, useState } from 'react'
import {
  MediaPlayer,
  MediaProvider,
  type MediaPlayerInstance,
} from '@vidstack/react'
import {
  defaultLayoutIcons,
  DefaultVideoLayout,
} from '@vidstack/react/player/layouts/default'
import '@vidstack/react/player/styles/default/theme.css'
import '@vidstack/react/player/styles/default/layouts/video.css'

type VideoPlayerProps = {
  src: string
  type?: string
  title?: string
  poster?: string
}

export function VideoPlayer({
  src,
  type = 'video/mp4',
  title,
  poster,
}: VideoPlayerProps) {
  const player = useRef<MediaPlayerInstance>(null)
  const [hasStarted, setHasStarted] = useState(false)

  return (
    <div className="video-player-wrapper">
      <MediaPlayer
        ref={player}
        title={title || 'Course Video'}
        src={[{ src, type: type as any }]}
        posterLoad="eager"
        crossOrigin
        playsInline
        onPlay={() => setHasStarted(true)}
        className={`video-player ${hasStarted ? 'is-playing' : ''}`}
      >
        <MediaProvider />
        <DefaultVideoLayout icons={defaultLayoutIcons} />
      </MediaPlayer>
    </div>
  )
}
