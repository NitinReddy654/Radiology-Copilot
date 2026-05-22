"""
Contrastive pretraining script for image-text pairs

Trains the vision and text encoders using CLIP-style contrastive learning
on chest X-ray images paired with their radiology reports.
"""

import argparse
import sys
from datetime import datetime
from pathlib import Path
from typing import Dict

import torch
import torch.nn as nn
import torch.nn.functional as F
import torch.optim as optim
from loguru import logger
from torch.cuda.amp import GradScaler, autocast
from torch.utils.tensorboard import SummaryWriter
from tqdm import tqdm
import yaml

sys.path.insert(0, str(Path(__file__).parent.parent))

from app.architecture import RadiologyVisionTransformer, TextEncoder
from app.data.dataset import ChestXrayWithReportsDataset
from app.preprocessing import get_training_transforms


class ContrastiveLoss(nn.Module):
    """
    CLIP-style contrastive loss.
    
    Maximizes similarity between matching image-text pairs
    and minimizes similarity for non-matching pairs.
    """
    
    def __init__(self, temperature: float = 0.07):
        super().__init__()
        self.temperature = temperature
        self.log_temperature = nn.Parameter(torch.log(torch.tensor(temperature)))
    
    def forward(
        self,
        image_features: torch.Tensor,
        text_features: torch.Tensor,
    ) -> torch.Tensor:
        """
        Compute contrastive loss.
        
        Args:
            image_features: Normalized image embeddings (B, D)
            text_features: Normalized text embeddings (B, D)
            
        Returns:
            Symmetric contrastive loss
        """
        # Temperature
        temperature = self.log_temperature.exp()
        
        # Similarity matrix
        logits = image_features @ text_features.T / temperature
        
        # Labels: diagonal is positive pairs
        batch_size = image_features.shape[0]
        labels = torch.arange(batch_size, device=logits.device)
        
        # Cross entropy loss in both directions
        loss_i2t = F.cross_entropy(logits, labels)
        loss_t2i = F.cross_entropy(logits.T, labels)
        
        return (loss_i2t + loss_t2i) / 2


class ContrastiveTrainer:
    """Trainer for contrastive pretraining"""
    
    def __init__(
        self,
        config: Dict,
        device: torch.device,
    ):
        self.config = config
        self.device = device
        
        # Build models
        model_config = config.get("model", {})
        
        self.vision_encoder = RadiologyVisionTransformer(
            num_classes=14,  # Will use projection head, not classifier
            image_size=model_config.get("image_size", 224),
            embed_dim=model_config.get("embed_dim", 768),
            depth=model_config.get("depth", 12),
            projection_dim=model_config.get("projection_dim", 256),
        )
        self.vision_encoder.to(device)
        
        self.text_encoder = TextEncoder(
            model_name=model_config.get("text_encoder", "emilyalsentzer/Bio_ClinicalBERT"),
            projection_dim=model_config.get("projection_dim", 256),
            freeze_bert=model_config.get("freeze_bert", False),
        )
        self.text_encoder.to(device)
        
        # Contrastive loss
        self.criterion = ContrastiveLoss(
            temperature=config.get("temperature", 0.07)
        )
        self.criterion.to(device)
        
        # Optimizers
        opt_config = config.get("optimizer", {})
        
        self.optimizer = optim.AdamW(
            list(self.vision_encoder.parameters()) +
            list(self.text_encoder.parameters()) +
            list(self.criterion.parameters()),
            lr=opt_config.get("lr", 1e-4),
            weight_decay=opt_config.get("weight_decay", 0.01),
        )
        
        # Mixed precision
        self.scaler = GradScaler() if config.get("use_mixed_precision", True) else None
        
        # Scheduler
        self.scheduler = optim.lr_scheduler.CosineAnnealingLR(
            self.optimizer,
            T_max=config.get("epochs", 100),
        )
        
        # Tracking
        self.current_epoch = 0
        self.best_loss = float("inf")
        
        # Logging
        log_dir = Path(config.get("log_dir", "logs")) / f"contrastive_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
        self.writer = SummaryWriter(log_dir)
        
        logger.info("ContrastiveTrainer initialized")
        logger.info(f"Vision encoder params: {sum(p.numel() for p in self.vision_encoder.parameters()):,}")
        logger.info(f"Text encoder params: {sum(p.numel() for p in self.text_encoder.parameters()):,}")
    
    def train_epoch(self, train_loader) -> Dict:
        """Train for one epoch"""
        self.vision_encoder.train()
        self.text_encoder.train()
        
        total_loss = 0.0
        num_batches = 0
        
        pbar = tqdm(train_loader, desc=f"Epoch {self.current_epoch}")
        
        for batch in pbar:
            images = batch["image"].to(self.device)
            input_ids = batch["input_ids"].to(self.device)
            attention_mask = batch["attention_mask"].to(self.device)
            
            self.optimizer.zero_grad()
            
            if self.scaler:
                with autocast(device_type="cuda"):
                    # Get features
                    _, image_features = self.vision_encoder(images, return_projection=True)
                    text_features = self.text_encoder(input_ids, attention_mask)
                    
                    # Contrastive loss
                    loss = self.criterion(image_features, text_features)
                
                self.scaler.scale(loss).backward()
                self.scaler.step(self.optimizer)
                self.scaler.update()
            else:
                _, image_features = self.vision_encoder(images, return_projection=True)
                text_features = self.text_encoder(input_ids, attention_mask)
                loss = self.criterion(image_features, text_features)
                loss.backward()
                self.optimizer.step()
            
            total_loss += loss.item()
            num_batches += 1
            
            pbar.set_postfix({"loss": loss.item()})
        
        return {"loss": total_loss / num_batches}
    
    @torch.no_grad()
    def validate(self, val_loader) -> Dict:
        """Validate the model"""
        self.vision_encoder.eval()
        self.text_encoder.eval()
        
        total_loss = 0.0
        
        for batch in tqdm(val_loader, desc="Validating"):
            images = batch["image"].to(self.device)
            input_ids = batch["input_ids"].to(self.device)
            attention_mask = batch["attention_mask"].to(self.device)
            
            if self.scaler:
                with autocast(device_type="cuda"):
                    _, image_features = self.vision_encoder(images, return_projection=True)
                    text_features = self.text_encoder(input_ids, attention_mask)
                    loss = self.criterion(image_features, text_features)
            else:
                _, image_features = self.vision_encoder(images, return_projection=True)
                text_features = self.text_encoder(input_ids, attention_mask)
                loss = self.criterion(image_features, text_features)
            
            total_loss += loss.item()
        
        return {"loss": total_loss / len(val_loader)}
    
    def save_checkpoint(self, path: Path, is_best: bool = False):
        """Save checkpoint"""
        checkpoint = {
            "epoch": self.current_epoch,
            "vision_encoder_state_dict": self.vision_encoder.state_dict(),
            "text_encoder_state_dict": self.text_encoder.state_dict(),
            "optimizer_state_dict": self.optimizer.state_dict(),
            "best_loss": self.best_loss,
            "config": self.config,
        }
        
        torch.save(checkpoint, path)
        
        if is_best:
            best_path = path.parent / "best_contrastive_model.pt"
            torch.save(checkpoint, best_path)
    
    def train(self, train_loader, val_loader, num_epochs: int):
        """Full training loop"""
        save_dir = Path(self.config.get("save_dir", "checkpoints"))
        save_dir.mkdir(parents=True, exist_ok=True)
        
        for epoch in range(num_epochs):
            self.current_epoch = epoch + 1
            
            train_metrics = self.train_epoch(train_loader)
            val_metrics = self.validate(val_loader)
            
            self.scheduler.step()
            
            lr = self.optimizer.param_groups[0]["lr"]
            temp = self.criterion.log_temperature.exp().item()
            
            logger.info(
                f"Epoch {self.current_epoch}: "
                f"train_loss={train_metrics['loss']:.4f}, "
                f"val_loss={val_metrics['loss']:.4f}, "
                f"temp={temp:.4f}, lr={lr:.2e}"
            )
            
            self.writer.add_scalar("train/loss", train_metrics["loss"], epoch)
            self.writer.add_scalar("val/loss", val_metrics["loss"], epoch)
            self.writer.add_scalar("temperature", temp, epoch)
            
            is_best = val_metrics["loss"] < self.best_loss
            if is_best:
                self.best_loss = val_metrics["loss"]
            
            self.save_checkpoint(
                save_dir / f"contrastive_epoch_{self.current_epoch}.pt",
                is_best
            )
        
        self.writer.close()


def main():
    parser = argparse.ArgumentParser(description="Contrastive pretraining")
    parser.add_argument("--config", type=str, default="config/contrastive_config.yaml")
    args = parser.parse_args()
    
    # Load config
    config_path = Path(args.config)
    if config_path.exists():
        with open(config_path) as f:
            config = yaml.safe_load(f)
    else:
        config = {
            "data": {
                "train_dir": "data/train",
                "val_dir": "data/val",
                "batch_size": 8,
            },
            "model": {
                "image_size": 224,
                "embed_dim": 768,
                "projection_dim": 256,
                "text_encoder": "emilyalsentzer/Bio_ClinicalBERT",
            },
            "optimizer": {"lr": 1e-4},
            "temperature": 0.07,
            "epochs": 50,
            "use_mixed_precision": True,
        }
    
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    
    # This would require real data with reports
    logger.warning("Contrastive training requires paired image-report data")
    logger.info("See app/data/dataset.py for expected data format")


if __name__ == "__main__":
    main()
