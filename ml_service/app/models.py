"""
Pydantic models for API requests and responses
"""

from typing import List, Optional

from pydantic import BaseModel, Field


class Finding(BaseModel):
    """A single finding prediction"""
    label: str = Field(..., description="Finding label (e.g., 'Cardiomegaly')")
    probability: float = Field(..., ge=0, le=1, description="Probability score")
    uncertainty_low: float = Field(..., ge=0, le=1, description="Lower confidence bound")
    uncertainty_high: float = Field(..., ge=0, le=1, description="Upper confidence bound")


class SaliencyMapInfo(BaseModel):
    """Information about a generated saliency map"""
    label: str = Field(..., description="Finding label this map corresponds to")
    path: str = Field(..., description="Relative path to the saliency map image")


class InferenceRequest(BaseModel):
    """Request body for inference endpoint"""
    file_path: Optional[str] = Field(None, description="Path to the image file on disk")


class InferenceResponse(BaseModel):
    """Response from inference endpoint"""
    findings: List[Finding] = Field(default_factory=list, description="List of findings")
    report_text: str = Field(..., description="Generated draft report text")
    saliency_maps: List[SaliencyMapInfo] = Field(
        default_factory=list, description="List of saliency maps"
    )
    inference_time_ms: int = Field(..., description="Inference time in milliseconds")
    model_version: str = Field(..., description="Model version used")


class InferenceResult(BaseModel):
    """Internal result object from inference pipeline"""
    findings: List[Finding]
    report_text: str
    saliency_maps: List[SaliencyMapInfo]


# CXR Finding labels (14-class multi-label classification)
CXR_FINDINGS = [
    "Atelectasis",
    "Cardiomegaly",
    "Consolidation",
    "Edema",
    "Effusion",
    "Emphysema",
    "Fibrosis",
    "Hernia",
    "Infiltration",
    "Mass",
    "Nodule",
    "Pleural_Thickening",
    "Pneumonia",
    "Pneumothorax",
]
