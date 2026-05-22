"""
Tests for the inference service
"""

import pytest
import numpy as np
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
from PIL import Image
import tempfile

from app.inference import InferenceService
from app.models import Finding


@pytest.fixture
def temp_image():
    """Create a temporary test image"""
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as f:
        # Create a random grayscale image
        img_array = np.random.randint(0, 256, (224, 224), dtype=np.uint8)
        img = Image.fromarray(img_array, mode="L")
        img.save(f.name)
        yield Path(f.name)
    # Cleanup
    Path(f.name).unlink(missing_ok=True)


class TestInferenceService:
    """Tests for InferenceService"""
    
    @pytest.mark.asyncio
    async def test_demo_mode_inference(self, temp_image):
        """Test inference in demo mode (no model loaded)"""
        service = InferenceService()
        # Don't initialize - stay in demo mode
        
        result = await service.infer(temp_image)
        
        assert result.findings is not None
        assert len(result.findings) == 14
        assert result.report_text is not None
        assert "CHEST X-RAY REPORT" in result.report_text
    
    @pytest.mark.asyncio
    async def test_demo_findings_format(self, temp_image):
        """Test demo findings have correct format"""
        service = InferenceService()
        
        result = await service.infer(temp_image)
        
        for finding in result.findings:
            assert isinstance(finding, Finding)
            assert 0 <= finding.probability <= 1
            assert 0 <= finding.uncertainty_low <= 1
            assert 0 <= finding.uncertainty_high <= 1
            assert finding.uncertainty_low <= finding.probability <= finding.uncertainty_high
    
    @pytest.mark.asyncio
    async def test_cleanup(self):
        """Test service cleanup"""
        service = InferenceService()
        
        # Should not raise
        service.cleanup()
        
        assert not service.is_loaded


class TestLoadAndPreprocess:
    """Tests for image loading and preprocessing"""
    
    @pytest.mark.asyncio
    async def test_load_png(self, temp_image):
        """Test loading PNG image"""
        service = InferenceService()
        
        tensor = await service._load_and_preprocess(temp_image)
        
        assert tensor.shape == (1, 224, 224)
    
    @pytest.mark.asyncio
    async def test_missing_image(self):
        """Test handling of missing image"""
        service = InferenceService()
        
        with pytest.raises(Exception):
            await service._load_and_preprocess(Path("nonexistent.png"))


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
