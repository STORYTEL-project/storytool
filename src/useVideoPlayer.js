import { useRef, useState } from "react";

const FRAME_DURATION = 1 / 30;

export function useVideoPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const videoRef = useRef(null);

  const togglePlayback = async () => {
    if (!videoRef.current) return;

    if (videoRef.current.paused) {
      try {
        await videoRef.current.play();
      } catch (error) {
        console.error("Unable to play the video", error);
        setIsPlaying(false);
      }
    } else {
      videoRef.current.pause();
    }
  };

  const skipBackward = () => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 1);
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
    currentTime,
    duration,
    togglePlayback,
    skipBackward,
    skipForward,
    skipBackwardFrame,
    skipFrameForward,
    handleLoadedMetadata,
    handleDurationChange,
    handleTimeUpdate,
    handlePlay: () => setIsPlaying(true),
    handlePause: () => setIsPlaying(false),
  };
}
