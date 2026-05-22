"""
Configuration settings for the ML service
"""

from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment"""

    # Server
    host: str = "0.0.0.0"
    port: int = 8000
    workers: int = 1
    allowed_origins: str = "http://localhost:3000"

    # Environment
    environment: Literal["development", "staging", "production"] = "development"
    debug: bool = True

    # Model
    model_path: Path = Path("./models")
    model_name: str = "radiology_vit_v1"
    model_version: str = "1.0.0"
    checkpoint_path: Path = Path("./models/radiology_vit_v1.pt")

    # GPU
    device: str = "cuda"
    cuda_visible_devices: str = "0"
    use_mixed_precision: bool = True

    # Inference
    batch_size: int = 1
    image_size: int = 224
    num_workers: int = 2
    confidence_threshold: float = 0.5

    # Storage
    storage_path: Path = Path("../storage")
    saliency_output_path: Path = Path("../storage/saliency")

    # Logging
    log_level: str = "DEBUG"
    log_format: str = "json"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        case_sensitive = False


settings = Settings()

# Ensure directories exist
settings.model_path.mkdir(parents=True, exist_ok=True)
settings.storage_path.mkdir(parents=True, exist_ok=True)
settings.saliency_output_path.mkdir(parents=True, exist_ok=True)
