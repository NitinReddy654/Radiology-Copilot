"""
Inference service for running model predictions
"""

import asyncio
from pathlib import Path
from typing import Optional
import time
import uuid

import numpy as np
import torch
from loguru import logger
from PIL import Image

from app.config import settings
from app.models import Finding, InferenceResult, SaliencyMapInfo, CXR_FINDINGS
from app.preprocessing import preprocess_image, load_dicom
from app.report_generator import generate_report


class InferenceService:
    """Service for running model inference"""
    
    def __init__(self):
        self.model = None
        self.device = None
        self.is_loaded = False
        self.temperature = 1.5  # For uncertainty calibration
    
    async def initialize(self):
        """Initialize the model and move to GPU"""
        try:
            # Set device
            if settings.device == "cuda" and torch.cuda.is_available():
                self.device = torch.device("cuda")
                logger.info(f"Using GPU: {torch.cuda.get_device_name(0)}")
            else:
                self.device = torch.device("cpu")
                logger.info("Using CPU")
            
            # Try to load model checkpoint
            checkpoint_path = settings.checkpoint_path
            if checkpoint_path.exists():
                logger.info(f"Loading model from {checkpoint_path}")
                self.model = self._load_model(checkpoint_path)
                self.model.to(self.device)
                self.model.eval()
                self.is_loaded = True
                logger.info("Model loaded successfully")
            else:
                logger.warning(f"Model checkpoint not found at {checkpoint_path}")
                logger.info("Running in demo mode with synthetic predictions")
                self.is_loaded = False
                
        except Exception as e:
            logger.error(f"Failed to initialize model: {e}")
            raise
    
    def _load_model(self, checkpoint_path: Path):
        """Load model from checkpoint"""
        from app.architecture import RadiologyVisionTransformer
        
        model = RadiologyVisionTransformer(
            num_classes=len(CXR_FINDINGS),
            image_size=settings.image_size,
        )
        
        checkpoint = torch.load(checkpoint_path, map_location=self.device)
        if "model_state_dict" in checkpoint:
            model.load_state_dict(checkpoint["model_state_dict"])
        else:
            model.load_state_dict(checkpoint)
        
        return model
    
    async def infer(self, image_path: Path) -> InferenceResult:
        """Run inference on an image"""
        logger.info(f"Running inference on {image_path}")
        
        # Load and preprocess image
        image_tensor = await self._load_and_preprocess(image_path)
        
        if self.is_loaded and self.model is not None:
            # Real inference
            findings, features = await self._run_model(image_tensor)
        else:
            # Demo mode - generate synthetic results
            findings = self._generate_demo_findings()
            features = None
        
        # Generate saliency maps (for top positive findings)
        saliency_maps = await self._generate_saliency_maps(
            image_path, image_tensor, findings
        )
        
        # Generate report
        report_text = generate_report(findings)
        
        return InferenceResult(
            findings=findings,
            report_text=report_text,
            saliency_maps=saliency_maps,
        )
    
    async def _load_and_preprocess(self, image_path: Path) -> torch.Tensor:
        """Load and preprocess an image"""
        # Run in thread pool to avoid blocking
        loop = asyncio.get_event_loop()
        
        ext = image_path.suffix.lower()
        
        if ext in [".dcm", ".dicom"]:
            # Load DICOM
            image_array = await loop.run_in_executor(None, load_dicom, image_path)
        else:
            # Load regular image
            image = await loop.run_in_executor(None, Image.open, image_path)
            image_array = np.array(image.convert("L"))  # Convert to grayscale
        
        # Preprocess
        image_tensor = preprocess_image(image_array, settings.image_size)
        
        return image_tensor
    
    async def _run_model(self, image_tensor: torch.Tensor) -> tuple:
        """Run the model on preprocessed input"""
        loop = asyncio.get_event_loop()
        
        def _inference():
            with torch.no_grad():
                if settings.use_mixed_precision:
                    with torch.amp.autocast(device_type="cuda"):
                        return self._forward_pass(image_tensor)
                else:
                    return self._forward_pass(image_tensor)
        
        return await loop.run_in_executor(None, _inference)
    
    def _forward_pass(self, image_tensor: torch.Tensor) -> tuple:
        """Perform forward pass through the model"""
        # Move to device
        x = image_tensor.unsqueeze(0).to(self.device)
        
        # Forward pass
        logits, features = self.model(x)
        
        # Apply temperature scaling for calibration
        calibrated_logits = logits / self.temperature
        probs = torch.sigmoid(calibrated_logits).cpu().numpy()[0]
        
        # Calculate uncertainty bounds (simplified - using entropy-based)
        findings = []
        for i, (label, prob) in enumerate(zip(CXR_FINDINGS, probs)):
            # Simple uncertainty estimate based on distance from 0.5
            uncertainty_range = 0.1 + 0.2 * (1 - abs(prob - 0.5) * 2)
            
            findings.append(Finding(
                label=label,
                probability=float(prob),
                uncertainty_low=float(max(0, prob - uncertainty_range)),
                uncertainty_high=float(min(1, prob + uncertainty_range)),
            ))
        
        return findings, features
    
    def _generate_demo_findings(self) -> list[Finding]:
        """Generate synthetic findings for demo mode"""
        import random
        
        findings = []
        for label in CXR_FINDINGS:
            # Generate random probability with some realistic distribution
            if random.random() < 0.3:  # 30% chance of positive
                prob = random.uniform(0.5, 0.95)
            else:
                prob = random.uniform(0.05, 0.4)
            
            # Uncertainty range
            uncertainty_range = 0.1 + 0.1 * random.random()
            
            findings.append(Finding(
                label=label,
                probability=round(prob, 4),
                uncertainty_low=round(max(0, prob - uncertainty_range), 4),
                uncertainty_high=round(min(1, prob + uncertainty_range), 4),
            ))
        
        return findings
    
    async def _generate_saliency_maps(
        self, 
        image_path: Path, 
        image_tensor: torch.Tensor,
        findings: list[Finding]
    ) -> list[SaliencyMapInfo]:
        """Generate Grad-CAM saliency maps for positive findings"""
        saliency_maps = []
        
        # Get top positive findings
        positive_findings = [f for f in findings if f.probability >= settings.confidence_threshold]
        top_findings = sorted(positive_findings, key=lambda x: x.probability, reverse=True)[:3]
        
        if not top_findings:
            return saliency_maps
        
        # Generate saliency for each
        for finding in top_findings:
            try:
                saliency_path = await self._generate_single_saliency(
                    image_path, image_tensor, finding.label
                )
                if saliency_path:
                    # Make path relative for response
                    rel_path = str(saliency_path.relative_to(settings.storage_path.parent))
                    saliency_maps.append(SaliencyMapInfo(
                        label=finding.label,
                        path=rel_path,
                    ))
            except Exception as e:
                logger.warning(f"Failed to generate saliency for {finding.label}: {e}")
        
        return saliency_maps
    
    async def _generate_single_saliency(
        self,
        image_path: Path,
        image_tensor: torch.Tensor,
        finding_label: str
    ) -> Optional[Path]:
        """Generate a single saliency map using Grad-CAM"""
        from app.grad_cam import GradCAM
        
        if not self.is_loaded or self.model is None:
            # Demo mode - create a placeholder heatmap
            return await self._generate_demo_saliency(image_path, finding_label)
        
        loop = asyncio.get_event_loop()
        
        def _generate():
            # Get class index
            class_idx = CXR_FINDINGS.index(finding_label)
            
            # Create GradCAM
            grad_cam = GradCAM(self.model, target_layer="encoder.blocks[-1]")
            
            # Generate heatmap
            x = image_tensor.unsqueeze(0).to(self.device)
            heatmap = grad_cam.generate(x, class_idx)
            
            return heatmap
        
        try:
            heatmap = await loop.run_in_executor(None, _generate)
            
            # Save heatmap
            output_path = await self._save_saliency_map(image_path, heatmap, finding_label)
            return output_path
            
        except Exception as e:
            logger.error(f"GradCAM generation failed: {e}")
            return None
    
    async def _generate_demo_saliency(
        self, image_path: Path, finding_label: str
    ) -> Optional[Path]:
        """Generate a demo saliency map (random gaussian blob)"""
        import cv2
        
        try:
            # Load original image
            if image_path.suffix.lower() in [".dcm", ".dicom"]:
                img = load_dicom(image_path)
            else:
                img = np.array(Image.open(image_path).convert("L"))
            
            # Create synthetic heatmap (gaussian blob)
            h, w = img.shape[:2]
            y, x = np.mgrid[0:h, 0:w]
            
            # Random center
            cy, cx = h // 2 + np.random.randint(-h//4, h//4), w // 2 + np.random.randint(-w//4, w//4)
            sigma = min(h, w) // 4
            
            heatmap = np.exp(-((x - cx)**2 + (y - cy)**2) / (2 * sigma**2))
            heatmap = (heatmap * 255).astype(np.uint8)
            
            # Colorize heatmap
            heatmap_colored = cv2.applyColorMap(heatmap, cv2.COLORMAP_JET)
            
            # Blend with original
            img_colored = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
            img_resized = cv2.resize(img_colored, (heatmap_colored.shape[1], heatmap_colored.shape[0]))
            blended = cv2.addWeighted(img_resized, 0.5, heatmap_colored, 0.5, 0)
            
            # Save
            output_dir = settings.saliency_output_path
            output_dir.mkdir(parents=True, exist_ok=True)
            
            output_name = f"{image_path.stem}_{finding_label}_{uuid.uuid4().hex[:8]}.png"
            output_path = output_dir / output_name
            
            cv2.imwrite(str(output_path), blended)
            
            return output_path
            
        except Exception as e:
            logger.error(f"Demo saliency generation failed: {e}")
            return None
    
    async def _save_saliency_map(
        self, image_path: Path, heatmap: np.ndarray, finding_label: str
    ) -> Path:
        """Save saliency heatmap overlaid on original image"""
        import cv2
        
        loop = asyncio.get_event_loop()
        
        def _save():
            # Load original image
            if image_path.suffix.lower() in [".dcm", ".dicom"]:
                img = load_dicom(image_path)
            else:
                img = np.array(Image.open(image_path).convert("L"))
            
            # Resize heatmap to match image
            heatmap_resized = cv2.resize(heatmap, (img.shape[1], img.shape[0]))
            
            # Colorize heatmap
            heatmap_colored = cv2.applyColorMap(
                (heatmap_resized * 255).astype(np.uint8), 
                cv2.COLORMAP_JET
            )
            
            # Convert grayscale to BGR
            img_colored = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
            
            # Blend
            blended = cv2.addWeighted(img_colored, 0.5, heatmap_colored, 0.5, 0)
            
            # Save
            output_dir = settings.saliency_output_path
            output_dir.mkdir(parents=True, exist_ok=True)
            
            output_name = f"{image_path.stem}_{finding_label}_{uuid.uuid4().hex[:8]}.png"
            output_path = output_dir / output_name
            
            cv2.imwrite(str(output_path), blended)
            
            return output_path
        
        return await loop.run_in_executor(None, _save)
    
    def cleanup(self):
        """Cleanup resources"""
        if self.model is not None:
            del self.model
            self.model = None
        
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
        
        self.is_loaded = False
        logger.info("Inference service cleaned up")
