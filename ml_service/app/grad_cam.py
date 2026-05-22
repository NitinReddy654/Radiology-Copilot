"""
Grad-CAM implementation for Vision Transformer
"""

from typing import Callable, Optional

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F


class GradCAM:
    """
    Gradient-weighted Class Activation Mapping (Grad-CAM) for ViT.
    
    Generates saliency maps showing which regions of the image
    contributed most to a specific prediction.
    """
    
    def __init__(
        self,
        model: nn.Module,
        target_layer: str = "encoder.blocks[-1]",
    ):
        """
        Initialize Grad-CAM.
        
        Args:
            model: The model to explain
            target_layer: Name of the layer to use for CAM
        """
        self.model = model
        self.target_layer = target_layer
        
        self.gradients = None
        self.activations = None
        
        # Register hooks
        self._register_hooks()
    
    def _register_hooks(self):
        """Register forward and backward hooks on target layer"""
        
        def get_module(model: nn.Module, name: str) -> nn.Module:
            """Get module by name, handling list indexing"""
            parts = name.split(".")
            module = model
            for part in parts:
                if "[" in part:
                    # Handle list indexing like "blocks[-1]"
                    attr_name = part.split("[")[0]
                    idx = int(part.split("[")[1].rstrip("]"))
                    module = getattr(module, attr_name)[idx]
                else:
                    module = getattr(module, part)
            return module
        
        target = get_module(self.model, self.target_layer)
        
        def forward_hook(module, input, output):
            self.activations = output
        
        def backward_hook(module, grad_input, grad_output):
            self.gradients = grad_output[0]
        
        target.register_forward_hook(forward_hook)
        target.register_full_backward_hook(backward_hook)
    
    def generate(
        self,
        input_tensor: torch.Tensor,
        class_idx: int,
    ) -> np.ndarray:
        """
        Generate Grad-CAM heatmap.
        
        Args:
            input_tensor: Input image tensor (B, C, H, W)
            class_idx: Index of class to generate CAM for
            
        Returns:
            Heatmap as numpy array (H, W) normalized to [0, 1]
        """
        self.model.eval()
        
        # Forward pass
        output, _ = self.model(input_tensor)
        
        # Get score for target class
        score = output[0, class_idx]
        
        # Backward pass
        self.model.zero_grad()
        score.backward(retain_graph=True)
        
        # Get gradients and activations
        gradients = self.gradients.detach()
        activations = self.activations.detach()
        
        # For ViT, activations are (B, num_patches + 1, embed_dim)
        # Remove CLS token
        if activations.dim() == 3:
            gradients = gradients[:, 1:]  # Remove CLS token gradient
            activations = activations[:, 1:]  # Remove CLS token activation
        
        # Global average pooling of gradients
        weights = gradients.mean(dim=-1, keepdim=True)  # (B, num_patches, 1)
        
        # Weighted combination
        cam = (weights * activations).sum(dim=-1)  # (B, num_patches)
        
        # Reshape to spatial dimensions
        B = cam.shape[0]
        num_patches = cam.shape[1]
        grid_size = int(np.sqrt(num_patches))
        cam = cam.reshape(B, grid_size, grid_size)
        
        # Apply ReLU
        cam = F.relu(cam)
        
        # Normalize
        cam = cam[0].cpu().numpy()
        cam = (cam - cam.min()) / (cam.max() - cam.min() + 1e-8)
        
        return cam


class GradCAMPlusPlus(GradCAM):
    """
    Grad-CAM++ for improved localization.
    
    Uses second-order gradients for better weighting.
    """
    
    def generate(
        self,
        input_tensor: torch.Tensor,
        class_idx: int,
    ) -> np.ndarray:
        """Generate Grad-CAM++ heatmap"""
        self.model.eval()
        
        # Forward pass
        output, _ = self.model(input_tensor)
        score = output[0, class_idx]
        
        # First backward pass
        self.model.zero_grad()
        score.backward(retain_graph=True)
        
        gradients = self.gradients.detach()
        activations = self.activations.detach()
        
        # Remove CLS token
        if activations.dim() == 3:
            gradients = gradients[:, 1:]
            activations = activations[:, 1:]
        
        # Grad-CAM++ weighting
        grad_2 = gradients ** 2
        grad_3 = gradients ** 3
        
        # Alpha weights
        sum_activations = activations.sum(dim=(1, 2), keepdim=True)
        alpha_num = grad_2
        alpha_denom = 2 * grad_2 + sum_activations * grad_3 + 1e-8
        alpha = alpha_num / alpha_denom
        
        # Weights
        weights = (alpha * F.relu(gradients)).sum(dim=-1, keepdim=True)
        
        # Weighted combination
        cam = (weights * activations).sum(dim=-1)
        
        # Reshape
        B = cam.shape[0]
        num_patches = cam.shape[1]
        grid_size = int(np.sqrt(num_patches))
        cam = cam.reshape(B, grid_size, grid_size)
        
        # ReLU and normalize
        cam = F.relu(cam)
        cam = cam[0].cpu().numpy()
        cam = (cam - cam.min()) / (cam.max() - cam.min() + 1e-8)
        
        return cam


def overlay_heatmap(
    image: np.ndarray,
    heatmap: np.ndarray,
    alpha: float = 0.5,
    colormap: int = None,
) -> np.ndarray:
    """
    Overlay heatmap on image.
    
    Args:
        image: Original image (H, W) or (H, W, 3)
        heatmap: Heatmap (H, W) values in [0, 1]
        alpha: Blending factor
        colormap: OpenCV colormap constant
        
    Returns:
        Blended image as numpy array
    """
    import cv2
    
    if colormap is None:
        colormap = cv2.COLORMAP_JET
    
    # Resize heatmap to match image
    heatmap_resized = cv2.resize(heatmap, (image.shape[1], image.shape[0]))
    
    # Convert to uint8
    heatmap_uint8 = (heatmap_resized * 255).astype(np.uint8)
    
    # Apply colormap
    heatmap_colored = cv2.applyColorMap(heatmap_uint8, colormap)
    
    # Ensure image is 3 channels
    if image.ndim == 2:
        image_colored = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)
    else:
        image_colored = image
    
    # Blend
    blended = cv2.addWeighted(image_colored, 1 - alpha, heatmap_colored, alpha, 0)
    
    return blended
