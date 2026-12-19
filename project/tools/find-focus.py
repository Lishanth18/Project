#!/usr/bin/env python3
"""
Helper script to suggest horizontal focus keyframes (`videoFocus`) every 0.5s
for Scene 2's portrait pan mode on public/assets/rafayel-video.mp4.

Tries MediaPipe FaceDetection first (if installed), then OpenCV Haar cascades
(if available), and finally falls back to an upper-frame facial-feature
gradient tracker for OpenCV builds without CascadeClassifier.

Usage:
  python tools/find-focus.py
  python tools/find-focus.py path/to/video.mp4 --step 0.5
"""

import argparse
import os
import sys
from pathlib import Path

import cv2
import numpy as np


def detect_with_mediapipe(frame, mp_detector):
    h, w = frame.shape[:2]
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    res = mp_detector.process(rgb)
    if not res.detections:
        return None
    best = max(
        res.detections,
        key=lambda d: d.location_data.relative_bounding_box.width
        * d.location_data.relative_bounding_box.height,
    )
    box = best.location_data.relative_bounding_box
    cx = box.xmin + box.width / 2.0
    return float(max(0.0, min(1.0, cx)))


def detect_with_haar(frame, cascade):
    h, w = frame.shape[:2]
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    faces = cascade.detectMultiScale(gray, 1.1, 4, minSize=(60, 60))
    if len(faces) == 0:
        return None
    x, _y, fw, _fh = max(faces, key=lambda b: b[2] * b[3])
    return float(max(0.0, min(1.0, (x + fw / 2.0) / w)))


def detect_with_gradient(frame):
    h, w = frame.shape[:2]
    roi = frame[int(h * 0.05) : int(h * 0.58), :]
    gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    mag = np.sqrt(gx * gx + gy * gy)
    col_energy = cv2.GaussianBlur(mag, (51, 51), 0).mean(axis=0)
    peak = float(col_energy.max())
    if peak <= 1e-3:
        return None
    xs = np.where(col_energy >= peak * 0.55)[0]
    if len(xs) == 0:
        return None
    cx = float((xs * col_energy[xs]).sum() / col_energy[xs].sum()) / w
    return float(max(0.0, min(1.0, cx)))


def find_default_video():
    script_dir = Path(__file__).resolve().parent
    candidates = [
        script_dir.parent / "public" / "assets" / "rafayel-video.mp4",
        Path.cwd() / "public" / "assets" / "rafayel-video.mp4",
        Path.cwd() / "project" / "public" / "assets" / "rafayel-video.mp4",
    ]
    for c in candidates:
        if c.exists():
            return c
    return candidates[0]


def main():
    parser = argparse.ArgumentParser(description="Suggest videoFocus points every 0.5s")
    parser.add_argument("video", nargs="?", default=None, help="Path to mp4 video")
    parser.add_argument("--step", type=float, default=0.5, help="Sample interval in seconds")
    args = parser.parse_args()

    video_path = Path(args.video) if args.video else find_default_video()
    if not video_path.exists():
        print(f"Video not found: {video_path}", file=sys.stderr)
        sys.exit(1)

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        print(f"Could not open video: {video_path}", file=sys.stderr)
        sys.exit(1)

    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    duration = total_frames / fps if total_frames > 0 else 0.0

    backend = "gradient"
    mp_detector = None
    haar_cascade = None

    try:
        import mediapipe as mp  # type: ignore

        mp_detector = mp.solutions.face_detection.FaceDetection(
            model_selection=1, min_detection_confidence=0.45
        )
        backend = "mediapipe"
    except Exception:
        if hasattr(cv2, "CascadeClassifier") and hasattr(cv2, "data"):
            for name in ("haarcascade_frontalface_alt2.xml", "haarcascade_frontalface_default.xml"):
                cpath = os.path.join(cv2.data.haarcascades, name)
                if os.path.exists(cpath):
                    haar_cascade = cv2.CascadeClassifier(cpath)
                    backend = "opencv-haar"
                    break

    print(f"// Detector backend: {backend} | Video: {video_path.name} ({duration:.2f}s)")

    points = []
    last_x = 0.5
    t = 0.0
    while t <= duration + 1e-6:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000.0)
        ok, frame = cap.read()
        if not ok:
            break

        detected_x = None
        if mp_detector is not None:
            detected_x = detect_with_mediapipe(frame, mp_detector)
        elif haar_cascade is not None:
            detected_x = detect_with_haar(frame, haar_cascade)

        if detected_x is None:
            detected_x = detect_with_gradient(frame)

        x = detected_x if detected_x is not None else last_x
        last_x = x
        points.append({"t": round(t, 2), "x": round(x, 2)})
        t += args.step

    cap.release()
    if mp_detector is not None:
        mp_detector.close()

    print("export const videoFocus = [")
    for p in points:
        print(f"  {{ t: {p['t']}, x: {p['x']:.2f} }},")
    print("];")


if __name__ == "__main__":
    main()
