from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import insert, select

from backend import db
from backend.errors import NotFound, RuleError
from backend.routes import activities, contacts, dashboard, deals, organizations
from backend.sample_data import add_sample_data
from backend.schemas import FIELD_MESSAGES
from backend.tables import app_state

# There is no sign-in, so a website that points its own name at this computer must be refused
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]


def _problem(field: str, message: str) -> dict[str, str]:
    return {"field": field, "message": message}


def _invalid(_request: Request, error: RequestValidationError) -> JSONResponse:
    problems = []
    for item in error.errors():
        field = str(item["loc"][-1])
        if item["type"] == "value_error":
            message = item["msg"].removeprefix("Value error, ")
        else:
            message = FIELD_MESSAGES.get(field, "Check this value")
        problems.append(_problem(field, message))
    return JSONResponse({"errors": problems}, status_code=422)


def _broken_rule(_request: Request, error: RuleError) -> JSONResponse:
    return JSONResponse({"errors": [_problem(error.field, error.message)]}, status_code=422)


def _not_found(_request: Request, error: NotFound) -> JSONResponse:
    return JSONResponse({"detail": str(error)}, status_code=404)


def prepare(engine, sample_data: bool) -> None:
    """Runs on every start; only does anything when the database is new."""
    with db.write(engine) as conn:
        if conn.execute(select(app_state.c.id)).first() is None:
            if sample_data:
                add_sample_data(conn)
            conn.execute(insert(app_state).values(sample_data_added=True))


def create_app(database: Path | None = None, sample_data: bool = True) -> FastAPI:
    app = FastAPI(title="Accountable", docs_url=None, redoc_url=None, openapi_url=None)
    app.state.engine = db.create_db_engine(database or db.database_path())
    prepare(app.state.engine, sample_data)

    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
    app.exception_handler(RequestValidationError)(_invalid)
    app.exception_handler(RuleError)(_broken_rule)
    app.exception_handler(NotFound)(_not_found)
    for module in (organizations, contacts, deals, activities, dashboard):
        app.include_router(module.router)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app
