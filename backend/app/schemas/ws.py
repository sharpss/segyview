from typing import Literal

from pydantic import BaseModel


class ColorParams(BaseModel):
    gain: float
    clipPercent: float


class SliceRequest(BaseModel):
    type: Literal["slice.request"]
    requestId: str
    axis: Literal["inline", "crossline", "timeslice"]
    index: int
    color: ColorParams


class TraceRequest(BaseModel):
    type: Literal["trace.request"]
    requestId: str
    iline: int
    xline: int
