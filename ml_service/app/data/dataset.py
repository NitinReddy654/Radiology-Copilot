"""
Dataset classes for chest X-ray data
"""

import json
from pathlib import Path
from typing import Callable, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
import torch
from PIL import Image
from torch.utils.data import Dataset
from loguru import logger

from app.models import CXR_FINDINGS


class ChestXrayDataset(Dataset):
    """
    Dataset for chest X-ray images with multi-label classification.
    
    Supports common formats:
    - NIH ChestX-ray14
    - CheXpert
    - MIMIC-CXR
    
    Expected data structure:
    data_dir/
        images/
            image1.png
            image2.png
            ...
        labels.csv  # columns: image_path, label1, label2, ...
    """
    
    def __init__(
        self,
        data_dir: Path,
        labels_file: str = "labels.csv",
        transform: Optional[Callable] = None,
        label_columns: Optional[List[str]] = None,
        max_samples: Optional[int] = None,
    ):
        """
        Initialize dataset.
        
        Args:
            data_dir: Root data directory
            labels_file: Name of CSV file with labels
            transform: Optional transforms to apply
            label_columns: Column names for labels (defaults to CXR_FINDINGS)
            max_samples: Maximum number of samples to load
        """
        self.data_dir = Path(data_dir)
        self.transform = transform
        self.label_columns = label_columns or CXR_FINDINGS
        
        # Load labels
        labels_path = self.data_dir / labels_file
        if labels_path.exists():
            self.df = pd.read_csv(labels_path)
            if max_samples:
                self.df = self.df.head(max_samples)
            logger.info(f"Loaded {len(self.df)} samples from {labels_path}")
        else:
            # Create empty dataframe for demo
            logger.warning(f"Labels file not found: {labels_path}")
            self.df = pd.DataFrame(columns=["image_path"] + self.label_columns)
    
    def __len__(self) -> int:
        return len(self.df)
    
    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, torch.Tensor]:
        row = self.df.iloc[idx]
        
        # Load image
        image_path = self.data_dir / "images" / row["image_path"]
        image = self._load_image(image_path)
        
        # Get labels
        labels = []
        for col in self.label_columns:
            if col in row:
                # Handle various label formats
                val = row[col]
                if pd.isna(val):
                    labels.append(0.0)
                elif val == -1:  # Uncertain -> treat as negative
                    labels.append(0.0)
                else:
                    labels.append(float(val))
            else:
                labels.append(0.0)
        
        labels = torch.tensor(labels, dtype=torch.float32)
        
        # Apply transforms
        if self.transform:
            image = self.transform(image)
        else:
            image = torch.from_numpy(image).float()
            if image.dim() == 2:
                image = image.unsqueeze(0)
        
        return image, labels
    
    def _load_image(self, image_path: Path) -> np.ndarray:
        """Load and preprocess an image"""
        if not image_path.exists():
            # Return placeholder for missing images
            logger.warning(f"Image not found: {image_path}")
            return np.zeros((224, 224), dtype=np.float32)
        
        image = Image.open(image_path).convert("L")  # Grayscale
        image_array = np.array(image, dtype=np.float32)
        
        # Normalize to [0, 1]
        image_array = image_array / 255.0
        
        return image_array


class ChestXrayWithReportsDataset(Dataset):
    """
    Dataset for chest X-ray images with associated radiology reports.
    Used for contrastive pretraining.
    
    Expected structure:
    data_dir/
        images/
            study1.png
            ...
        reports/
            study1.txt
            ...
        index.json  # {"study1": {"image": "images/study1.png", "report": "reports/study1.txt"}, ...}
    """
    
    def __init__(
        self,
        data_dir: Path,
        index_file: str = "index.json",
        image_transform: Optional[Callable] = None,
        tokenizer: Optional[Callable] = None,
        max_text_length: int = 512,
        max_samples: Optional[int] = None,
    ):
        """
        Initialize dataset.
        
        Args:
            data_dir: Root data directory
            index_file: JSON file mapping studies to images and reports
            image_transform: Transforms for images
            tokenizer: Tokenizer for text (e.g., from transformers)
            max_text_length: Maximum text sequence length
            max_samples: Maximum samples to load
        """
        self.data_dir = Path(data_dir)
        self.image_transform = image_transform
        self.tokenizer = tokenizer
        self.max_text_length = max_text_length
        
        # Load index
        index_path = self.data_dir / index_file
        if index_path.exists():
            with open(index_path) as f:
                self.index = json.load(f)
            self.study_ids = list(self.index.keys())
            if max_samples:
                self.study_ids = self.study_ids[:max_samples]
            logger.info(f"Loaded {len(self.study_ids)} studies from {index_path}")
        else:
            logger.warning(f"Index file not found: {index_path}")
            self.index = {}
            self.study_ids = []
    
    def __len__(self) -> int:
        return len(self.study_ids)
    
    def __getitem__(self, idx: int) -> Dict[str, torch.Tensor]:
        study_id = self.study_ids[idx]
        study = self.index[study_id]
        
        # Load image
        image_path = self.data_dir / study["image"]
        image = self._load_image(image_path)
        
        # Apply transforms
        if self.image_transform:
            image = self.image_transform(image)
        else:
            image = torch.from_numpy(image).float()
            if image.dim() == 2:
                image = image.unsqueeze(0)
        
        # Load and tokenize report
        report_path = self.data_dir / study["report"]
        report_text = self._load_report(report_path)
        
        if self.tokenizer:
            tokens = self.tokenizer(
                report_text,
                max_length=self.max_text_length,
                padding="max_length",
                truncation=True,
                return_tensors="pt",
            )
            input_ids = tokens["input_ids"].squeeze(0)
            attention_mask = tokens["attention_mask"].squeeze(0)
        else:
            # Placeholder
            input_ids = torch.zeros(self.max_text_length, dtype=torch.long)
            attention_mask = torch.zeros(self.max_text_length, dtype=torch.long)
        
        return {
            "image": image,
            "input_ids": input_ids,
            "attention_mask": attention_mask,
            "study_id": study_id,
        }
    
    def _load_image(self, image_path: Path) -> np.ndarray:
        """Load image"""
        if not image_path.exists():
            logger.warning(f"Image not found: {image_path}")
            return np.zeros((224, 224), dtype=np.float32)
        
        image = Image.open(image_path).convert("L")
        image_array = np.array(image, dtype=np.float32) / 255.0
        return image_array
    
    def _load_report(self, report_path: Path) -> str:
        """Load report text"""
        if not report_path.exists():
            logger.warning(f"Report not found: {report_path}")
            return "No report available."
        
        with open(report_path) as f:
            return f.read().strip()


def create_data_loaders(
    train_dir: Path,
    val_dir: Path,
    batch_size: int = 16,
    num_workers: int = 4,
    image_size: int = 224,
) -> Tuple[torch.utils.data.DataLoader, torch.utils.data.DataLoader]:
    """
    Create train and validation data loaders.
    
    Args:
        train_dir: Training data directory
        val_dir: Validation data directory
        batch_size: Batch size
        num_workers: Number of data loading workers
        image_size: Target image size
        
    Returns:
        Tuple of (train_loader, val_loader)
    """
    from app.preprocessing import get_training_transforms, get_validation_transforms
    
    # Create datasets
    train_dataset = ChestXrayDataset(
        train_dir,
        transform=get_training_transforms(image_size),
    )
    
    val_dataset = ChestXrayDataset(
        val_dir,
        transform=get_validation_transforms(image_size),
    )
    
    # Create loaders
    train_loader = torch.utils.data.DataLoader(
        train_dataset,
        batch_size=batch_size,
        shuffle=True,
        num_workers=num_workers,
        pin_memory=True,
        drop_last=True,
    )
    
    val_loader = torch.utils.data.DataLoader(
        val_dataset,
        batch_size=batch_size,
        shuffle=False,
        num_workers=num_workers,
        pin_memory=True,
    )
    
    return train_loader, val_loader
