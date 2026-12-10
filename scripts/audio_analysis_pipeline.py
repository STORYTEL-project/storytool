"""Generate oscillogram, mel spectrogram, and F0 data for Storytool.

Requires NumPy and either FFmpeg on PATH or the imageio-ffmpeg Python package.
Use a media filename whose stem matches the Storytool video ID, optionally
ending in _Video or -Video.

    python scripts/audio_analysis_pipeline.py VIDEO_OR_DIRECTORY src/praat

Use --pitch-csv for a single file or --pitch-dir for a batch to import Praat
pitch instead of estimating F0 from audio.
"""

import argparse
import base64
import csv
import json
import shutil
import subprocess
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory

import numpy as np

if __package__:
    from .pitch import F0_CEIL, F0_FLOOR, compute_f0
else:
    from pitch import F0_CEIL, F0_FLOOR, compute_f0


SAMPLE_RATE = 44100
FFT_SAMPLES = 2048
HOP_SIZE = FFT_SAMPLES // 4
N_MELS = 256
STFT_CHUNK_FRAMES = 2048
MEDIA_EXTENSIONS = {".mp4", ".mov", ".mkv", ".avi", ".webm", ".wav", ".mp3", ".flac", ".m4a", ".ogg"}


def find_ffmpeg() -> str:
    executable = shutil.which("ffmpeg")
    if executable:
        return executable

    try:
        from imageio_ffmpeg import get_ffmpeg_exe

        executable = get_ffmpeg_exe()
    except (ImportError, RuntimeError) as error:
        raise RuntimeError(
            "FFmpeg non trovato. Aggiungi FFmpeg al PATH oppure esegui "
            "python -m pip install imageio-ffmpeg con lo stesso interprete Python."
        ) from error

    executable_path = shutil.which(executable)
    if executable_path is None:
        raise RuntimeError(f"Eseguibile FFmpeg non trovato: {executable}")
    return executable_path


def decode_audio(media_path: Path) -> np.ndarray:
    """Decode the first audio stream to mono float32 PCM."""
    result = subprocess.run(
        [
            find_ffmpeg(), "-hide_banner", "-loglevel", "error", "-i", str(media_path),
            "-map", "0:a:0", "-ac", "1", "-ar", str(SAMPLE_RATE),
            "-f", "f32le", "-acodec", "pcm_f32le", "pipe:1",
        ],
        capture_output=True,
        timeout=600,
    )
    if result.returncode:
        raise RuntimeError(result.stderr.decode(errors="replace").strip())
    audio = np.frombuffer(result.stdout, dtype="<f4")
    if not audio.size:
        raise ValueError(f"No audio samples in {media_path}")
    return audio


def compute_waveform_peaks(audio: np.ndarray, sr: int) -> dict:
    """Preserve both extrema in each adaptive audiowaveform-style bucket."""
    duration = len(audio) / sr
    pixels_per_second = int(min(100, max(20, 30000 / duration)))
    bucket_size = max(1, sr // pixels_per_second)
    starts = np.arange(0, len(audio), bucket_size)
    ends = np.minimum(starts + bucket_size, len(audio))
    return {
        "times": np.round((starts + ends) / (2 * sr), 6).tolist(),
        "min": np.minimum.reduceat(audio, starts).astype(float).round(5).tolist(),
        "max": np.maximum.reduceat(audio, starts).astype(float).round(5).tolist(),
        "duration": duration,
    }


def _hz_to_mel(hz):
    return 2595.0 * np.log10(1.0 + hz / 700.0)


def _mel_to_hz(mel):
    return 700.0 * (np.power(10.0, mel / 2595.0) - 1.0)


def _mel_filterbank(n_mels, n_fft, sr):
    """Create triangular mel filterbank matrix [n_mels, n_fft//2+1]."""
    n_bins = n_fft // 2 + 1
    f_max = sr / 2.0
    mel_points = np.linspace(_hz_to_mel(0), _hz_to_mel(f_max), n_mels + 2)
    hz_points = _mel_to_hz(mel_points)
    bin_indices = np.floor((n_fft + 1) * hz_points / sr).astype(int)

    filterbank = np.zeros((n_mels, n_bins))
    for m in range(n_mels):
        left, center, right = bin_indices[m], bin_indices[m + 1], bin_indices[m + 2]
        if center > left:
            filterbank[m, left:center] = np.linspace(
                0, 1, center - left, endpoint=False,
            )
        filterbank[m, center] = 1.0
        if right > center:
            filterbank[m, center + 1 : right + 1] = np.linspace(
                1, 0, right - center, endpoint=False,
            )
    return filterbank


def compute_spectrogram_data(samples: np.ndarray, sr: int, frame_start: float) -> dict:
    """Generate frame-major 8-bit mel intensities with file-wide dB scaling."""
    n_frames = (len(samples) - FFT_SAMPLES) // HOP_SIZE + 1
    window = np.hanning(FFT_SAMPLES).astype(np.float32)
    filters = _mel_filterbank(N_MELS, FFT_SAMPLES, sr).T
    frames = np.lib.stride_tricks.sliding_window_view(samples, FFT_SAMPLES)[::HOP_SIZE]
    intensities = np.empty((n_frames, N_MELS), dtype=np.uint8)

    with TemporaryDirectory(prefix="storytool-stft-") as directory:
        db = np.memmap(
            Path(directory) / "spectrogram.f32", mode="w+",
            dtype=np.float32, shape=(n_frames, N_MELS),
        )
        try:
            for start in range(0, n_frames, STFT_CHUNK_FRAMES):
                end = min(start + STFT_CHUNK_FRAMES, n_frames)
                fft = np.fft.rfft(frames[start:end] * window, axis=1)
                magnitude = (2.0 / FFT_SAMPLES) * np.abs(fft)
                db[start:end] = 20 * np.log10(np.maximum(magnitude @ filters, 1e-12))

            lower, upper = np.percentile(db, [5, 95])
            if upper - lower < 30:
                center = (upper + lower) / 2
                lower, upper = center - 15, center + 15

            for start in range(0, n_frames, STFT_CHUNK_FRAMES):
                end = min(start + STFT_CHUNK_FRAMES, n_frames)
                scaled = (db[start:end] - lower) / (upper - lower)
                intensities[start:end] = np.rint(np.clip(scaled, 0, 1) * 255)
        finally:
            del db

    return {
        "n_frames": n_frames,
        "n_bins": N_MELS,
        "start": frame_start,
        "step": HOP_SIZE / sr,
        "data": base64.b64encode(intensities).decode("ascii"),
    }


def _normalise_column_name(name: str) -> str:
    return "".join(char for char in name.lower() if char.isalnum())


def _parse_csv_number(value: str, delimiter: str) -> float | None:
    value = (value or "").strip()
    if not value or value.lower() in {"--", "na", "nan", "undefined", "none"}:
        return None
    if delimiter == ";" and "," in value:
        value = value.replace(",", ".")
    return float(value)


def _parse_csv_series(value: str, delimiter: str) -> list[float]:
    values = []
    for item in (value or "").split(","):
        number = _parse_csv_number(item, delimiter)
        if number is not None and np.isfinite(number):
            values.append(number)
    return values


def compute_pitch_contour(pitch_csv_path: Path) -> dict:
    """Legge tempi e F0 da un CSV PRAAT associato al video."""
    with pitch_csv_path.open("r", encoding="utf-8-sig", newline="") as csv_file:
        sample = csv_file.read(4096)
        csv_file.seek(0)
        try:
            delimiter = csv.Sniffer().sniff(sample, delimiters=",;\t").delimiter
        except csv.Error:
            delimiter = ","

        reader = csv.DictReader(csv_file, delimiter=delimiter)
        if not reader.fieldnames:
            raise ValueError(f"CSV PRAAT senza intestazione: {pitch_csv_path}")

        columns = {
            _normalise_column_name(column): column
            for column in reader.fieldnames
            if column
        }
        start_column = next(
            (columns[name] for name in ("start", "starttime") if name in columns),
            None,
        )
        end_column = next(
            (columns[name] for name in ("end", "endtime") if name in columns),
            None,
        )
        pitches_column = next(
            (columns[name] for name in ("pitches", "pitchvalues", "f0values") if name in columns),
            None,
        )
        time_column = next(
            (columns[name] for name in ("time", "timestamp", "seconds", "t") if name in columns),
            None,
        )
        f0_column = next(
            (
                columns[name]
                for name in ("f0", "frequency", "pitch", "hz", "fundamentalfrequency")
                if name in columns
            ),
            None,
        )
        if start_column is not None and end_column is not None and pitches_column is not None:
            times = []
            f0_values = []
            for row in reader:
                start = _parse_csv_number(row.get(start_column, ""), delimiter)
                end = _parse_csv_number(row.get(end_column, ""), delimiter)
                pitches = _parse_csv_series(row.get(pitches_column, ""), delimiter)
                if start is None or end is None or not np.isfinite([start, end]).all() or not pitches:
                    continue
                times.extend(np.linspace(start, end, len(pitches), endpoint=False))
                f0_values.extend(pitches)
        elif time_column is not None and f0_column is not None:
            times = []
            f0_values = []
            for row in reader:
                time = _parse_csv_number(row.get(time_column, ""), delimiter)
                f0 = _parse_csv_number(row.get(f0_column, ""), delimiter)
                if time is not None and f0 is not None and np.isfinite(time) and np.isfinite(f0):
                    times.append(time)
                    f0_values.append(f0)
        else:
            raise ValueError(
                f"CSV PRAAT {pitch_csv_path} deve contenere Start, End, Pitches "
                "oppure time e F0/frequency"
            )

    order = np.argsort(times, kind="stable")
    return {
        "times": np.asarray(times)[order].round(4).tolist(),
        "f0": np.asarray(f0_values)[order].round(2).tolist(),
    }


def analyze_video(
    video_path: Path, pitch_csv_path: Path | None, output_dir: Path
) -> Path:
    audio = decode_audio(video_path)
    samples = audio if len(audio) >= FFT_SAMPLES else np.pad(audio, (0, FFT_SAMPLES - len(audio)))
    frame_start = min(len(audio), FFT_SAMPLES) / (2 * SAMPLE_RATE)
    step = HOP_SIZE / SAMPLE_RATE

    if pitch_csv_path is not None:
        pitch = compute_pitch_contour(pitch_csv_path)
    else:
        f0 = compute_f0(samples, SAMPLE_RATE, n_fft=FFT_SAMPLES, hop_size=HOP_SIZE)
        pitch = {
            "times": (frame_start + np.arange(len(f0)) * step).tolist(),
            "f0": f0.astype(float).round(2).tolist(),
            "floor": F0_FLOOR,
            "ceiling": F0_CEIL,
            "step": step,
        }

    result = {
        "filename": video_path.name,
        "sr": SAMPLE_RATE,
        "waveform": compute_waveform_peaks(audio, SAMPLE_RATE),
        "spectrogram": compute_spectrogram_data(samples, SAMPLE_RATE, frame_start),
        "pitch": pitch,
    }
    out_path = output_dir / f"{video_path.stem}.json"
    temporary_path = None
    try:
        with NamedTemporaryFile(mode="w", encoding="utf-8", dir=output_dir, delete=False) as output:
            temporary_path = Path(output.name)
            json.dump(result, output, separators=(",", ":"), allow_nan=False)
        temporary_path.replace(out_path)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)
    return out_path


def find_pitch_csv(pitch_dir: Path, video_stem: str) -> Path | None:
    candidates = [
        pitch_dir / f"{video_stem}.csv",
        pitch_dir / video_stem / "speech_analysis" / "speech_analysis.csv",
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    return next(pitch_dir.glob(f"{video_stem}/**/speech_analysis.csv"), None)


def run_batch(input_dir: Path, output_dir: Path, pitch_dir: Path | None) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    videos = sorted(
        p for p in input_dir.iterdir() if p.is_file() and p.suffix.lower() in MEDIA_EXTENSIONS
    )
    index = []
    for video_path in videos:
        print(f"Elaborazione: {video_path.name}")
        try:
            pitch_csv = find_pitch_csv(pitch_dir, video_path.stem) if pitch_dir else None
            if pitch_dir and pitch_csv is None:
                raise FileNotFoundError(f"CSV PRAAT mancante per {video_path.stem} in {pitch_dir}")
            out_path = analyze_video(video_path, pitch_csv, output_dir)
            index.append({"name": video_path.stem, "file": out_path.name})
        except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
            print(f"  Errore su {video_path.name}: {error}")

    (output_dir / "index.json").write_text(json.dumps(index, indent=2), encoding="utf-8")
    print(f"Fatto. {len(index)} file elaborati.")


def run_single(video_path: Path, output_dir: Path, pitch_csv_path: Path | None) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    print(f"Elaborazione: {video_path.name}")
    out_path = analyze_video(video_path, pitch_csv_path, output_dir)
    print(f"Fatto. JSON generato: {out_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input_path", type=Path, help="Cartella oppure singolo file multimediale")
    parser.add_argument("output_dir", type=Path, help="Cartella per i JSON generati")
    parser.add_argument("--pitch-dir", type=Path, help="Cartella dei CSV PRAAT per il batch")
    parser.add_argument("--pitch-csv", type=Path, help="CSV PRAAT per un singolo file")
    args = parser.parse_args()
    if args.input_path.is_file():
        if args.pitch_dir is not None:
            parser.error("--pitch-dir richiede una cartella di file multimediali")
        try:
            run_single(args.input_path, args.output_dir, args.pitch_csv)
        except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
            parser.exit(1, f"Errore su {args.input_path.name}: {error}\n")
    elif args.input_path.is_dir():
        if args.pitch_csv is not None:
            parser.error("--pitch-csv richiede un singolo file multimediale")
        run_batch(args.input_path, args.output_dir, args.pitch_dir)
    else:
        parser.error(f"Percorso non trovato: {args.input_path}")
