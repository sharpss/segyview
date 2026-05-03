import numpy as np

from app.services.cache_service import get_slice_cache, set_slice_cache


def make_cache_key(project_id: str, axis: str, index: int, gain: float, clip_percent: float) -> str:
    return f"{project_id}:{axis}:{index}:{gain}:{clip_percent}"


def get_slice_matrix(project_id: str, axis: str, index: int, gain: float, clip_percent: float) -> tuple[list[list[float]], str]:
    key = make_cache_key(project_id, axis, index, gain, clip_percent)
    cached = get_slice_cache(key)
    if cached is not None:
        return cached, "cache"

    base = np.zeros((64, 64), dtype=np.float32)
    base[:, :] = index
    matrix = (base * gain).tolist()
    set_slice_cache(key, matrix)
    return matrix, "raw"


def get_trace_values(project_id: str, iline: int, xline: int) -> list[float]:
    return [float(i) for i in range(256)]
