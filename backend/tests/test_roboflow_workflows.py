import unittest

from fastapi import HTTPException

from app.api.routes.roboflow import WebRTCInitRequest, get_workflow_id
from app.core.config import Settings


class RoboflowWorkflowTests(unittest.TestCase):
    def setUp(self) -> None:
        self.settings = Settings(
            roboflow_api_key="test-key",
            roboflow_workspace_name="test-workspace",
            roboflow_compliance_workflow_id="ppe-workflow",
            roboflow_hazard_workflow_id="hazard-workflow",
        )

    def test_selects_workflow_for_each_assessment_mode(self) -> None:
        self.assertEqual(get_workflow_id("compliance", self.settings), "ppe-workflow")
        self.assertEqual(get_workflow_id("hazard", self.settings), "hazard-workflow")

    def test_missing_hazard_workflow_is_not_replaced_with_ppe_workflow(self) -> None:
        settings_without_hazard = Settings(
            roboflow_api_key="test-key",
            roboflow_workspace_name="test-workspace",
            roboflow_compliance_workflow_id="ppe-workflow",
            roboflow_hazard_workflow_id=None,
        )

        with self.assertRaises(HTTPException) as error:
            get_workflow_id("hazard", settings_without_hazard)

        self.assertEqual(error.exception.status_code, 503)
        self.assertIn("ROBOFLOW_HAZARD_WORKFLOW_ID", error.exception.detail)

    def test_webrtc_request_defaults_to_compliance_mode(self) -> None:
        request = WebRTCInitRequest.model_validate({
            "offer": {"sdp": "test-sdp", "type": "offer"},
            "wrtcParams": {
                "workspaceName": "test-workspace",
                "workflowId": "client-workflow-is-not-authoritative",
            },
        })

        self.assertEqual(request.wrtc_params.extra_payload.assessment_mode, "compliance")

    def test_webrtc_request_accepts_hazard_mode_metadata(self) -> None:
        request = WebRTCInitRequest.model_validate({
            "offer": {"sdp": "test-sdp", "type": "offer"},
            "wrtcParams": {
                "workspaceName": "test-workspace",
                "workflowId": "client-workflow-is-not-authoritative",
                "extraPayload": {"assessmentMode": "hazard"},
            },
        })

        self.assertEqual(request.wrtc_params.extra_payload.assessment_mode, "hazard")


if __name__ == "__main__":
    unittest.main()
