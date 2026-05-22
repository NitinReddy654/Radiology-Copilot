"""
Tests for ML service components
"""

import numpy as np
import pytest
import torch

from app.architecture import RadiologyVisionTransformer, VisionTransformerEncoder
from app.models import CXR_FINDINGS, Finding


class TestVisionTransformer:
    """Tests for Vision Transformer architecture"""
    
    def test_encoder_forward(self):
        """Test encoder forward pass"""
        encoder = VisionTransformerEncoder(
            image_size=224,
            patch_size=16,
            embed_dim=768,
            depth=2,  # Shallow for testing
        )
        
        x = torch.randn(2, 1, 224, 224)
        cls_features, patch_features = encoder(x)
        
        assert cls_features.shape == (2, 768)
        assert patch_features.shape == (2, 196, 768)  # 14x14 patches
    
    def test_model_forward(self):
        """Test full model forward pass"""
        model = RadiologyVisionTransformer(
            num_classes=14,
            image_size=224,
            depth=2,  # Shallow for testing
        )
        
        x = torch.randn(2, 1, 224, 224)
        logits, features = model(x)
        
        assert logits.shape == (2, 14)
        assert features.shape == (2, 768)
    
    def test_model_with_projection(self):
        """Test model with projection head"""
        model = RadiologyVisionTransformer(
            num_classes=14,
            image_size=224,
            depth=2,
            projection_dim=256,
        )
        
        x = torch.randn(2, 1, 224, 224)
        logits, features = model(x, return_projection=True)
        
        assert logits.shape == (2, 14)
        assert features.shape == (2, 256)
        
        # Check normalization
        norms = torch.norm(features, dim=1)
        assert torch.allclose(norms, torch.ones_like(norms), atol=1e-5)


class TestPreprocessing:
    """Tests for image preprocessing"""
    
    def test_preprocess_image(self):
        """Test image preprocessing pipeline"""
        from app.preprocessing import preprocess_image
        
        # Random grayscale image
        image = np.random.randint(0, 256, (512, 512), dtype=np.uint8)
        
        tensor = preprocess_image(image, target_size=224)
        
        assert tensor.shape == (1, 224, 224)
        assert tensor.dtype == torch.float32
    
    def test_training_transforms(self):
        """Test training transforms"""
        from app.preprocessing import get_training_transforms
        
        transforms = get_training_transforms(224)
        
        # Create sample input
        image = np.random.rand(1, 256, 256).astype(np.float32)
        
        output = transforms(image)
        
        assert output.shape == (1, 224, 224)


class TestReportGeneration:
    """Tests for report generation"""
    
    def test_generate_report_positive(self):
        """Test report generation with positive findings"""
        from app.report_generator import generate_report
        
        findings = [
            Finding(
                label="Cardiomegaly",
                probability=0.85,
                uncertainty_low=0.75,
                uncertainty_high=0.92,
            ),
            Finding(
                label="Consolidation",
                probability=0.65,
                uncertainty_low=0.55,
                uncertainty_high=0.75,
            ),
            Finding(
                label="Atelectasis",
                probability=0.3,
                uncertainty_low=0.2,
                uncertainty_high=0.4,
            ),
        ]
        
        report = generate_report(findings)
        
        assert "CHEST X-RAY REPORT" in report
        assert "Cardiomegaly" in report
        assert "Consolidation" in report
        assert "IMPRESSION" in report
    
    def test_generate_report_negative(self):
        """Test report generation with no positive findings"""
        from app.report_generator import generate_report
        
        findings = [
            Finding(
                label=label,
                probability=0.1,
                uncertainty_low=0.05,
                uncertainty_high=0.15,
            )
            for label in CXR_FINDINGS
        ]
        
        report = generate_report(findings)
        
        assert "No significant abnormalities" in report


class TestGradCAM:
    """Tests for Grad-CAM implementation"""
    
    def test_gradcam_generation(self):
        """Test Grad-CAM heatmap generation"""
        from app.grad_cam import GradCAM
        
        model = RadiologyVisionTransformer(
            num_classes=14,
            image_size=224,
            depth=2,
        )
        
        grad_cam = GradCAM(model, target_layer="encoder.blocks[-1]")
        
        x = torch.randn(1, 1, 224, 224)
        heatmap = grad_cam.generate(x, class_idx=0)
        
        assert heatmap.shape == (14, 14)  # Grid size
        assert heatmap.min() >= 0
        assert heatmap.max() <= 1


class TestModels:
    """Tests for data models"""
    
    def test_finding_validation(self):
        """Test Finding model validation"""
        finding = Finding(
            label="Cardiomegaly",
            probability=0.75,
            uncertainty_low=0.65,
            uncertainty_high=0.85,
        )
        
        assert finding.label == "Cardiomegaly"
        assert finding.probability == 0.75
    
    def test_finding_invalid_probability(self):
        """Test Finding rejects invalid probability"""
        with pytest.raises(ValueError):
            Finding(
                label="Test",
                probability=1.5,  # Invalid - must be 0-1
                uncertainty_low=0.5,
                uncertainty_high=0.6,
            )


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
