from fastapi import HTTPException


def case_probabilities(status: dict) -> dict:
    total = status["effective_total"]
    for row in status["odds"]:
        row["probability"] = row["weight"] / total if total and row["available"] else 0
    return status


def required(result, detail: str):
    if result is None:
        raise HTTPException(404, detail)
    return result
