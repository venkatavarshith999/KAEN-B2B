"""LLM provider abstraction. Business logic depends only on LLMProvider."""
import json, os, time, urllib.request
from abc import ABC, abstractmethod


class ProviderError(Exception):
    pass


def _http(url, body=None, headers=None, timeout=30):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except Exception as e:  # never leak URLs/keys: generic message only
        raise ProviderError(f"provider call failed: {type(e).__name__}") from None


class LLMProvider(ABC):
    name = "base"

    @abstractmethod
    def generate_text(self, system: str, prompt: str) -> str: ...
    @abstractmethod
    def get_model_info(self) -> dict: ...
    @abstractmethod
    def health_check(self) -> dict: ...

    def generate_structured_output(self, system, prompt, validate, retries=2):
        """Model output is untrusted: parse + validate, reject malformed, bounded retry."""
        last = None
        for _ in range(retries + 1):
            try:
                return validate(json.loads(self.generate_text(system, prompt)))
            except (ValueError, KeyError, TypeError) as e:
                last = e  # logged by caller via audit; never executed
        raise ProviderError(f"malformed model output rejected: {last}")

    def _status(self, ok, started):
        return {"provider": self.name, "model": self.get_model_info()["model"],
                "status": "connected" if ok else "unavailable",
                "last_check": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}


class GeminiProvider(LLMProvider):
    name = "gemini"

    def __init__(self):
        self.key, self.model = os.environ.get("GEMINI_API_KEY", ""), os.environ.get("GEMINI_MODEL", "")
        self.base = "https://generativelanguage.googleapis.com/v1beta/models/"

    def get_model_info(self):
        return {"provider": self.name, "model": self.model or "NOT CONFIGURED"}

    def generate_text(self, system, prompt):
        if not (self.key and self.model):
            raise ProviderError("Gemini not configured")
        r = _http(f"{self.base}{self.model}:generateContent",
                  {"systemInstruction": {"parts": [{"text": system}]},
                   "contents": [{"parts": [{"text": prompt}]}],
                   "generationConfig": {"responseMimeType": "application/json"}},
                  {"x-goog-api-key": self.key})
        try:
            return r["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError):
            raise ProviderError("unexpected Gemini response shape") from None

    def health_check(self):
        try:
            if not (self.key and self.model):
                raise ProviderError("not configured")
            _http(f"{self.base}{self.model}", headers={"x-goog-api-key": self.key}, timeout=10)
            return self._status(True, 0)
        except ProviderError:
            return self._status(False, 0)


class NebiusTokenFactoryProvider(LLMProvider):
    """OpenAI-compatible chat completions. Base URL and model are REQUIRED env vars (never guessed)."""
    name = "nebius"

    def __init__(self):
        self.key = os.environ.get("NEBIUS_API_KEY", "")
        self.base = os.environ.get("NEBIUS_TOKEN_FACTORY_BASE_URL", "").rstrip("/")
        self.model = os.environ.get("NEBIUS_FAST_MODEL") or os.environ.get("NEBIUS_MODEL", "")
        self.reasoning_model = os.environ.get("NEBIUS_REASONING_MODEL") or self.model
        self.last_usage = None  # real token usage from last response, if returned

    def get_model_info(self):
        return {"provider": self.name, "model": self.model or "NOT CONFIGURED",
                "reasoning_model": self.reasoning_model or "NOT CONFIGURED"}

    def generate_text(self, system, prompt, reasoning=False):
        if not (self.key and self.base and self.model):
            raise ProviderError("Nebius not configured")
        r = _http(f"{self.base}/chat/completions",
                  {"model": self.reasoning_model if reasoning else self.model, "temperature": 0.2,
                   "response_format": {"type": "json_object"},
                   "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}]},
                  {"Authorization": f"Bearer {self.key}"})
        self.last_usage = r.get("usage")
        try:
            return r["choices"][0]["message"]["content"]
        except (KeyError, IndexError):
            raise ProviderError("unexpected Nebius response shape") from None

    def health_check(self):
        try:
            if not (self.key and self.base and self.model):
                raise ProviderError("not configured")
            _http(f"{self.base}/models", headers={"Authorization": f"Bearer {self.key}"}, timeout=10)
            return self._status(True, 0)
        except ProviderError:
            return self._status(False, 0)


class DemoProvider(LLMProvider):
    """Deterministic scripted provider. NOT an AI model; never reported as Nebius/NVIDIA."""
    name = "demo"

    def get_model_info(self):
        return {"provider": "demo", "model": "DEMO (deterministic, not an AI model)"}

    def health_check(self):
        return self._status(True, 0)

    def generate_text(self, system, prompt):
        s = json.loads(prompt)
        own, opp, step = s["own_last_price"], s.get("opponent_last_price"), s["concession_pct"]
        if opp is not None and abs(own - opp) <= 0.005 * own:
            action, price = "ACCEPT", opp
        else:
            action = "COUNTER"
            price = round(own * (1 + step) if s["role"] == "BUYER" else own * (1 - step))
        return json.dumps({"action": action, "price": price, "quantity": s["quantity"],
                           "delivery_days": s["delivery_days"], "payment_terms": "NET_30",
                           "reason_code": "DEMO_SCRIPTED_CONCESSION"})


def get_provider() -> LLMProvider:
    choice = os.environ.get("LLM_PROVIDER", "demo").lower()
    try:
        return {"gemini": GeminiProvider, "nebius": NebiusTokenFactoryProvider, "demo": DemoProvider}[choice]()
    except KeyError:
        raise ProviderError(f"unknown LLM_PROVIDER '{choice}'") from None
