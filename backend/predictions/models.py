from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

Theme = Literal["Technologie", "Sciences", "Culture"]
Status = Literal["open", "selected", "rejected"]


class Round(BaseModel):
    year: int
    starts_at: datetime
    ends_at: datetime


class ThemeLabel(BaseModel):
    id: str
    label: str


class Prediction(BaseModel):
    id: UUID
    year: int
    theme: str
    title: str
    description: str
    author: str
    mine: bool
    total_bid: int
    supporters: int
    my_bid: int
    status: Status
    created_at: datetime


class Board(BaseModel):
    round: Round
    themes: list[ThemeLabel]
    predictions: list[Prediction]
    winners: list[Prediction]


class ProposalRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    theme: Theme
    title: str = Field(min_length=4, max_length=120)
    description: str = Field(min_length=10, max_length=600)
    idempotency_key: UUID


class BidRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    amount: int = Field(ge=1, le=1_000_000)
    idempotency_key: UUID


class BidResult(BaseModel):
    prediction: Prediction
    balance: int
