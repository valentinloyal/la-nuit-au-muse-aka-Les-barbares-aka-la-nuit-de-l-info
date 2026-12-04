from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response
from fastapi.security import HTTPAuthorizationCredentials

from auth import CurrentAccount, bearer, current_account

from .models import (
    CaseOdds, CaseStatus, CollectionEvent, CollectionFilters, CollectionStats,
    HistoricalSource, HistoryFilters, HistoryPage, Opening, OpenRequest, Page, TimelineEvent,
)
from .repository import CaseRepository
from .service import case_probabilities, required


def private_cache(response: Response):
    response.headers["Cache-Control"] = "private, no-store"


cases = APIRouter(prefix="/api/cases", tags=["cases"], dependencies=[Depends(private_cache)])
collection = APIRouter(prefix="/api/collection", tags=["collection"], dependencies=[Depends(private_cache)])
events = APIRouter(prefix="/api/events", tags=["events"])
Repository = Annotated[CaseRepository, Depends()]
Quote = Annotated[str, Header(alias="If-Match", pattern=r'^"[0-9a-f]{64}"$')]


def optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> UUID | None:
    return current_account(credentials).id if credentials else None


OptionalUser = Annotated[UUID | None, Depends(optional_user)]


def read_catalogue(repo: CaseRepository, filters: CollectionFilters):
    items = []
    while True:
        page = repo.read("museum_collection", None, p_filters=filters.model_dump(exclude_none=True))
        items.extend(page["items"])
        if not page["items"] or len(items) >= page["total"]:
            return items
        filters.page += 1


@events.get("", response_model=list[TimelineEvent])
def timeline_events(repo: Repository):
    return read_catalogue(repo, CollectionFilters(
        catalogue=True, year_from=2006, year_to=2046, sort="year_asc", limit=100,
    ))


@events.get("/sources", response_model=list[HistoricalSource])
def historical_sources(repo: Repository):
    return read_catalogue(repo, CollectionFilters(
        catalogue=True, year_from=2006, year_to=2026, is_future=False, sort="year_asc", limit=100,
    ))


@cases.get("", response_model=list[CaseStatus])
def list_cases(user: OptionalUser, repo: Repository):
    return [case_probabilities(status) for status in repo.read("case_list", user)]


@cases.get("/openings", response_model=HistoryPage)
def history(account: CurrentAccount, repo: Repository, filters: Annotated[HistoryFilters, Query()]):
    return repo.read("museum_openings", account.id, p_filters=filters.model_dump(exclude_none=True))


@cases.get("/openings/{opening_id}", response_model=Opening)
def opening_detail(opening_id: UUID, account: CurrentAccount, repo: Repository):
    return required(repo.read("museum_opening", account.id, p_opening_id=str(opening_id)), "opening_not_found")


@cases.get("/{case_id}", response_model=CaseStatus)
def case_detail(case_id: str, user: OptionalUser, repo: Repository):
    return case_probabilities(required(repo.read("case_status", user, p_case_id=case_id), "case_not_found"))


@cases.get("/{case_id}/contents", response_model=list[CollectionEvent])
def case_contents(case_id: str, user: OptionalUser, repo: Repository):
    contents = repo.read("case_inventory", user, p_case_id=case_id)
    if contents is None:
        case_detail(case_id, user, repo)
        raise HTTPException(409, "case_inactive")
    return contents


@cases.get("/{case_id}/odds", response_model=CaseOdds)
def odds(case_id: str, user: OptionalUser, repo: Repository):
    return case_detail(case_id, user, repo)


@cases.post("/{case_id}/open", response_model=Opening)
def open_case(case_id: str, request: OpenRequest, account: CurrentAccount, repo: Repository, if_match: Quote):
    return repo.read(
        "open_museum_case", account.id, p_case_id=case_id,
        p_idempotency_key=str(request.idempotency_key), p_quote=if_match[1:-1],
    )


@collection.get("", response_model=Page[CollectionEvent])
def inventory(account: CurrentAccount, repo: Repository, filters: Annotated[CollectionFilters, Query()]):
    if filters.year_from is not None and filters.year_to is not None and filters.year_from > filters.year_to:
        raise HTTPException(422, "invalid_year_range")
    return repo.read("museum_collection", account.id, p_filters=filters.model_dump(exclude_none=True))


@collection.get("/stats", response_model=CollectionStats)
def stats(account: CurrentAccount, repo: Repository):
    return repo.read("museum_collection_stats", account.id)


@collection.get("/{event_id}", response_model=CollectionEvent)
def collected_event(event_id: str, account: CurrentAccount, repo: Repository):
    return required(
        repo.read("museum_collected_event", account.id, p_event_id=event_id), "collected_event_not_found",
    )
