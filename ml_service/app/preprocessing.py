"""
Image preprocessing utilities for medical imaging
"""

from pathlib import Path
from typing import Union

import numpy as np
import torch
from monai.transforms import (
    Compose,
    EnsureChannelFirst,
    LoadImage,
    NormalizeIntensity,
    Resize,
    ScaleIntensity,
    ToTensor,
)
from PIL import Image
from loguru import logger

try:
    import pydicom
    PYDICOM_AVAILABLE = True
except ImportError:
    PYDICOM_AVAILABLE = False
    logger.warning("pydicom not available - DICOM loading will be limited")


def load_dicom(file_path: Union[str, Path]) -> np.ndarray:
    """
    Load a DICOM file and return pixel array with proper windowing.
    
    Args:
        file_path: Path to DICOM file
        
    Returns:
        Preprocessed pixel array as numpy array
    """
    if not PYDICOM_AVAILABLE:
        raise ImportError("pydicom is required for DICOM loading")
    
    file_path = Path(file_path)
    
    # Read DICOM
    dcm = pydicom.dcmread(str(file_path))
    
    # Get pixel array
    pixel_array = dcm.pixel_array.astype(np.float32)
    
    # Apply rescale slope and intercept if present
    if hasattr(dcm, "RescaleSlope") and hasattr(dcm, "RescaleIntercept"):
        pixel_array = pixel_array * dcm.RescaleSlope + dcm.RescaleIntercept
    
    # Apply windowing for chest X-ray
    # Default to lung window if not specified
    window_center = getattr(dcm, "WindowCenter", 40)
    window_width = getattr(dcm, "WindowWidth", 400)
    
    # Handle list values
    if isinstance(window_center, pydicom.multival.MultiValue):
        window_center = window_center[0]
    if isinstance(window_width, pydicom.multival.MultiValue):
        window_width = window_width[0]
    
    # Apply window
    lower = window_center - window_width / 2
    upper = window_center + window_width / 2
    pixel_array = np.clip(pixel_array, lower, upper)
    
    # Normalize to 0-255
    pixel_array = ((pixel_array - lower) / (upper - lower) * 255).astype(np.uint8)
    
    # Handle photometric interpretation
    if hasattr(dcm, "PhotometricInterpretation"):
        if dcm.PhotometricInterpretation == "MONOCHROME1":
            # Invert - MONOCHROME1 means higher values are darker
            pixel_array = 255 - pixel_array
    
    return pixel_array


def preprocess_image(
    image_array: np.ndarray,
    target_size: int = 224,
    normalize: bool = True,
) -> torch.Tensor:
    """
    Preprocess an image array for model input.
    
    Args:
        image_array: Input image as numpy array (H, W) or (H, W, C)
        target_size: Target size for resizing
        normalize: Whether to normalize pixel values
        
    Returns:
        Preprocessed tensor ready for model input
    """
    # Ensure 2D for grayscale
    if image_array.ndim == 3:
        if image_array.shape[-1] == 3:
            # Convert RGB to grayscale
            image_array = np.mean(image_array, axis=-1).astype(np.float32)
        elif image_array.shape[-1] == 1:
            image_array = image_array.squeeze(-1)
    
    # Convert to float32
    image_array = image_array.astype(np.float32)
    
    # Add channel dimension (1, H, W)
    image_array = np.expand_dims(image_array, axis=0)
    
    # Create MONAI transform pipeline
    transforms = Compose([
        Resize(spatial_size=(target_size, target_size), mode="bilinear"),
        ScaleIntensity(minv=0.0, maxv=1.0),
        NormalizeIntensity(nonzero=True),
        ToTensor(),
    ])
    
    # Apply transforms
    tensor = transforms(image_array)
    
    return tensor


def get_training_transforms(image_size: int = 224):
    """
    Get MONAI transforms for training with augmentation.
    
    Args:
        image_size: Target image size
        
    Returns:
        MONAI Compose transform
    """
    from monai.transforms import (
        RandAffine,
        RandGaussianNoise,
        RandGaussianSmooth,
        RandFlip,
        RandRotate,
    )
    
    return Compose([
        EnsureChannelFirst(channel_dim="no_channel"),
        Resize(spatial_size=(image_size, image_size)),
        RandFlip(prob=0.5, spatial_axis=1),  # Horizontal flip
        RandRotate(prob=0.5, range_x=0.1),
        RandAffine(
            prob=0.5,
            rotate_range=(0.1, 0.1),
            scale_range=(0.1, 0.1),
            translate_range=(0.1, 0.1),
            mode="bilinear",
        ),
        RandGaussianNoise(prob=0.2, mean=0.0, std=0.1),
        RandGaussianSmooth(prob=0.2, sigma_x=(0.5, 1.0)),
        ScaleIntensity(minv=0.0, maxv=1.0),
        NormalizeIntensity(nonzero=True),
        ToTensor(),
    ])


def get_validation_transforms(image_size: int = 224):
    """
    Get MONAI transforms for validation (no augmentation).
    
    Args:
        image_size: Target image size
        
    Returns:
        MONAI Compose transform
    """
    return Compose([
        EnsureChannelFirst(channel_dim="no_channel"),
        Resize(spatial_size=(image_size, image_size)),
        ScaleIntensity(minv=0.0, maxv=1.0),
        NormalizeIntensity(nonzero=True),
        ToTensor(),
    ])
