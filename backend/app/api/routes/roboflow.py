import base64
from typing import Any, Literal

import httpx
from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, ConfigDict, Field
from starlette.responses import Response

from app.core.config import Settings, get_settings

router = APIRouter(prefix="/api/roboflow", tags=["roboflow"])

ROBOFLOW_WEBRTC_URL = "https://serverless.roboflow.com/initialise_webrtc_worker"
ROBOFLOW_WORKFLOW_URL = "https://serverless.roboflow.com/{workspace}/workflows/{workflow}"
AssessmentMode = Literal["compliance", "hazard"]


class RequestMetadata(BaseModel):
    model_config = ConfigDict(extra="allow", populate_by_name=True)

    assessment_mode: AssessmentMode = Field(default="compliance", alias="assessmentMode")


class WebRTCOffer(BaseModel):
    sdp: str
    type: Literal["offer"]


class WebRTCParams(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    workspace_name: str = Field(alias="workspaceName")
    workflow_id: str = Field(alias="workflowId")
    image_input_name: str = Field(default="image", alias="imageInputName")
    stream_output_names: list[str] = Field(default_factory=list, alias="streamOutputNames")
    data_output_names: list[str] = Field(default_factory=list, alias="dataOutputNames")
    workflows_parameters: dict[str, Any] = Field(default_factory=dict, alias="workflowsParameters")
    thread_pool_workers: int = Field(default=4, alias="threadPoolWorkers")
    ice_servers: list[dict[str, Any]] | None = Field(default=None, alias="iceServers")
    processing_timeout: int | float | None = Field(default=None, alias="processingTimeout")
    requested_plan: str | None = Field(default=None, alias="requestedPlan")
    requested_region: str | None = Field(default=None, alias="requestedRegion")
    realtime_processing: bool = Field(default=True, alias="realtimeProcessing")
    rtsp_url: str | None = Field(default=None, alias="rtspUrl")
    extra_payload: RequestMetadata = Field(default_factory=RequestMetadata, alias="extraPayload")


class WebRTCInitRequest(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    offer: WebRTCOffer
    wrtc_params: WebRTCParams = Field(alias="wrtcParams")


def get_workflow_id(mode: AssessmentMode, settings: Settings) -> str:
    workflow_id = (
        settings.roboflow_hazard_workflow_id
        if mode == "hazard"
        else settings.roboflow_compliance_workflow_id
    )
    if not workflow_id:
        setting_name = (
            "ROBOFLOW_HAZARD_WORKFLOW_ID"
            if mode == "hazard"
            else "ROBOFLOW_COMPLIANCE_WORKFLOW_ID (or legacy ROBOFLOW_WORKFLOW_ID)"
        )
        raise HTTPException(
            status_code=503,
            detail=f"Roboflow {mode} workflow is not configured. Set {setting_name}.",
        )
    return workflow_id


@router.post("/infer-image")
async def infer_image(
    image: UploadFile = File(...),
    mode: AssessmentMode = Form(default="compliance"),
) -> Any:
    settings = get_settings()
    if not all((settings.roboflow_api_key, settings.roboflow_workspace_name)):
        raise HTTPException(status_code=503, detail="Roboflow is not configured on the backend.")
    workflow_id = get_workflow_id(mode, settings)
    if image.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=415, detail="Choose a JPEG, PNG, or WebP image.")

    image_bytes = await image.read(20 * 1024 * 1024 + 1)
    if not image_bytes:
        raise HTTPException(status_code=400, detail="The selected image is empty.")
    if len(image_bytes) > 20 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Images must be 20 MB or smaller.")

    payload = {
        "api_key": settings.roboflow_api_key,
        "inputs": {"image": {"type": "base64", "value": base64.b64encode(image_bytes).decode("ascii")}},
    }
    url = ROBOFLOW_WORKFLOW_URL.format(
        workspace=settings.roboflow_workspace_name,
        workflow=workflow_id,
    )
    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            response = await client.post(url, json=payload)
    except httpx.TimeoutException as error:
        raise HTTPException(status_code=504, detail="Roboflow image inference timed out.") from error
    except httpx.RequestError as error:
        raise HTTPException(status_code=502, detail="Could not connect to Roboflow.") from error

    if response.is_error:
        detail = "Roboflow could not process this image."
        try:
            detail = response.json().get("error", detail)
        except ValueError:
            pass
        raise HTTPException(status_code=response.status_code, detail=detail)
    return response.json()


@router.post("/init-webrtc")
async def initialize_webrtc(request: WebRTCInitRequest) -> Response:
    settings = get_settings()
    if not all((
        settings.roboflow_api_key,
        settings.roboflow_workspace_name,
    )):
        raise HTTPException(
            status_code=503,
            detail=(
                "Roboflow is not configured. Set ROBOFLOW_API_KEY, "
                "ROBOFLOW_WORKSPACE_NAME, and a mode-specific workflow ID."
            ),
        )

    params = request.wrtc_params
    if params.workspace_name != settings.roboflow_workspace_name:
        raise HTTPException(status_code=400, detail="Requested Roboflow workspace is not enabled.")
    mode = params.extra_payload.assessment_mode
    workflow_id = get_workflow_id(mode, settings)

    workflow_configuration: dict[str, Any] = {
        "type": "WorkflowConfiguration",
        "image_input_name": params.image_input_name,
        "workflows_parameters": params.workflows_parameters,
        "workflows_thread_pool_workers": params.thread_pool_workers,
        "cancel_thread_pool_tasks_on_exit": True,
        "video_metadata_input_name": "video_metadata",
        "workspace_name": settings.roboflow_workspace_name,
        "workflow_id": workflow_id,
    }

    payload: dict[str, Any] = {
        "workflow_configuration": workflow_configuration,
        "api_key": settings.roboflow_api_key,
        "webrtc_realtime_processing": params.realtime_processing,
        "webrtc_offer": request.offer.model_dump(),
        "webrtc_config": {"iceServers": params.ice_servers} if params.ice_servers else None,
        "stream_output": params.stream_output_names,
        "data_output": params.data_output_names,
    }
    optional_fields = {
        "processing_timeout": params.processing_timeout,
        "requested_plan": params.requested_plan,
        "requested_region": params.requested_region,
        "rtsp_url": params.rtsp_url,
    }
    payload.update({key: value for key, value in optional_fields.items() if value is not None})

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            upstream_response = await client.post(ROBOFLOW_WEBRTC_URL, json=payload)
    except httpx.TimeoutException as error:
        raise HTTPException(status_code=504, detail="Roboflow WebRTC initialization timed out.") from error
    except httpx.RequestError as error:
        raise HTTPException(status_code=502, detail="Could not connect to Roboflow.") from error

    return Response(
        content=upstream_response.content,
        status_code=upstream_response.status_code,
        media_type=upstream_response.headers.get("content-type"),
    )
