from datetime import datetime
from typing import Generic, Literal, TypeVar
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, JsonValue

Rarity = Literal["common", "uncommon", "rare", "epic", "legendary", "mythic"]
Category = Literal["Technologie", "Sciences", "Culture"]


class TimelineEvent(BaseModel):
    id: str
    title: str
    year: int
    category: str
    image_url: str | None
    is_future: bool
    description: str | None
    impact: str | None


class Event(TimelineEvent):
    rarity: str
    sources: JsonValue
    additional_info: JsonValue


class HistoricalSource(BaseModel):
    id: str
    title: str
    year: int
    sources: JsonValue


class CollectionEvent(Event):
    unlocked_at: datetime | None
    obtained_from: str | None
    origin_name: str | None


class Progress(BaseModel):
    unlocked: int
    total: int


class CollectionStats(Progress):
    historical: int
    future: int
    by_category: dict[str, int]
    by_rarity: dict[str, int]
    recent: list[CollectionEvent]


class CaseArtwork(BaseModel):
    id: str
    name: str
    image_url: str | None
    accent_color: str


class Odds(BaseModel):
    rarity: Rarity
    weight: int
    available: int
    unlocked: int
    total: int
    probability: float


class CaseStatus(CaseArtwork, Progress):
    description: str
    price: int
    is_active: bool
    remaining: int
    effective_total: int
    odds: list[Odds]
    quote: str


class CaseOdds(Progress):
    remaining: int
    odds: list[Odds]
    quote: str


class OpenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    idempotency_key: UUID


class Opening(BaseModel):
    opening_id: UUID
    case_id: str
    case: CaseArtwork
    event: Event
    price_paid: int
    balance: int
    rarity_at_opening: Rarity
    created_at: datetime
    collection: Progress


Item = TypeVar("Item")


class Page(BaseModel, Generic[Item]):
    items: list[Item]
    total: int


class CaseName(BaseModel):
    id: str
    name: str


class HistoryPage(Page[Opening]):
    cases: list[CaseName]


class Pagination(BaseModel):
    page: int = Field(default=1, ge=1, le=1_000_000)
    limit: int = Field(default=24, ge=1, le=100)


class CollectionFilters(Pagination):
    category: Category | None = None
    rarity: Rarity | None = None
    year: int | None = Field(default=None, ge=1, le=9999)
    year_from: int | None = Field(default=None, ge=1, le=9999)
    year_to: int | None = Field(default=None, ge=1, le=9999)
    is_future: bool | None = None
    search: str | None = Field(default=None, max_length=120)
    catalogue: bool = False
    owned: bool | None = None
    sort: Literal[
        "obtained_desc", "obtained_asc", "year_asc", "year_desc", "rarity_asc", "rarity_desc", "title"
    ] = "obtained_desc"


class HistoryFilters(Pagination):
    case_id: str | None = Field(default=None, max_length=100)
    rarity: Rarity | None = None
    sort: Literal["newest", "oldest"] = "newest"
