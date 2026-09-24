import { useRef, useState } from "react";

const FRAME_DURATION = 1 / 30;

export function useVideoPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolumeState] = useState(1);

  const [isPlayingBackwards, setIsPlayingBackwards] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const videoRef = useRef(null);
  const reverseFrameRef = useRef(null);

  const volumeMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const setVolume = (nextVolume) => {
    const video = videoRef.current;
    const clamped = Math.min(1, Math.max(0, nextVolume));
    setVolumeState(clamped);
    if (!video) return;
    video.volume = clamped;
    video.muted = clamped === 0;
    setIsMuted(clamped === 0);
  };

  const stopReversePlayback = () => {
    if (reverseFrameRef.current) {
      cancelAnimationFrame(reverseFrameRef.current);
      reverseFrameRef.current = null;
    }
  };

  const togglePlayback = async () => {
    const video = videoRef.current;
    if (!video) return;

    stopReversePlayback();

    if (video.paused) {
      try {
        video.playbackRate = 1;
        await video.play();
        setIsPlaying(true);
        setIsPlayingBackwards(false);
      } catch (error) {
        console.error("Unable to play the video", error);
        setIsPlaying(false);
        setIsPlayingBackwards(false);
      }
    } else {
      video.pause();
      setIsPlaying(false);
      setIsPlayingBackwards(false);
    }
  };

  const togglePlaybackwards = async () => {
    const video = videoRef.current;
    if (!video) return;

    stopReversePlayback();

    if (video.paused) {
      const stepBackward = () => {
        const currentVideo = videoRef.current;
        if (!currentVideo) return;

        const nextTime = currentVideo.currentTime - FRAME_DURATION;

        if (nextTime <= 0) {
          currentVideo.currentTime = 0;
          currentVideo.pause();
          setIsPlayingBackwards(false);
          setIsPlaying(false);
          stopReversePlayback();
          return;
        }

        currentVideo.currentTime = nextTime;
        reverseFrameRef.current = requestAnimationFrame(stepBackward);
      };

      try {
        video.playbackRate = 1;
        setIsPlaying(false);
        setIsPlayingBackwards(true);
        reverseFrameRef.current = requestAnimationFrame(stepBackward);
      } catch (error) {
        console.error("Unable to play the video backwards", error);
        setIsPlayingBackwards(false);
      }
    } else {
      video.pause();
      setIsPlaying(false);
      setIsPlayingBackwards(false);
    }
  };

  const skipBackward = () => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(
      0,
      videoRef.current.currentTime - 1,
    );
  };

  const skipForward = () => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.min(
      duration,
      videoRef.current.currentTime + 1,
    );
  };

  const skipBackwardFrame = () => {
    if (!videoRef.current) return;
    videoRef.current.pause();
    videoRef.current.currentTime = Math.max(
      0,
      videoRef.current.currentTime - FRAME_DURATION,
    );
  };

  const skipFrameForward = () => {
    if (!videoRef.current) return;
    videoRef.current.pause();
    videoRef.current.currentTime = Math.min(
      duration,
      videoRef.current.currentTime + FRAME_DURATION,
    );
  };

  const handleLoadedMetadata = (event) => {
    const media = event.currentTarget;
    setDuration(media.duration);
  };

  const handleDurationChange = (event) => {
    setDuration(event.currentTarget.duration);
  };

  const handleTimeUpdate = (event) => {
    setCurrentTime(event.currentTarget.currentTime);
  };

  return {
    videoRef,
    isPlaying,
    isPlayingBackwards,
    currentTime,
    duration,
    volumeMute,
    isMuted,
    volume,
    setVolume,
    togglePlayback,
    togglePlaybackwards,
    skipBackward,
    skipForward,
    skipBackwardFrame,
    skipFrameForward,
    handleLoadedMetadata,
    handleDurationChange,
    handleTimeUpdate,
    handlePlay: () => {
      stopReversePlayback();
      setIsPlaying(true);
      setIsPlayingBackwards(false);
    },
    handlePlayBackwards: () => {
      stopReversePlayback();
      setIsPlayingBackwards(true);
      setIsPlaying(false);
    },
    handlePause: () => {
      stopReversePlayback();
      setIsPlaying(false);
      setIsPlayingBackwards(false);
    },
  };
}
