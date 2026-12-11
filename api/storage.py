"""Durable, per-browser attempts. One request ID represents one learner action."""

import hashlib
import os
import secrets
from datetime import UTC, datetime
from pathlib import Path
from typing import get_args
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import (
    JSON,
    Boolean,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    create_engine,
    func,
    select,
)
from sqlalchemy.engine import make_url
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

from .lesson import Module, Prediction, Submission, evaluate
from .topic_catalog import TOPICS
from .topic_paths import TopicTrial

ROOT = Path(__file__).resolve().parent.parent
MOTOR_MODULES = frozenset(get_args(Module))
NOTEBOOK_PAGE_SIZE = 12
# Keep indexed keys within the original 16-character column, including on PostgreSQL.
TASK_CODES = {"explore": "exp", "construct": "fit", "what-if": "pred", "investigate": "case"}


class Base(DeclarativeBase):
    pass


class Learner(Base):
    __tablename__ = "learners"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)


class Attempt(Base):
    __tablename__ = "attempts"
    __table_args__ = (
        UniqueConstraint("learner_id", "request_id"),
        Index("ix_attempts_learner_module_seq", "learner_id", "module", "seq"),
    )
    seq: Mapped[int] = mapped_column(Integer, primary_key=True)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id"))
    request_id: Mapped[str] = mapped_column(String(36))
    module: Mapped[str] = mapped_column(String(16))
    inputs: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict] = mapped_column(JSON)
    passed: Mapped[bool] = mapped_column(Boolean)
    recorded_at: Mapped[str] = mapped_column(String(40))

    def public(self):
        return {
            "id": self.request_id,
            "inputs": self.inputs,
            "result": self.result,
            "recorded_at": self.recorded_at,
        }


def database(url: str | None):
    url = url or os.getenv("DATABASE_URL")
    if not url:
        path = ROOT / "data"
        path.mkdir(exist_ok=True)
        url = f"sqlite:///{(path / 'blackbox.sqlite3').as_posix()}"
    parsed = make_url(url)
    if parsed.drivername == "postgresql":
        parsed = parsed.set(drivername="postgresql+psycopg")
    options = (
        {"check_same_thread": False, "timeout": 15} if parsed.get_backend_name() == "sqlite" else {}
    )
    return create_engine(parsed, connect_args=options, pool_pre_ping=True)


def learner_for(db: Session, cookie: str | None) -> Learner | None:
    if not cookie or len(cookie) > 128:
        return None
    return db.get(Learner, hashlib.sha256(cookie.encode()).hexdigest())


def new_learner(db: Session) -> tuple[Learner, str]:
    token = secrets.token_urlsafe(32)
    learner = Learner(id=hashlib.sha256(token.encode()).hexdigest())
    db.add(learner)
    db.commit()
    return learner, token


def progress(db: Session, learner: Learner) -> dict:
    # Read the notebook, count and module completions from the same database snapshot.
    newest = Attempt.seq.desc()
    ranked = (
        select(
            Attempt.seq,
            func.row_number().over(order_by=newest).label("position"),
            func.row_number()
            .over(partition_by=(Attempt.module, Attempt.passed), order_by=newest)
            .label("in_group"),
            func.count().over().label("total"),
        )
        .where(Attempt.learner_id == learner.id)
        .subquery()
    )
    rows = db.execute(
        select(Attempt, ranked.c.position, ranked.c.total)
        .join(ranked, Attempt.seq == ranked.c.seq)
        .where((ranked.c.position <= NOTEBOOK_PAGE_SIZE) | (ranked.c.in_group == 1))
        .order_by(ranked.c.position)
    )
    latest, completed, models = {}, {}, {}
    paths = {}
    motor_readings = {}
    history = []
    total = 0
    for attempt, position, total in rows:
        entry = attempt.public()
        if attempt.module in MOTOR_MODULES or attempt.module == "motor-lab":
            step = "lab" if attempt.module == "motor-lab" else attempt.module
            if step == "lab":
                motor_readings.setdefault(attempt.module, entry)
            latest.setdefault(step, entry)
            if attempt.passed:
                completed.setdefault(step, entry)
        else:
            if attempt.module in TOPICS:
                topic, step = attempt.module, "lab"
                models.setdefault(topic, entry)
            else:
                topic, step = attempt.inputs["topic"], attempt.inputs["task"]["kind"]
            path = paths.setdefault(topic, {"latest": {}, "completed": {}})
            path["latest"].setdefault(step, entry)
            if attempt.passed:
                path["completed"].setdefault(step, entry)
        if position <= NOTEBOOK_PAGE_SIZE:
            history.append(entry)
    return {
        "latest": latest,
        "completed": completed,
        "models": models,
        "paths": paths,
        "motor_readings": motor_readings,
        "history": history,
        "total": total,
    }


def older_trials(db: Session, learner: Learner, before: UUID) -> list[dict]:
    own = Attempt.learner_id == learner.id
    cursor = db.scalar(select(Attempt.seq).where(own, Attempt.request_id == str(before)))
    if cursor is None:
        raise HTTPException(404, "That trial is not in this notebook.")
    older = (
        select(Attempt)
        .where(own, Attempt.seq < cursor)
        .order_by(Attempt.seq.desc())
        .limit(NOTEBOOK_PAGE_SIZE)
    )
    return [trial.public() for trial in db.scalars(older)]


def save_attempt(db: Session, learner: Learner, submission: Submission) -> Attempt:
    activity = submission.activity
    module = (
        f"{activity.topic}:{TASK_CODES[activity.task.kind]}"
        if isinstance(activity, TopicTrial)
        else activity.module
    )
    inputs = activity.model_dump(mode="json")
    key = str(submission.request_id)
    existing = select(Attempt).where(Attempt.learner_id == learner.id, Attempt.request_id == key)

    def replay(attempt: Attempt) -> Attempt:
        if attempt.module != module or type(activity).model_validate(attempt.inputs) != activity:
            raise HTTPException(409, "This request ID already belongs to a different trial.")
        return attempt

    old = db.scalar(existing)
    if old is not None:
        return replay(old)

    baseline = 6.0
    if isinstance(activity, Prediction) and activity.lab_run:
        parent = db.scalar(
            select(Attempt).where(
                Attempt.learner_id == learner.id,
                Attempt.request_id == str(activity.lab_run),
                Attempt.module.in_(("lab", "motor-lab")),
                Attempt.passed.is_(True),
            )
        )
        if parent is None:
            raise HTTPException(422, "Select a successful Lab trial from this learning record.")
        baseline = parent.inputs["volts"]

    result = evaluate(activity, baseline)
    attempt = Attempt(
        learner_id=learner.id,
        request_id=key,
        module=module,
        inputs=inputs,
        result=result.model_dump(mode="json"),
        passed=result.passed,
        recorded_at=datetime.now(UTC).isoformat(timespec="seconds"),
    )
    db.add(attempt)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        winner = db.scalar(existing)
        if winner is None:
            raise
        return replay(winner)
    return attempt
