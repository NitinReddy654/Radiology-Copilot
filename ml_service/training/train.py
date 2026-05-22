"""
Training script for Radiology Vision Transformer

Supports:
1. Multi-label classification training
2. Contrastive pretraining with text encoder
3. Mixed precision training for GTX 1650

Usage:
    python -m training.train --config config/train_config.yaml
"""

import argparse
import os
import sys
from datetime import datetime
from pathlib import Path
from typing import Dict, Optional

import torch
import torch.nn as nn
import torch.optim as optim
from loguru import logger
from torch.cuda.amp import GradScaler, autocast
from torch.utils.tensorboard import SummaryWriter
from tqdm import tqdm
import yaml

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from app.architecture import RadiologyVisionTransformer, TextEncoder
from app.data.dataset import ChestXrayDataset, create_data_loaders
from app.models import CXR_FINDINGS
from app.preprocessing import get_training_transforms, get_validation_transforms


class Trainer:
    """Trainer for RadiologyVisionTransformer"""
    
    def __init__(
        self,
        config: Dict,
        device: torch.device,
    ):
        self.config = config
        self.device = device
        
        # Initialize model
        self.model = self._build_model()
        self.model.to(device)
        
        # Optimizer
        self.optimizer = self._build_optimizer()
        
        # Scheduler
        self.scheduler = self._build_scheduler()
        
        # Loss function
        self.criterion = nn.BCEWithLogitsLoss()
        
        # Mixed precision
        self.scaler = GradScaler() if config.get("use_mixed_precision", True) else None
        
        # Metrics tracking
        self.best_val_auc = 0.0
        self.current_epoch = 0
        
        # Tensorboard
        log_dir = Path(config.get("log_dir", "logs")) / datetime.now().strftime("%Y%m%d_%H%M%S")
        self.writer = SummaryWriter(log_dir)
        
        logger.info(f"Trainer initialized on device: {device}")
        logger.info(f"Model parameters: {sum(p.numel() for p in self.model.parameters()):,}")
    
    def _build_model(self) -> nn.Module:
        """Build the model from config"""
        model_config = self.config.get("model", {})
        
        return RadiologyVisionTransformer(
            num_classes=len(CXR_FINDINGS),
            image_size=model_config.get("image_size", 224),
            patch_size=model_config.get("patch_size", 16),
            in_channels=model_config.get("in_channels", 1),
            embed_dim=model_config.get("embed_dim", 768),
            depth=model_config.get("depth", 12),
            num_heads=model_config.get("num_heads", 12),
            mlp_ratio=model_config.get("mlp_ratio", 4.0),
            dropout=model_config.get("dropout", 0.1),
        )
    
    def _build_optimizer(self) -> optim.Optimizer:
        """Build optimizer from config"""
        opt_config = self.config.get("optimizer", {})
        
        optimizer_type = opt_config.get("type", "AdamW")
        lr = opt_config.get("lr", 1e-4)
        weight_decay = opt_config.get("weight_decay", 0.01)
        
        if optimizer_type == "AdamW":
            return optim.AdamW(
                self.model.parameters(),
                lr=lr,
                weight_decay=weight_decay,
                betas=(0.9, 0.999),
            )
        elif optimizer_type == "Adam":
            return optim.Adam(
                self.model.parameters(),
                lr=lr,
                weight_decay=weight_decay,
            )
        else:
            raise ValueError(f"Unknown optimizer: {optimizer_type}")
    
    def _build_scheduler(self) -> Optional[optim.lr_scheduler._LRScheduler]:
        """Build learning rate scheduler"""
        sched_config = self.config.get("scheduler", {})
        
        scheduler_type = sched_config.get("type", "CosineAnnealingLR")
        
        if scheduler_type == "CosineAnnealingLR":
            return optim.lr_scheduler.CosineAnnealingLR(
                self.optimizer,
                T_max=self.config.get("epochs", 100),
                eta_min=sched_config.get("min_lr", 1e-6),
            )
        elif scheduler_type == "StepLR":
            return optim.lr_scheduler.StepLR(
                self.optimizer,
                step_size=sched_config.get("step_size", 30),
                gamma=sched_config.get("gamma", 0.1),
            )
        elif scheduler_type == "none":
            return None
        else:
            return None
    
    def train_epoch(self, train_loader) -> Dict:
        """Train for one epoch"""
        self.model.train()
        
        total_loss = 0.0
        num_batches = 0
        
        pbar = tqdm(train_loader, desc=f"Epoch {self.current_epoch}")
        
        for batch_idx, (images, labels) in enumerate(pbar):
            images = images.to(self.device)
            labels = labels.to(self.device)
            
            self.optimizer.zero_grad()
            
            # Forward pass with mixed precision
            if self.scaler:
                with autocast():
                    logits, _ = self.model(images)
                    loss = self.criterion(logits, labels)
                
                # Backward pass
                self.scaler.scale(loss).backward()
                self.scaler.step(self.optimizer)
                self.scaler.update()
            else:
                logits, _ = self.model(images)
                loss = self.criterion(logits, labels)
                loss.backward()
                self.optimizer.step()
            
            total_loss += loss.item()
            num_batches += 1
            
            pbar.set_postfix({"loss": loss.item()})
        
        avg_loss = total_loss / num_batches
        
        return {"loss": avg_loss}
    
    @torch.no_grad()
    def validate(self, val_loader) -> Dict:
        """Validate the model"""
        self.model.eval()
        
        total_loss = 0.0
        all_probs = []
        all_labels = []
        
        for images, labels in tqdm(val_loader, desc="Validating"):
            images = images.to(self.device)
            labels = labels.to(self.device)
            
            if self.scaler:
                with autocast():
                    logits, _ = self.model(images)
                    loss = self.criterion(logits, labels)
            else:
                logits, _ = self.model(images)
                loss = self.criterion(logits, labels)
            
            total_loss += loss.item()
            
            probs = torch.sigmoid(logits)
            all_probs.append(probs.cpu())
            all_labels.append(labels.cpu())
        
        # Concatenate all predictions
        all_probs = torch.cat(all_probs, dim=0).numpy()
        all_labels = torch.cat(all_labels, dim=0).numpy()
        
        # Calculate metrics
        avg_loss = total_loss / len(val_loader)
        
        # Calculate per-class AUC
        from sklearn.metrics import roc_auc_score
        
        aucs = []
        for i, finding in enumerate(CXR_FINDINGS):
            try:
                auc = roc_auc_score(all_labels[:, i], all_probs[:, i])
                aucs.append(auc)
            except ValueError:
                # All same class
                aucs.append(0.5)
        
        mean_auc = sum(aucs) / len(aucs)
        
        return {
            "loss": avg_loss,
            "mean_auc": mean_auc,
            "per_class_auc": dict(zip(CXR_FINDINGS, aucs)),
        }
    
    def save_checkpoint(self, path: Path, is_best: bool = False):
        """Save model checkpoint"""
        checkpoint = {
            "epoch": self.current_epoch,
            "model_state_dict": self.model.state_dict(),
            "optimizer_state_dict": self.optimizer.state_dict(),
            "best_val_auc": self.best_val_auc,
            "config": self.config,
        }
        
        if self.scheduler:
            checkpoint["scheduler_state_dict"] = self.scheduler.state_dict()
        
        torch.save(checkpoint, path)
        logger.info(f"Saved checkpoint to {path}")
        
        if is_best:
            best_path = path.parent / "best_model.pt"
            torch.save(checkpoint, best_path)
            logger.info(f"Saved best model to {best_path}")
    
    def load_checkpoint(self, path: Path):
        """Load model checkpoint"""
        checkpoint = torch.load(path, map_location=self.device)
        
        self.model.load_state_dict(checkpoint["model_state_dict"])
        self.optimizer.load_state_dict(checkpoint["optimizer_state_dict"])
        self.current_epoch = checkpoint.get("epoch", 0)
        self.best_val_auc = checkpoint.get("best_val_auc", 0.0)
        
        if self.scheduler and "scheduler_state_dict" in checkpoint:
            self.scheduler.load_state_dict(checkpoint["scheduler_state_dict"])
        
        logger.info(f"Loaded checkpoint from {path} (epoch {self.current_epoch})")
    
    def train(self, train_loader, val_loader, num_epochs: int):
        """Full training loop"""
        save_dir = Path(self.config.get("save_dir", "checkpoints"))
        save_dir.mkdir(parents=True, exist_ok=True)
        
        for epoch in range(self.current_epoch, num_epochs):
            self.current_epoch = epoch + 1
            
            # Train
            train_metrics = self.train_epoch(train_loader)
            
            # Validate
            val_metrics = self.validate(val_loader)
            
            # Update scheduler
            if self.scheduler:
                self.scheduler.step()
            
            # Log metrics
            lr = self.optimizer.param_groups[0]["lr"]
            logger.info(
                f"Epoch {self.current_epoch}: "
                f"train_loss={train_metrics['loss']:.4f}, "
                f"val_loss={val_metrics['loss']:.4f}, "
                f"val_auc={val_metrics['mean_auc']:.4f}, "
                f"lr={lr:.2e}"
            )
            
            # Tensorboard
            self.writer.add_scalar("train/loss", train_metrics["loss"], epoch)
            self.writer.add_scalar("val/loss", val_metrics["loss"], epoch)
            self.writer.add_scalar("val/mean_auc", val_metrics["mean_auc"], epoch)
            self.writer.add_scalar("learning_rate", lr, epoch)
            
            # Save checkpoint
            is_best = val_metrics["mean_auc"] > self.best_val_auc
            if is_best:
                self.best_val_auc = val_metrics["mean_auc"]
            
            checkpoint_path = save_dir / f"checkpoint_epoch_{self.current_epoch}.pt"
            self.save_checkpoint(checkpoint_path, is_best)
        
        self.writer.close()
        logger.info(f"Training complete. Best validation AUC: {self.best_val_auc:.4f}")


def main():
    parser = argparse.ArgumentParser(description="Train RadiologyVisionTransformer")
    parser.add_argument("--config", type=str, default="config/train_config.yaml",
                       help="Path to config file")
    parser.add_argument("--resume", type=str, default=None,
                       help="Path to checkpoint to resume from")
    args = parser.parse_args()
    
    # Load config
    config_path = Path(args.config)
    if config_path.exists():
        with open(config_path) as f:
            config = yaml.safe_load(f)
    else:
        # Default config
        config = {
            "data": {
                "train_dir": "data/train",
                "val_dir": "data/val",
                "batch_size": 8,
                "num_workers": 2,
            },
            "model": {
                "image_size": 224,
                "patch_size": 16,
                "embed_dim": 768,
                "depth": 12,
                "num_heads": 12,
                "dropout": 0.1,
            },
            "optimizer": {
                "type": "AdamW",
                "lr": 1e-4,
                "weight_decay": 0.01,
            },
            "scheduler": {
                "type": "CosineAnnealingLR",
                "min_lr": 1e-6,
            },
            "epochs": 100,
            "use_mixed_precision": True,
            "save_dir": "checkpoints",
            "log_dir": "logs",
        }
        logger.warning(f"Config not found at {config_path}, using defaults")
    
    # Set device
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    logger.info(f"Using device: {device}")
    
    if device.type == "cuda":
        logger.info(f"GPU: {torch.cuda.get_device_name(0)}")
        logger.info(f"VRAM: {torch.cuda.get_device_properties(0).total_memory / 1e9:.2f} GB")
    
    # Create data loaders
    data_config = config.get("data", {})
    train_dir = Path(data_config.get("train_dir", "data/train"))
    val_dir = Path(data_config.get("val_dir", "data/val"))
    
    if not train_dir.exists():
        logger.error(f"Training data directory not found: {train_dir}")
        logger.info("Creating dummy data for demo...")
        train_dir.mkdir(parents=True, exist_ok=True)
        val_dir.mkdir(parents=True, exist_ok=True)
        (train_dir / "images").mkdir(exist_ok=True)
        (val_dir / "images").mkdir(exist_ok=True)
        # Create dummy labels file
        import pandas as pd
        dummy_df = pd.DataFrame(columns=["image_path"] + CXR_FINDINGS)
        dummy_df.to_csv(train_dir / "labels.csv", index=False)
        dummy_df.to_csv(val_dir / "labels.csv", index=False)
    
    train_loader, val_loader = create_data_loaders(
        train_dir,
        val_dir,
        batch_size=data_config.get("batch_size", 8),
        num_workers=data_config.get("num_workers", 2),
        image_size=config.get("model", {}).get("image_size", 224),
    )
    
    # Create trainer
    trainer = Trainer(config, device)
    
    # Resume from checkpoint
    if args.resume:
        trainer.load_checkpoint(Path(args.resume))
    
    # Train
    trainer.train(train_loader, val_loader, config.get("epochs", 100))


if __name__ == "__main__":
    main()
