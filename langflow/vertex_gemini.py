import json
import os
import urllib.request

import google.auth
import google.auth.transport.requests

from lfx.custom.custom_component.component import Component
from lfx.io import DropdownInput, FloatInput, MessageTextInput, MultilineInput, Output
from lfx.schema.message import Message


class VertexGemini(Component):
    display_name = "Gemini (Vertex AI)"
    description = "Gemini on Vertex AI with this service's own Google account: no API key, billed to the raleche-blog project."
    icon = "Google"
    name = "VertexGemini"

    inputs = [
        MessageTextInput(name="input_value", display_name="Input", info="What raleche.com sends (instructions and this edition's facts)."),
        MultilineInput(name="system_message", display_name="Instructions", info="Extra guidance for this flow: tone, style, what to avoid.", value=""),
        DropdownInput(
            name="model_name",
            display_name="Model",
            options=["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-3.6-flash"],
            value="gemini-3.5-flash-lite",
        ),
        FloatInput(name="temperature", display_name="Temperature", value=0.6),
        MessageTextInput(name="project", display_name="Google Cloud project", value="raleche-blog", advanced=True),
    ]
    outputs = [Output(display_name="Answer", name="text_output", method="answer")]

    def answer(self) -> Message:
        creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
        creds.refresh(google.auth.transport.requests.Request())
        project = self.project or os.environ.get("GOOGLE_CLOUD_PROJECT") or "raleche-blog"
        body = {
            "contents": [{"role": "user", "parts": [{"text": str(self.input_value or "")}]}],
            "generationConfig": {"temperature": float(self.temperature)},
        }
        if (self.system_message or "").strip():
            body["systemInstruction"] = {"parts": [{"text": self.system_message}]}
        url = f"https://aiplatform.googleapis.com/v1/projects/{project}/locations/global/publishers/google/models/{self.model_name}:generateContent"
        req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Authorization": f"Bearer {creds.token}", "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=120) as r:
            j = json.loads(r.read())
        text = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"]).strip()
        self.status = text
        return Message(text=text)
