"""
Pipeline di analisi audio per video, pensata per essere consumata da un frontend React.

Per ogni video:
1. Estrae la traccia audio con ffmpeg
2. Calcola waveform (downsampled) e spettrogramma (downsampled)
3. Legge il pitch/F0 da un CSV esportato da PRAAT
4. Esporta tutto in un JSON compatto: analysis/<nome_video>.json

Dipendenze:
    pip install librosa numpy soundfile
    ffmpeg deve essere installato e nel PATH di sistema

Uso:
    python audio_analysis_pipeline.py /percorso/cartella_video /percorso/output --pitch-dir /percorso/cartella_csv_praat
    python audio_analysis_pipeline.py /percorso/video.mp4 /percorso/output --pitch-csv /percorso/speech_analysis.csv
"""

import argparse
import csv
import json
import subprocess
import sys
from pathlib import Path

import librosa
import numpy as np


# ---------------------------------------------------------------------------
# 1. Estrazione audio dal video
# ---------------------------------------------------------------------------

def extract_audio_from_video(video_path: Path, out_wav_path: Path, sr: int = 22050) -> None:
    """Estrae l'audio da un video come WAV mono a sample rate fisso usando ffmpeg."""
    out_wav_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y",
        "-i", str(video_path),
        "-vn",                 # niente video
        "-ac", "1",             # mono
        "-ar", str(sr),         # sample rate fisso, coerente per tutti i file
        str(out_wav_path),
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"ffmpeg ha fallito su {video_path}:\n{result.stderr}")


# ---------------------------------------------------------------------------
# 2. Waveform downsampled (min/max per bucket, per non perdere i picchi)
# ---------------------------------------------------------------------------

def compute_waveform_peaks(audio: np.ndarray, sr: int, n_points: int = 2000) -> dict:
    n = len(audio)
    bucket_size = max(1, n // n_points)
    n_buckets = n // bucket_size

    trimmed = audio[: n_buckets * bucket_size].reshape(n_buckets, bucket_size)
    mins = trimmed.min(axis=1)
    maxs = trimmed.max(axis=1)
    times = (np.arange(n_buckets) * bucket_size + bucket_size / 2) / sr

    return {
        "times": np.round(times, 4).tolist(),
        "min": np.round(mins, 5).tolist(),
        "max": np.round(maxs, 5).tolist(),
        "duration": round(n / sr, 4),
    }


# ---------------------------------------------------------------------------
# 3. Spettrogramma downsampled (matrice piccola, pronta per una heatmap)
# ---------------------------------------------------------------------------

def compute_spectrogram_data(
    audio: np.ndarray, sr: int, n_time_bins: int = 300, n_freq_bins: int = 128
) -> dict:
    D = librosa.stft(audio, n_fft=2048, hop_length=512)
    magnitude = np.abs(D)
    db = librosa.amplitude_to_db(magnitude, ref=np.max)  # shape: (freq, time)

    # downsample in frequenza
    freq_idx = np.linspace(0, db.shape[0] - 1, n_freq_bins).astype(int)
    db = db[freq_idx, :]

    # downsample in tempo
    time_idx = np.linspace(0, db.shape[1] - 1, n_time_bins).astype(int)
    db = db[:, time_idx]

    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)[freq_idx]
    times = librosa.frames_to_time(time_idx, sr=sr, hop_length=512)

    return {
        # matrix[i][j] = dB alla frequenza freqs[i], tempo times[j]
        "matrix": np.round(db, 1).tolist(),
        "freqs": np.round(freqs, 1).tolist(),
        "times": np.round(times, 4).tolist(),
        "db_min": float(np.round(db.min(), 1)),
        "db_max": float(np.round(db.max(), 1)),
    }


# ---------------------------------------------------------------------------
# 4. Pitch / F0 contour dal CSV esterno prodotto da PRAAT
# ---------------------------------------------------------------------------

def _normalise_column_name(name: str) -> str:
    return "".join(char for char in name.lower() if char.isalnum())


def _parse_csv_number(value: str, delimiter: str) -> float | None:
    value = value.strip()
    if not value or value.lower() in {"--", "na", "nan", "undefined", "none"}:
        return None
    if delimiter == ";" and "," in value:
        value = value.replace(",", ".")
    return float(value)


def _parse_csv_series(value: str, delimiter: str) -> list[float]:
    values = []
    for item in value.split(","):
        number = _parse_csv_number(item, delimiter)
        if number is not None and not np.isnan(number):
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
                if start is None or end is None or not pitches:
                    continue
                times.extend(np.linspace(start, end, len(pitches), endpoint=False))
                f0_values.extend(pitches)
        elif time_column is not None and f0_column is not None:
            times = []
            f0_values = []
            for row in reader:
                time = _parse_csv_number(row.get(time_column, ""), delimiter)
                f0 = _parse_csv_number(row.get(f0_column, ""), delimiter)
                if time is not None and f0 is not None and not np.isnan(f0):
                    times.append(time)
                    f0_values.append(f0)
        else:
            raise ValueError(
                f"CSV PRAAT {pitch_csv_path} deve contenere Start, End, Pitches "
                "oppure time e F0/frequency"
            )

    return {
        "times": np.round(times, 4).tolist(),
        "f0": np.round(f0_values, 2).tolist(),
    }


# ---------------------------------------------------------------------------
# 5. Pipeline completa per un singolo file
# ---------------------------------------------------------------------------

def analyze_video(
    video_path: Path, pitch_csv_path: Path, output_dir: Path, sr: int = 22050
) -> Path:
    tmp_wav = output_dir / "_tmp_audio" / f"{video_path.stem}.wav"
    extract_audio_from_video(video_path, tmp_wav, sr=sr)

    audio, sr = librosa.load(str(tmp_wav), sr=sr, mono=True)

    result = {
        "filename": video_path.name,
        "sr": sr,
        "waveform": compute_waveform_peaks(audio, sr),
        "spectrogram": compute_spectrogram_data(audio, sr),
        "pitch": compute_pitch_contour(pitch_csv_path),
    }

    out_path = output_dir / f"{video_path.stem}.json"
    out_path.write_text(json.dumps(result))
    tmp_wav.unlink(missing_ok=True)
    return out_path


# ---------------------------------------------------------------------------
# 6. Batch su una cartella intera + indice per il frontend
# ---------------------------------------------------------------------------

VIDEO_EXTENSIONS = {".mp4", ".mov", ".mkv", ".avi", ".webm"}


def find_pitch_csv(pitch_dir: Path, video_stem: str) -> Path | None:
    candidates = [
        pitch_dir / f"{video_stem}.csv",
        pitch_dir / video_stem / "speech_analysis" / "speech_analysis.csv",
    ]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    return next(pitch_dir.glob(f"{video_stem}/**/speech_analysis.csv"), None)


def run_batch(input_dir: Path, output_dir: Path, pitch_dir: Path) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    videos = sorted(p for p in input_dir.iterdir() if p.suffix.lower() in VIDEO_EXTENSIONS)

    index = []
    for video_path in videos:
        print(f"Elaborazione: {video_path.name}")
        try:
            pitch_csv_path = find_pitch_csv(pitch_dir, video_path.stem)
            if pitch_csv_path is None:
                raise FileNotFoundError(
                    f"CSV PRAAT mancante per {video_path.stem} in {pitch_dir}"
                )
            out_path = analyze_video(video_path, pitch_csv_path, output_dir)
            index.append({"name": video_path.stem, "file": out_path.name})
        except Exception as e:
            print(f"  Errore su {video_path.name}: {e}")

    (output_dir / "index.json").write_text(json.dumps(index, indent=2))
    print(f"\nFatto. {len(index)} file elaborati. Indice: {output_dir / 'index.json'}")


def run_single(video_path: Path, output_dir: Path, pitch_csv_path: Path) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    print(f"Elaborazione: {video_path.name}")
    out_path = analyze_video(video_path, pitch_csv_path, output_dir)
    print(f"Fatto. JSON generato: {out_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("input_dir", type=Path, help="Cartella oppure singolo video")
    parser.add_argument("output_dir", type=Path, help="Cartella per i JSON generati")
    parser.add_argument(
        "--pitch-dir",
        type=Path,
        default=None,
        help="Cartella dei CSV PRAAT; default: stessa cartella dei video",
    )
    parser.add_argument(
        "--pitch-csv",
        type=Path,
        default=None,
        help="CSV PRAAT da usare quando input_dir è un singolo video",
    )
    args = parser.parse_args()
    if args.input_dir.is_file():
        pitch_csv_path = args.pitch_csv
        if pitch_csv_path is None:
            pitch_csv_path = find_pitch_csv(
                args.input_dir.parent, args.input_dir.stem
            )
        if pitch_csv_path is None:
            parser.error("Per un singolo video specifica --pitch-csv <file.csv>")
        run_single(args.input_dir, args.output_dir, pitch_csv_path)
    else:
        if args.pitch_csv is not None:
            parser.error("--pitch-csv è valido solo con un singolo video")
        run_batch(args.input_dir, args.output_dir, args.pitch_dir or args.input_dir)
