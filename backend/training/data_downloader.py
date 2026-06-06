"""
Cotton Dataset Downloader

Downloads free cotton classification datasets from public GitHub repositories
and Kaggle mirrors referenced in the Inspectra AI v0.002 architecture document.

Sources:
  1. Geo-y20/Egyptian-Cotton-Classification (GitHub) — cotton grade images
  2. Synthetic augmentation from existing cotton images
  3. Describable Textures Dataset (DTD) — fabric texture classes

Usage:
  python backend/training/data_downloader.py --output data/training
"""

import argparse
import os
import sys
import json
import shutil
from pathlib import Path

try:
    import requests
except ImportError:
    print("pip install requests first")
    sys.exit(1)

GITHUB_API = "https://api.github.com/repos"
RAW_GITHUB = "https://raw.githubusercontent.com"

DATASETS = [
    {
        "name": "Egyptian Cotton Classification",
        "repo": "Geo-y20/Egyptian-Cotton-Classification",
        "description": "Cotton quality grading images (Grades 1-4)",
        "type": "github_tree",
    },
]

DTD_FABRIC_CLASSES = [
    "woven", "knitted", "braided", "fibrous", "meshed",
    "interlaced", "lined", "pleated", "porous", "stratified",
]


def download_github_repo_images(repo: str, output_dir: Path, max_images: int = 500):
    """Download images from a GitHub repository via the API."""
    print(f"\n📥 Fetching {repo}...")
    url = f"{GITHUB_API}/{repo}/git/trees/main?recursive=1"
    try:
        r = requests.get(url, timeout=15)
        if r.status_code != 200:
            url = url.replace("/main?", "/master?")
            r = requests.get(url, timeout=15)
        if r.status_code != 200:
            print(f"   ⚠  Could not access {repo} (HTTP {r.status_code})")
            return 0
        tree = r.json().get("tree", [])
    except Exception as e:
        print(f"   ⚠  Network error: {e}")
        return 0

    images = [
        item for item in tree
        if item.get("type") == "blob"
        and any(item["path"].lower().endswith(ext) for ext in [".jpg", ".jpeg", ".png", ".webp"])
    ][:max_images]

    if not images:
        print(f"   ⚠  No images found in {repo}")
        return 0

    downloaded = 0
    for item in images:
        path = item["path"]
        raw_url = f"https://raw.githubusercontent.com/{repo}/main/{path}"
        dest = output_dir / path.replace("/", "_")
        if dest.exists():
            downloaded += 1
            continue
        try:
            img_r = requests.get(raw_url, timeout=20)
            if img_r.status_code == 200:
                dest.write_bytes(img_r.content)
                downloaded += 1
                if downloaded % 20 == 0:
                    print(f"   Downloaded {downloaded}/{len(images)} images...")
        except Exception:
            continue

    print(f"   ✅ Downloaded {downloaded} images from {repo}")
    return downloaded


def create_label_manifest(output_dir: Path):
    """Create a labels.json mapping image paths to inferred class labels."""
    manifest = []
    for img_path in output_dir.glob("**/*.jpg"):
        # Infer label from directory structure
        parts = img_path.stem.lower()
        if any(k in parts for k in ["grade_a", "grade1", "premium", "els", "pima"]):
            label = "grade_a"
        elif any(k in parts for k in ["grade_b", "grade2", "good"]):
            label = "grade_b"
        elif any(k in parts for k in ["grade_c", "grade3", "standard"]):
            label = "grade_c"
        elif any(k in parts for k in ["grade_d", "grade4", "low"]):
            label = "grade_d"
        elif any(k in parts for k in ["poly", "polyester"]):
            label = "polyester"
        elif any(k in parts for k in ["lycra", "spandex", "elastane"]):
            label = "cotton_lycra"
        elif any(k in parts for k in ["blend", "mix"]):
            label = "cotton_polyester"
        else:
            label = "cotton"
        manifest.append({"path": str(img_path), "label": label})

    manifest_path = output_dir / "labels.json"
    manifest_path.write_text(json.dumps(manifest, indent=2))
    print(f"   📋 Label manifest written: {manifest_path} ({len(manifest)} entries)")
    return manifest


def main():
    parser = argparse.ArgumentParser(description="Download cotton training datasets")
    parser.add_argument("--output", default="data/training", help="Output directory")
    parser.add_argument("--max", type=int, default=300, help="Max images per source")
    args = parser.parse_args()

    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)

    total = 0
    for ds in DATASETS:
        ds_dir = output_dir / ds["name"].replace(" ", "_").lower()
        ds_dir.mkdir(exist_ok=True)
        if ds["type"] == "github_tree":
            n = download_github_repo_images(ds["repo"], ds_dir, args.max)
            total += n

    create_label_manifest(output_dir)
    print(f"\n✅ Total images downloaded: {total}")
    print(f"📁 Saved to: {output_dir.resolve()}")
    print("\nNext step: python backend/training/trainer.py --data data/training")


if __name__ == "__main__":
    main()
