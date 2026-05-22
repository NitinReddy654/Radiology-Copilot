"""
Script to download and prepare chest X-ray datasets.

Supports:
- NIH ChestX-ray14
- CheXpert (requires access request)
- Sample synthetic data for development

Usage:
    python -m scripts.download_data --dataset nih --output_dir data
"""

import argparse
import hashlib
import json
import os
import sys
from pathlib import Path
from typing import Dict, List, Optional
import urllib.request
import zipfile
import tarfile

from loguru import logger
import pandas as pd


# Dataset information
DATASETS = {
    "nih": {
        "name": "NIH ChestX-ray14",
        "url": "https://nihcc.app.box.com/v/ChestXray-NIHCC",
        "description": "112,120 frontal-view X-ray images from 30,805 unique patients",
        "labels": [
            "Atelectasis", "Cardiomegaly", "Consolidation", "Edema", "Effusion",
            "Emphysema", "Fibrosis", "Hernia", "Infiltration", "Mass",
            "Nodule", "Pleural_Thickening", "Pneumonia", "Pneumothorax"
        ],
    },
    "chexpert": {
        "name": "CheXpert",
        "url": "https://stanfordmlgroup.github.io/competitions/chexpert/",
        "description": "224,316 chest radiographs of 65,240 patients",
        "requires_registration": True,
    },
    "mimic": {
        "name": "MIMIC-CXR",
        "url": "https://physionet.org/content/mimic-cxr/",
        "description": "377,110 images corresponding to 227,835 radiographic studies",
        "requires_credentialing": True,
    },
}


def download_file(url: str, output_path: Path, chunk_size: int = 8192):
    """Download a file with progress indication"""
    logger.info(f"Downloading {url}")
    
    with urllib.request.urlopen(url) as response:
        total_size = int(response.headers.get('content-length', 0))
        downloaded = 0
        
        with open(output_path, 'wb') as f:
            while True:
                chunk = response.read(chunk_size)
                if not chunk:
                    break
                f.write(chunk)
                downloaded += len(chunk)
                
                if total_size > 0:
                    progress = downloaded / total_size * 100
                    print(f"\rProgress: {progress:.1f}%", end="", flush=True)
        
        print()  # New line after progress
    
    logger.info(f"Downloaded to {output_path}")


def create_sample_data(output_dir: Path, num_samples: int = 100):
    """
    Create synthetic sample data for development and testing.
    
    This generates random images and labels that have the same format
    as real datasets but are NOT suitable for training a real model.
    """
    logger.info(f"Creating {num_samples} synthetic samples in {output_dir}")
    
    import numpy as np
    from PIL import Image
    
    output_dir = Path(output_dir)
    images_dir = output_dir / "images"
    images_dir.mkdir(parents=True, exist_ok=True)
    
    labels = [
        "Atelectasis", "Cardiomegaly", "Consolidation", "Edema", "Effusion",
        "Emphysema", "Fibrosis", "Hernia", "Infiltration", "Mass",
        "Nodule", "Pleural_Thickening", "Pneumonia", "Pneumothorax"
    ]
    
    rows = []
    
    for i in range(num_samples):
        # Generate random grayscale image
        img_array = np.random.randint(50, 200, (224, 224), dtype=np.uint8)
        
        # Add some structure to make it look more like an X-ray
        center_x, center_y = 112, 100
        y, x = np.ogrid[:224, :224]
        mask = ((x - center_x)**2 + (y - center_y)**2) < 80**2
        img_array[mask] = img_array[mask] * 0.7  # Darker center (heart area)
        
        # Add some "lung fields"
        left_lung = ((x - 70)**2 + (y - 110)**2) < 50**2
        right_lung = ((x - 154)**2 + (y - 110)**2) < 50**2
        img_array[left_lung] = img_array[left_lung] * 1.2
        img_array[right_lung] = img_array[right_lung] * 1.2
        
        img_array = np.clip(img_array, 0, 255).astype(np.uint8)
        
        # Save image
        filename = f"sample_{i:05d}.png"
        img = Image.fromarray(img_array, mode="L")
        img.save(images_dir / filename)
        
        # Generate random labels
        row = {"image_path": filename}
        for label in labels:
            # 20% chance of positive, with some correlation
            if np.random.random() < 0.2:
                row[label] = 1
            else:
                row[label] = 0
        
        rows.append(row)
    
    # Save labels
    df = pd.DataFrame(rows)
    df.to_csv(output_dir / "labels.csv", index=False)
    
    # Create train/val split
    train_dir = output_dir / "train"
    val_dir = output_dir / "val"
    
    train_idx = int(0.8 * num_samples)
    
    train_df = df.iloc[:train_idx]
    val_df = df.iloc[train_idx:]
    
    # Create split directories
    for split_dir, split_df in [(train_dir, train_df), (val_dir, val_df)]:
        split_images_dir = split_dir / "images"
        split_images_dir.mkdir(parents=True, exist_ok=True)
        
        for _, row in split_df.iterrows():
            src = images_dir / row["image_path"]
            dst = split_images_dir / row["image_path"]
            if src.exists():
                import shutil
                shutil.copy(src, dst)
        
        split_df.to_csv(split_dir / "labels.csv", index=False)
    
    logger.info(f"Created {train_idx} training samples and {num_samples - train_idx} validation samples")
    
    # Create metadata
    metadata = {
        "dataset": "synthetic",
        "num_samples": num_samples,
        "num_train": train_idx,
        "num_val": num_samples - train_idx,
        "labels": labels,
        "image_size": 224,
        "note": "SYNTHETIC DATA - For development/testing only, NOT for training real models",
    }
    
    with open(output_dir / "metadata.json", "w") as f:
        json.dump(metadata, f, indent=2)
    
    logger.info(f"Sample data created in {output_dir}")


def prepare_nih_dataset(data_dir: Path, images_dir: Path):
    """
    Prepare NIH ChestX-ray14 dataset.
    
    Expects:
    - Images already downloaded to images_dir
    - Data_Entry_2017.csv in data_dir
    
    Creates:
    - Properly formatted labels.csv
    - Train/val splits
    """
    logger.info("Preparing NIH ChestX-ray14 dataset")
    
    labels_file = data_dir / "Data_Entry_2017.csv"
    if not labels_file.exists():
        logger.error(f"Labels file not found: {labels_file}")
        logger.info("Please download Data_Entry_2017.csv from the NIH website")
        return
    
    # Load labels
    df = pd.read_csv(labels_file)
    
    # Parse finding labels (they're pipe-separated)
    label_columns = [
        "Atelectasis", "Cardiomegaly", "Consolidation", "Edema", "Effusion",
        "Emphysema", "Fibrosis", "Hernia", "Infiltration", "Mass",
        "Nodule", "Pleural_Thickening", "Pneumonia", "Pneumothorax"
    ]
    
    for label in label_columns:
        df[label] = df["Finding Labels"].apply(
            lambda x: 1 if label in str(x) else 0
        )
    
    # Rename columns
    df = df.rename(columns={"Image Index": "image_path"})
    
    # Keep only needed columns
    df = df[["image_path"] + label_columns]
    
    # Save processed labels
    output_dir = data_dir / "processed"
    output_dir.mkdir(exist_ok=True)
    
    df.to_csv(output_dir / "labels.csv", index=False)
    
    # Create symlink to images
    processed_images = output_dir / "images"
    if not processed_images.exists():
        processed_images.symlink_to(images_dir.absolute())
    
    logger.info(f"Processed {len(df)} samples")
    logger.info(f"Saved to {output_dir}")


def main():
    parser = argparse.ArgumentParser(description="Download and prepare chest X-ray datasets")
    parser.add_argument(
        "--dataset",
        type=str,
        choices=["nih", "chexpert", "mimic", "sample"],
        default="sample",
        help="Dataset to prepare",
    )
    parser.add_argument(
        "--output_dir",
        type=str,
        default="data",
        help="Output directory",
    )
    parser.add_argument(
        "--num_samples",
        type=int,
        default=100,
        help="Number of samples for synthetic data",
    )
    args = parser.parse_args()
    
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    
    if args.dataset == "sample":
        create_sample_data(output_dir, args.num_samples)
    elif args.dataset == "nih":
        logger.info("NIH ChestX-ray14 Dataset")
        logger.info("=" * 50)
        logger.info("This dataset must be downloaded manually from:")
        logger.info(DATASETS["nih"]["url"])
        logger.info("")
        logger.info("Steps:")
        logger.info("1. Go to the URL above")
        logger.info("2. Download all image files (images_001.tar.gz through images_012.tar.gz)")
        logger.info("3. Download Data_Entry_2017.csv")
        logger.info("4. Extract images to data/nih/images/")
        logger.info("5. Place Data_Entry_2017.csv in data/nih/")
        logger.info("6. Run: python -m scripts.download_data --dataset nih --output_dir data/nih")
        
        # Check if files exist
        nih_dir = output_dir / "nih"
        if (nih_dir / "Data_Entry_2017.csv").exists():
            prepare_nih_dataset(nih_dir, nih_dir / "images")
    elif args.dataset == "chexpert":
        logger.info("CheXpert Dataset")
        logger.info("=" * 50)
        logger.info("This dataset requires registration at:")
        logger.info(DATASETS["chexpert"]["url"])
    elif args.dataset == "mimic":
        logger.info("MIMIC-CXR Dataset")
        logger.info("=" * 50)
        logger.info("This dataset requires PhysioNet credentialing:")
        logger.info(DATASETS["mimic"]["url"])


if __name__ == "__main__":
    main()
