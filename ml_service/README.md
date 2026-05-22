# ML Service

FastAPI service for chest X-ray inference experiments. It loads the model,
preprocesses images, returns multi-label finding probabilities, generates
uncertainty bounds, creates saliency metadata, and drafts report text for the
backend workflow.

## Stack

- Python 3.10
- FastAPI
- PyTorch 2.1
- MONAI
- Transformers
- Pydantic Settings
- Loguru
- Pytest

## Local Setup

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

The service runs at `http://localhost:8000`.

## Environment

| Variable | Purpose |
| --- | --- |
| `HOST` / `PORT` | Server binding |
| `ALLOWED_ORIGINS` | Comma-separated CORS allow-list |
| `MODEL_PATH` | Directory containing model artifacts |
| `CHECKPOINT_PATH` | Active checkpoint path |
| `DEVICE` | `cuda` or `cpu` |
| `CONFIDENCE_THRESHOLD` | Positive finding threshold |
| `STORAGE_PATH` | Runtime storage directory |
| `SALIENCY_OUTPUT_PATH` | Saliency output directory |

## API

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/health` | GET | Model and GPU health |
| `/infer` | POST | Inference from a file path |
| `/infer/upload` | POST | Inference from an uploaded file |

Example request:

```json
{
  "file_path": "/absolute/path/to/study.png"
}
```

Example response:

```json
{
  "findings": [
    {
      "label": "Cardiomegaly",
      "probability": 0.85,
      "uncertainty_low": 0.78,
      "uncertainty_high": 0.92
    }
  ],
  "report_text": "CHEST X-RAY REPORT...",
  "saliency_maps": [],
  "inference_time_ms": 1234,
  "model_version": "1.0.0"
}
```

## Training Utilities

```bash
python -m scripts.download_data --num_train 1000 --num_val 200
python -m training.train --config config/train_config.yaml --epochs 25
```

Generated datasets, checkpoints, saliency maps, and model artifacts should stay
out of git unless they are intentionally small synthetic fixtures.

## Quality Checks

```bash
python -m compileall app training scripts tests
pytest tests -v
black app training scripts tests
isort app training scripts tests
mypy app
```
