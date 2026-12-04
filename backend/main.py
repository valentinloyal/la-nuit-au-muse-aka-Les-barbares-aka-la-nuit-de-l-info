import os

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError

from accounts_api import router as accounts_router
from activity_api import router as activity_router
from cases.api import cases, collection, events
from casino.api import router as casino_router
from predictions.api import router as predictions_router
from database import SupabaseConfigurationError
from wallet import InvalidWalletOperation

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip() for origin in os.getenv(
            "FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173",
        ).split(",") if origin.strip() and origin.strip() != "*"
    ],
    allow_methods=["GET", "PATCH", "POST"],
    allow_headers=["Authorization", "Content-Type", "If-Match"],
)
app.include_router(accounts_router)
app.include_router(activity_router)
app.include_router(casino_router)
app.include_router(cases)
app.include_router(collection)
app.include_router(events)
app.include_router(predictions_router)

WALLET_ERRORS = {
    "MW001": (422, "invalid_wallet_operation"),
    "MW002": (404, "wallet_not_found"),
    "MW003": (409, "idempotency_conflict"),
    "MW004": (409, "insufficient_balance"),
    "MW005": (409, "balance_limit_exceeded"),
    "MA001": (409, "activity_already_active"),
    "MA002": (429, "activity_rate_limited"),
    "MA003": (404, "activity_not_found"),
    "MA004": (409, "activity_inactive"),
    "MA005": (409, "activity_sequence_conflict"),
    "MC001": (409, "game_already_running"),
    "MC002": (429, "game_rate_limited"),
    "MC003": (404, "game_not_found"),
    "MC004": (409, "game_deadline_changed"),
    "MC005": (409, "game_state_changed"),
    "ME001": (404, "case_not_found"),
    "ME002": (409, "case_inactive"),
    "ME003": (503, "invalid_case_configuration"),
    "ME004": (409, "case_complete"),
    "ME005": (409, "case_quote_changed"),
    "MP001": (404, "prediction_not_found"),
    "MP002": (409, "prediction_closed"),
    "MP003": (409, "proposal_limit_reached"),
    "MP004": (422, "invalid_prediction"),
    "40001": (409, "transaction_conflict"),
    "40P01": (409, "transaction_conflict"),
}


@app.exception_handler(InvalidWalletOperation)
async def invalid_wallet_operation(request: Request, error: InvalidWalletOperation):
    return JSONResponse(status_code=422, content={"detail": "invalid_wallet_operation"})


@app.exception_handler(APIError)
async def database_error(request: Request, error: APIError):
    status, detail = WALLET_ERRORS.get(error.code, (503, "database_unavailable"))
    return JSONResponse(status_code=status, content={"detail": detail})


@app.exception_handler(httpx.RequestError)
@app.exception_handler(SupabaseConfigurationError)
async def database_unavailable(request: Request, error: Exception):
    return JSONResponse(status_code=503, content={"detail": "database_unavailable"})


@app.get("/api/health")
def health():
    return {"status": "ok"}
