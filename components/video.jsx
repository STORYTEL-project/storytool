import { useEffect, useRef, useState } from 'react';
import Navbar from './navbar';

function Video() {
  const videoRef = useRef(null);
  const rewindIntervalRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRewinding, setIsRewinding] = useState(false);
  const [metadata, setMetadata] = useState(null);
  const [metadataError, setMetadataError] = useState(null);

  const getMetadataValue = (property) => metadata[0][property][0]['@value'];

  useEffect(() => {
    return () => {
      if (rewindIntervalRef.current) {
        clearInterval(rewindIntervalRef.current);
      }
    };
  }, []);

  const stopRewind = () => {
    if (rewindIntervalRef.current) {
      clearInterval(rewindIntervalRef.current);
      rewindIntervalRef.current = null;
    }

    setIsRewinding(false);
  };

  const handleTogglePlay = () => {
    const video = videoRef.current;

    if (!video) return;

    stopRewind();
    video.playbackRate = 1;

    if (video.paused) {
      video.play();
      setIsPlaying(true);
      setIsRewinding(false);
    } else {
      video.pause();
      setIsPlaying(false);
      setIsRewinding(false);
    }
  };

  const handlePlayBackward = () => {
    const video = videoRef.current;

    if (!video) return;

    if (isRewinding) {
      stopRewind();
      return;
    }

    stopRewind();

    if (video.currentTime <= 0.1) {
      video.currentTime = video.duration || 0;
    }

    video.playbackRate = 1;
    video.pause();

    rewindIntervalRef.current = setInterval(() => {
      if (video.currentTime <= 0.1) {
        stopRewind();
        video.pause();
        setIsPlaying(false);
        return;
      }

      video.currentTime = Math.max(0, video.currentTime - 0.15);
    }, 100);

    setIsRewinding(true);
    setIsPlaying(false);
  };

  useEffect(() => {
    fetch('/UCO-011_Crop.mp4.7z.jsonld')
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Metadata request failed: ${response.status}`);
        }

        return response.json();
      })
      .then(setMetadata)
      .catch((error) => setMetadataError(error.message));
  }, []);

  return (
    <>
    <Navbar></Navbar>
    <div className="video-wrapper">
      <div className="video-container">
        <video
          ref={videoRef}
          width="620"
          height="500"
          src="/UCO-011_Crop.mp4"
        ></video>
      </div>
      <div className="buttons-container">
        <div id="play-pause-button" onClick={handleTogglePlay}>
          {isPlaying ? '||' : '>'}
        </div>
        <div id="play-backwards" onClick={handlePlayBackward}>
          {isRewinding ? '||' : '<'}
        </div>
      </div>
    </div>
    <div className ="story-metadata">
      <h2>Story metadata</h2>
      {metadataError && <p>{metadataError}</p>}
      {!metadata && !metadataError && <p>Loading metadata...</p>}
      {metadata && (
        <table>
          <tbody>
            <tr>
              <td><strong>Title</strong></td>
              <td>{getMetadataValue('http://purl.org/dc/terms/title')}</td>
            </tr>
            <tr>
              <td><strong>Created</strong></td>
              <td>{getMetadataValue('http://purl.org/dc/terms/created')}</td>
            </tr>

          <tr>
            <td><strong>Keywords</strong></td>
            <td>{getMetadataValue('http://schema.org/keywords')}</td>
          </tr>

          <tr>
            <td><strong>Venue</strong></td>
            <td>{getMetadataValue('http://schema.org/EventVenue')}</td>
          </tr>

          <tr>
            <td><strong>Location</strong></td>
            <td>
              {getMetadataValue('http://schema.org/addressRegion')},{' '}
              {getMetadataValue('http://schema.org/addressCountry')}
            </td>
          </tr>
        </tbody>
      </table>)}
      </div>
      </>
  );
}

export default Video;
