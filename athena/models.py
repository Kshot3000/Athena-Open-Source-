"""Model registry: models as versioned config, not hard-coded code.

Implements docs/MODEL_POLICY.md: no model is ever hard-coded into
Athena's core. The core talks to the registry through the provider
interface (athena/llm.py), and the registry itself is versioned JSON in
this package (athena/models.json), so a product update that ships a
better model is a config change plus a scored battery run - never a
core rewrite.

Each entry records what the policy requires: name, endpoint, licence,
size, quantisation, and the eval-battery scores (null = not measured;
vendor marketing numbers are not promotion evidence). `default` names
the bundled default model and is only non-null after a model has passed
the full battery with results logged; until then the built-in env/mock
slots keep Athena running.
"""
from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path

from .llm import HttpProvider, LocalProvider, Provider, validate_endpoint

# Largest accepted registry max_tokens (GROK-OUTPUT-CAP-1): well above
# any context window Athena serves, low enough to catch a typo'd value.
MAX_TOKENS_LIMIT = 131072

WITHHELD_REGISTRY_VALUE = (
    "Aegis withheld this registry value: it carries a "
    "credential-shaped value.")


def _registry_shown(text: str) -> str:
    """A registry-content interpolation as it may be printed.

    The validation errors below interpolate the offending registry
    content verbatim (entry dumps, ids, field values, scores), and
    every CLI surface that answers a malformed registry prints those
    errors whole - the models command, _make_agent's could-not-load
    line for every agent command, eval-model's handler. The registry
    is hand-edited, so a credential pasted into it was reprinted at
    all of those surfaces (CLI-REGISTRY-SECRET-1, #264). Screening
    here, at the raise, covers every caller that prints the error
    (the #256 treatment). scan_output keeps placeholder and
    format-discussion exemptions; clean content still names itself
    so operators can fix the entry. Control/format characters are
    escaped in place (CLI-REGISTRY-TERMINAL-1, #280): most call
    sites wrap this helper in repr, which already neutralises
    controls, but the dangling-default error joins registry ids
    through it WITHOUT repr - a poisoned id's ESC sequence or
    newline otherwise reached the terminal raw on the very surfaces
    #280 closes, and could forge a standalone line.
    """
    from .security import scan_output

    if scan_output(text):
        return WITHHELD_REGISTRY_VALUE
    import unicodedata

    out = []
    for ch in text:
        if unicodedata.category(ch) in ("Cc", "Cf", "Cs", "Zl", "Zp"):
            out.append(f"\\x{ord(ch):02x}" if ord(ch) <= 0xFF
                       else f"\\u{ord(ch):04x}")
        else:
            out.append(ch)
    return "".join(out)


def _registry_shown_trunc(text: str, limit: int) -> str:
    """_registry_shown with the caller's display cut applied after
    screening: a secret straddling the cut cannot leak its prefix
    fragment, and the withheld notice itself is never cut in half."""
    shown = _registry_shown(text)
    if shown == WITHHELD_REGISTRY_VALUE:
        return shown
    return shown[:limit]


@dataclass
class ModelSpec:
    """One registry entry.

    `scores` stays None until Athena's own eval battery has actually run
    for this model. `status`: compatible (endpoint works, unmeasured) ->
    verified (battery run by the council) -> bundled (ships as default).
    """

    id: str
    name: str = ""
    tier: str = "local"          # "local" (this machine) | "cloud" (BYO key)
    endpoint: str = ""           # base URL of an OpenAI-compatible server
    model: str = ""              # model string sent in the request body
    api_key_env: str = ""        # env var holding the key: cloud = provider
                                 # key; local = Bearer key if the server
                                 # enforces one (llama.cpp --api-key-file)
    timeout: float = 60.0        # seconds per request; slow local CPU
                                 # inference needs more than the 60 s
                                 # provider default (LOCAL-1 Glimmer)
    licence: str = ""
    size: str = ""
    quant: str = ""
    scores: dict | None = None
    status: str = "compatible"
    max_tokens: int | None = None  # output-token cap sent per request;
                                   # None = no cap (GROK-OUTPUT-CAP-1)
    # Qwen3-family thinking switch sent as
    # chat_template_kwargs.enable_thinking. None = send nothing (the
    # server default); the bundled 4B pins False like the app does
    # (GROK-QWEN4B-THINKING-1).
    enable_thinking: bool | None = None
    # Product roles (Kyle, 2026-12-11): which edition slots this
    # model fills — "pc" (capable PC), "pc-lite" (weaker PC),
    # "phone", "phone-fallback". Additive to `tier` (the serving
    # tier build_provider branches on): the 4B is PC Lite and the
    # standard phone, the 0.8B the phone fallback (PHONE-LINEUP-1),
    # which one tier cannot say. Roles
    # state direction/assignment, never a measured hardware
    # threshold — no capable-PC cutoff is measured yet, and the
    # Qwen4 PC edition is not shipped by naming its role.
    roles: tuple = ()

    # The string fields, the tier/status vocabularies this module
    # defines, and the scores shape are the entry's deep contract
    # (CLI-REGISTRY-1): consumers format these fields (the models
    # listing), pass them to os.environ / urllib (api_key_env,
    # endpoint), branch on them (tier in build_provider) and quote
    # them as measured evidence (scores), so a non-string value is
    # never a harmless display quirk.
    _STRING_FIELDS = ("name", "tier", "endpoint", "model",
                      "api_key_env", "licence", "size", "quant",
                      "status")
    _TIERS = ("local", "phone", "cloud", "lite-pc")
    _STATUSES = ("compatible", "verified", "bundled")
    _ROLES = ("pc", "pc-lite", "phone", "phone-fallback")

    @staticmethod
    def from_dict(d: dict) -> "ModelSpec":
        # A malformed entry (not an object at all, a null timeout) is
        # corrupt data, reported as ValueError like every other
        # Athena data file - never a raw AttributeError/TypeError
        # from indexing into it. The registry is hand-edited in
        # council work (endpoints, keys), so its shape cannot be
        # assumed. CLI-STARTUP-1 checked this outer shape; the deep
        # shape was still trusted, so a list id tracebacked the
        # models listing itself, an int api_key_env raised a raw
        # TypeError from os.environ in build_provider, an unknown
        # tier string silently fell through to the cloud provider
        # (dropping the registry timeout - the PHONE-1 shape), and
        # a string "scores" was displayed as a measured battery
        # result (CLI-REGISTRY-1). Validate to the leaf types the
        # consumers actually use, like the playbook (CLI-PLAYBOOK-1).
        if not isinstance(d, dict):
            raise ValueError(
                "registry entry is malformed: not a model object: "
                + _registry_shown_trunc(json.dumps(d), 120))
        if not isinstance(d.get("id"), str) or not d["id"].strip():
            raise ValueError(
                "registry entry is missing its 'id': "
                + _registry_shown_trunc(json.dumps(d), 120))
        for field in ModelSpec._STRING_FIELDS:
            if field in d and not isinstance(d[field], str):
                raise ValueError(
                    f"registry entry {_registry_shown(repr(d['id']))} "
                    f"has a malformed {field!r}: not a string: "
                    + _registry_shown_trunc(json.dumps(d[field]), 80))
        tier = d.get("tier", "local")
        if tier not in ModelSpec._TIERS:
            raise ValueError(
                f"registry entry {_registry_shown(repr(d['id']))} has "
                f"a malformed 'tier': {_registry_shown(repr(tier))} "
                f"- expected one of "
                + ", ".join(ModelSpec._TIERS))
        status = d.get("status", "compatible")
        if status not in ModelSpec._STATUSES:
            raise ValueError(
                f"registry entry {_registry_shown(repr(d['id']))} has "
                f"a malformed 'status': "
                f"{_registry_shown(repr(status))} - expected one of "
                + ", ".join(ModelSpec._STATUSES))
        scores = d.get("scores")
        if scores is not None and (
                not isinstance(scores, dict)
                or not all(isinstance(k, str) for k in scores)
                or not all(isinstance(v, (int, float))
                           and not isinstance(v, bool)
                           and math.isfinite(v)
                           and 0.0 <= v <= 1.0
                           for v in scores.values())):
            # The values are split FRACTIONS (REGISTRY-SCORES-1):
            # CLI-REGISTRY-1 checked their types, but a NaN,
            # Infinity, 42, -1 or 1.5 still loaded and the models
            # listing printed it as the model's measured battery
            # result - Python's json accepts the NaN/Infinity
            # literals, so a hand edit lands them without a parse
            # error. The timeout below already requires positive +
            # finite; a score quoted as evidence needs the same
            # rigour plus the [0, 1] range every real battery
            # fraction lives in.
            raise ValueError(
                f"registry entry {_registry_shown(repr(d['id']))} has "
                "malformed 'scores': expected null or an object of "
                "split -> finite fraction in [0, 1]: "
                + _registry_shown_trunc(json.dumps(scores), 120))
        raw_timeout = d.get("timeout", 60.0)
        if isinstance(raw_timeout, bool):
            raise ValueError(
                f"registry entry {_registry_shown(repr(d['id']))} has "
                "a malformed 'timeout': not a number of seconds")
        try:
            timeout = float(raw_timeout)
        except (TypeError, ValueError) as e:
            raise ValueError(
                f"registry entry "
                f"{_registry_shown(repr(d.get('id')))} has a malformed "
                f"'timeout': {_registry_shown(str(e))}") from None
        if not timeout > 0 or timeout != timeout or timeout == float("inf"):
            raise ValueError(
                f"registry entry {_registry_shown(repr(d['id']))} has "
                f"a malformed 'timeout': "
                f"{_registry_shown(repr(raw_timeout))} - a per-request "
                "timeout must be a positive, finite number of seconds")
        # GROK-OUTPUT-CAP-1: optional output-token cap. A small local
        # model (the bundled 4B, 4,096-token context) must not generate
        # until the window fills; the app caps every reply at
        # MAX_OUTPUT_TOKENS and the harness should measure the same
        # model under the same cap. Whole positive ints only: a bool,
        # float, string, zero/negative or absurd value is a hand-edit
        # error, not a cap to guess at.
        max_tokens = d.get("max_tokens")
        if max_tokens is not None and (
                isinstance(max_tokens, bool)
                or not isinstance(max_tokens, int)
                or not 1 <= max_tokens <= MAX_TOKENS_LIMIT):
            raise ValueError(
                f"registry entry {_registry_shown(repr(d['id']))} has "
                f"a malformed 'max_tokens': "
                f"{_registry_shown_trunc(json.dumps(max_tokens), 40)} "
                f"- expected null or a whole number of tokens from 1 "
                f"to {MAX_TOKENS_LIMIT}")
        enable_thinking = d.get("enable_thinking")
        if enable_thinking is not None and not isinstance(
                enable_thinking, bool):
            raise ValueError(
                f"registry entry {_registry_shown(repr(d['id']))} has "
                f"a malformed 'enable_thinking': "
                f"{_registry_shown(repr(enable_thinking))} - expected "
                "null, true or false")
        roles = d.get("roles", [])
        if (not isinstance(roles, list)
                or any(r not in ModelSpec._ROLES for r in roles
                       if isinstance(r, str))
                or any(not isinstance(r, str) for r in roles)
                or len(set(roles)) != len(roles)):
            raise ValueError(
                f"registry entry {_registry_shown(repr(d['id']))} has "
                f"malformed 'roles': "
                f"{_registry_shown_trunc(json.dumps(roles), 80)} - expected "
                f"a list drawn without repeats from "
                f"{', '.join(ModelSpec._ROLES)}")
        endpoint = d.get("endpoint", "")
        if endpoint:
            # ENDPOINT-SCHEME-1: validate at the registry leaf, like
            # every other field consumers pass to urllib. Empty stays
            # legal (an entry not yet wired); a present endpoint must
            # be http(s) with a host and no embedded credentials -
            # file:// made the doctor read local files as a "server".
            try:
                validate_endpoint(endpoint)
            except ValueError as e:
                raise ValueError(
                    f"registry entry {_registry_shown(repr(d['id']))} "
                    f"has a malformed 'endpoint': "
                    f"{_registry_shown(str(e))}") from None
        return ModelSpec(
            id=d["id"],
            name=d.get("name") or d["id"],
            tier=tier,
            endpoint=endpoint,
            model=d.get("model", ""),
            api_key_env=d.get("api_key_env", ""),
            timeout=timeout,
            licence=d.get("licence", ""),
            size=d.get("size", ""),
            quant=d.get("quant", ""),
            scores=scores,
            status=status,
            max_tokens=max_tokens,
            enable_thinking=enable_thinking,
            roles=tuple(roles),
        )


@dataclass
class Registry:
    version: int
    default: str | None
    models: list[ModelSpec]


def registry_path() -> Path:
    return Path(__file__).resolve().parent / "models.json"


def load_registry(path: Path | str | None = None) -> Registry:
    """Load the registry from `path`, or the shipped athena/models.json.

    A structurally malformed registry (a non-object document, a
    non-list "models", a non-integer "version") is corrupt data,
    reported as ValueError - never a raw AttributeError/TypeError.
    Hand edits bypass any writer discipline, so the shape cannot be
    assumed (the same rule as the council board and the lessons
    journal). A missing file stays OSError and bad JSON stays
    JSONDecodeError (a ValueError): both are the caller's surface
    to answer, not shapes to guess at here.
    """
    path = Path(path) if path else registry_path()
    data = json.loads(path.read_text())
    if not isinstance(data, dict):
        raise ValueError(
            "model registry is malformed: not a registry object")
    raw_models = data.get("models", [])
    if not isinstance(raw_models, list):
        raise ValueError(
            "model registry is malformed: 'models' is not a list")
    try:
        version = int(data.get("version", 1))
    except (TypeError, ValueError) as e:
        raise ValueError(
            f"model registry is malformed: 'version' is not an "
            f"integer: {_registry_shown(str(e))}") from None
    default = data.get("default")
    if default is not None and (
            not isinstance(default, str) or not default.strip()):
        raise ValueError(
            "model registry is malformed: 'default' is not a model "
            f"id: {_registry_shown(repr(default))}")
    specs = [ModelSpec.from_dict(m) for m in raw_models]
    seen: set[str] = set()
    for spec in specs:
        if spec.id in seen:
            # A duplicate id does not resolve consistently today:
            # resolve_provider returns the first entry while
            # registry_providers keeps the last, so the same
            # registry would name two different providers
            # depending on the caller (CLI-REGISTRY-1).
            raise ValueError(
                f"model registry is malformed: duplicate model id "
                f"{_registry_shown(repr(spec.id))}")
        seen.add(spec.id)
    if default is not None and default not in seen:
        # The default must NAME an entry (REGISTRY-DEFAULT-1):
        # CLI-REGISTRY-1 validated its type and the ids' uniqueness
        # but never the cross-reference, so a dangling default loaded
        # cleanly - the models command printed it as Athena's
        # bundled default at rc 0 while eval-model called the same
        # name unknown, two consumers resolving one field
        # inconsistently (the duplicate-id defect, one field over).
        # A bundled-status entry that is not the default stays
        # legal: bundled is a per-tier status (the phone tier's
        # bundled model is not the registry default).
        ids_shown = ", ".join(
            _registry_shown(i) for i in sorted(seen))
        raise ValueError(
            "model registry is malformed: 'default' names no "
            f"registry entry: {_registry_shown(repr(default))} "
            f"(registry has: {ids_shown or 'no models'})")
    return Registry(
        version=version,
        default=default,
        models=specs,
    )


def build_provider(spec: ModelSpec) -> Provider:
    """Turn a registry entry into a live provider.

    Local entries wire up with the endpoint string alone - or, when the
    local server enforces a Bearer key (llama.cpp --api-key-file), with
    the name of the env var holding that key (MODEL_POLICY: bundled
    local models still plug in with no code change). Cloud entries carry
    the env-var name of the bring-your-own key; the key itself never
    goes in the registry.
    """
    model = spec.model or spec.id
    if spec.tier in ("local", "phone", "lite-pc"):
        # "phone" is a local-class endpoint too (an on-device or dev-rig
        # server) - PHONE-1 found it silently fell through to the cloud
        # provider, which dropped the entry's timeout (a codefix case
        # died at the 60s cloud default despite timeout: 900). "lite-pc"
        # (PC-LITE-1) is the same class; kept so existing owner
        # registries load, though the PC tier split is retired
        # (GROK-LITE-TIER-CLEANUP-1) and shipped registries don't use it.
        return LocalProvider(name=spec.id, model=model, base_url=spec.endpoint,
                             api_key_env=spec.api_key_env,
                             timeout=spec.timeout,
                             max_tokens=spec.max_tokens,
                             enable_thinking=spec.enable_thinking)
    return HttpProvider(name=spec.id, model=model,
                        api_key_env=spec.api_key_env, base_url=spec.endpoint,
                        max_tokens=spec.max_tokens)


def registry_providers(path: Path | str | None = None) -> dict[str, Provider]:
    """Every registry entry as a provider, keyed by its id."""
    return {m.id: build_provider(m) for m in load_registry(path).models}


def merge_providers(base: dict[str, Provider],
                    extra: dict[str, Provider]) -> dict[str, Provider]:
    """Merge registry providers over the built-in slots.

    The registry wins on an id collision - it is the versioned source
    of truth for which models Athena uses - with one exception: "mock"
    is the offline fallback and no config entry may shadow it.
    """
    out = dict(base)
    for key, prov in extra.items():
        if key == "mock":
            continue
        out[key] = prov
    return out
