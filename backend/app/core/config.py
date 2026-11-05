import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")


@dataclass(frozen=True)
class Settings:
    roboflow_api_key: str | None
    roboflow_workspace_name: str | None
    roboflow_workflow_id: str | None


def get_settings() -> Settings:
    return Settings(
        roboflow_api_key=os.getenv("ROBOFLOW_API_KEY"),
        roboflow_workspace_name=os.getenv("ROBOFLOW_WORKSPACE_NAME"),
        roboflow_workflow_id=os.getenv("ROBOFLOW_WORKFLOW_ID"),
    )
