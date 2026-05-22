"""
Radiology Copilot ML Service
FastAPI application for chest X-ray inference
"""

import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from loguru import logger
from pydantic import BaseModel

from app.config import settings
from app.inference import InferenceService
from app.models import InferenceRequest, InferenceResponse


# Global inference service
inference_service: Optional[InferenceService] = None
allowed_origins = [
    origin.strip() for origin in settings.allowed_origins.split(",") if origin.strip()
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler for startup/shutdown"""
    global inference_service

    logger.info("Starting Radiology Copilot ML Service...")

    # Initialize inference service and load model
    try:
        inference_service = InferenceService()
        await inference_service.initialize()
        logger.info("✅ Model loaded successfully")
    except Exception as e:
        logger.error(f"❌ Failed to load model: {e}")
        # Continue anyway for development - model may not exist yet
        inference_service = InferenceService()

    yield

    # Cleanup
    logger.info("Shutting down ML Service...")
    if inference_service:
        inference_service.cleanup()


# Create FastAPI app
app = FastAPI(
    title="Radiology Copilot ML Service",
    description="AI-powered chest X-ray analysis service",
    version=settings.model_version,
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class HealthResponse(BaseModel):
    """Health check response"""
    status: str
    model_loaded: bool
    gpu_available: bool
    model_name: str
    model_version: str


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint"""
    import torch

    model_loaded = inference_service is not None and inference_service.is_loaded
    gpu_available = torch.cuda.is_available()

    return HealthResponse(
        status="healthy" if model_loaded else "degraded",
        model_loaded=model_loaded,
        gpu_available=gpu_available,
        model_name=settings.model_name,
        model_version=settings.model_version,
    )


@app.post("/infer", response_model=InferenceResponse)
async def run_inference(request: InferenceRequest):
    """
    Run inference on an image file.
    
    Accepts either a file path or file bytes.
    Returns findings, saliency maps, and draft report.
    """
    global inference_service
    
    if inference_service is None:
        raise HTTPException(status_code=503, detail="Inference service not initialized")
    
    start_time = time.time()
    
    try:
        # Check if file exists
        if request.file_path:
            file_path = Path(request.file_path)
            if not file_path.exists():
                raise HTTPException(status_code=400, detail=f"File not found: {request.file_path}")
            
            result = await inference_service.infer(file_path)
        else:
            raise HTTPException(status_code=400, detail="file_path is required")
        
        inference_time_ms = int((time.time() - start_time) * 1000)
        
        return InferenceResponse(
            findings=result.findings,
            report_text=result.report_text,
            saliency_maps=result.saliency_maps,
            inference_time_ms=inference_time_ms,
            model_version=settings.model_version,
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Inference failed: {e}")
        raise HTTPException(status_code=500, detail=f"Inference failed: {str(e)}")


@app.post("/infer/upload", response_model=InferenceResponse)
async def run_inference_upload(file: UploadFile = File(...)):
    """
    Run inference on an uploaded file.
    
    Alternative endpoint for direct file upload.
    """
    global inference_service
    
    if inference_service is None:
        raise HTTPException(status_code=503, detail="Inference service not initialized")
    
    start_time = time.time()
    
    try:
        # Save uploaded file temporarily
        temp_dir = Path(settings.storage_path) / "temp"
        temp_dir.mkdir(parents=True, exist_ok=True)
        
        temp_path = temp_dir / f"upload_{int(time.time())}_{file.filename}"
        
        with open(temp_path, "wb") as f:
            content = await file.read()
            f.write(content)
        
        try:
            result = await inference_service.infer(temp_path)
            
            inference_time_ms = int((time.time() - start_time) * 1000)
            
            return InferenceResponse(
                findings=result.findings,
                report_text=result.report_text,
                saliency_maps=result.saliency_maps,
                inference_time_ms=inference_time_ms,
                model_version=settings.model_version,
            )
        finally:
            # Cleanup temp file
            if temp_path.exists():
                temp_path.unlink()
                
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Inference failed: {e}")
        raise HTTPException(status_code=500, detail=f"Inference failed: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
        workers=settings.workers if not settings.debug else 1,
    )
