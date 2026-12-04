from dataclasses import dataclass, field
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

GameId = Literal[
    "dice", "coin-flip", "plinko", "crash", "slots", "blackjack", "roulette", "rock-paper-scissors", "craps"
]
Choice = Literal["pierre", "feuille", "ciseaux"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DiceOptions(Input):
    side: Literal["under", "over"]
    threshold: Annotated[int, Field(strict=True, ge=2, le=99)]


class CoinOptions(Input):
    side: Literal["pile", "face"]


class PlinkoOptions(Input):
    balls: Annotated[int, Field(strict=True, ge=1, le=10)] = 1


class RouletteOptions(Input):
    bet: Literal["number", "red", "black", "even", "odd"]
    number: Annotated[int, Field(strict=True, ge=0, le=36)] | None = None


class HandOptions(Input):
    choice: Choice


class Bet(Input):
    operation_id: UUID
    stake: Annotated[int, Field(strict=True, ge=1, le=1_000_000)]
    options: dict = Field(default_factory=dict, max_length=4)


class Action(Input):
    operation_id: UUID
    action: Literal["cashout", "hit", "stand", "roll"]


@dataclass(frozen=True)
class Outcome:
    result: dict
    payout: int = 0
    private: dict = field(default_factory=dict)
    status: str = "COMPLETED"
    duration_ms: int = 0
