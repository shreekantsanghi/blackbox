"""Validate and grade an instrument's inspection, assembly, prediction and diagnostic trials."""

from typing import Annotated, Literal

from pydantic import Field, model_validator

from .records import Input, Plot, Result
from .topic_catalog import TOPICS, Lesson, TopicId


class Inspect(Input):
    kind: Literal["explore"]
    part: str


class Build(Input):
    kind: Literal["construct"]
    slots: tuple[str | None, str | None, str | None]
    connections: list[tuple[str, str]] = Field(max_length=3)


class Predict(Input):
    kind: Literal["what-if"]
    setting: float
    prediction: Literal["rise", "fall", "same"]


class Diagnose(Input):
    kind: Literal["investigate"]
    hypothesis: str
    cause: str
    evidence: list[str] = Field(max_length=3)


class TopicTrial(Input):
    module: Literal["topic"]
    topic: TopicId
    task: Annotated[Inspect | Build | Predict | Diagnose, Field(discriminator="kind")]

    @model_validator(mode="after")
    def valid_for_instrument(self):
        lesson = TOPICS[self.topic]
        task = self.task
        parts = {part.id for part in lesson.parts}
        if isinstance(task, Inspect) and task.part not in parts:
            raise ValueError("Unknown component for this instrument.")
        if isinstance(task, Build):
            placed = [p for p in task.slots if p is not None]
            if not set(placed) <= parts or len(placed) != len(set(placed)):
                raise ValueError("Place each instrument component at most once.")
            links = [frozenset(pair) for pair in task.connections]
            if len(set(links)) != len(links) or any(
                len(link) != 2 or not link <= set(placed) for link in links
            ):
                raise ValueError("Each connection must join two distinct, placed components once.")
        if isinstance(task, Predict) and task.setting not in lesson.sweep.settings:
            raise ValueError("Choose a supported instrument setting.")
        if isinstance(task, Diagnose):
            if (
                not {task.hypothesis, task.cause} <= lesson.case.hypotheses.keys()
                or not set(task.evidence) <= lesson.case.probes.keys()
            ):
                raise ValueError("Unknown hypothesis or measurement for this case.")
            if len(set(task.evidence)) != len(task.evidence):
                raise ValueError("Cite each measurement once.")
        return self


def build_result(task: Build, lesson: Lesson) -> Result:
    parts = {p.id: p for p in lesson.parts}
    seats = all(part == station.id for part, station in zip(task.slots, lesson.parts, strict=True))
    links = {frozenset(pair) for pair in task.connections}
    connected = links == {frozenset(pair) for pair in lesson.connections}
    passed = seats and connected
    return Result(
        passed=passed,
        headline="Assembly connected" if passed else "Check the assembly",
        detail=lesson.assembly
        if seats
        else "Check each part against the function of its station, then test its connections.",
        readings={
            **{
                p.station: parts[key].name if key else "Empty"
                for p, key in zip(lesson.parts, task.slots, strict=True)
            },
            "Connections": "; ".join(f"{parts[a].name} ↔ {parts[b].name}" for a, b in task.connections)
            or "None",
        },
    )


def topic_result(trial: TopicTrial) -> Result:
    lesson = TOPICS[trial.topic]
    task = trial.task
    if isinstance(task, Inspect):
        part = next(p for p in lesson.parts if p.id == task.part)
        passed = part.id == lesson.answer
        return Result(
            passed=passed,
            headline="Component identified" if passed else "Inspect another component",
            detail=part.detail,
            readings={"Observation": lesson.question, "Selected": part.name},
        )
    if isinstance(task, Build):
        return build_result(task, lesson)
    if isinstance(task, Predict):
        sweep = lesson.sweep
        curve = {x: sweep.measure(x) for x in sweep.settings}
        before, after = curve[sweep.reference], curve[task.setting]
        direction = "rise" if after > before else "fall" if after < before else "same"
        passed = task.setting != sweep.reference and direction == task.prediction
        detail = (
            sweep.conditions
            if task.setting != sweep.reference
            else "Change the reference setting to test a prediction."
        )
        return Result(
            passed=passed,
            headline="Prediction matches the readings" if passed else "Compare the two readings",
            detail=detail,
            readings={
                "Reference": f"{before:.3f} {sweep.output_unit}",
                "Trial": f"{after:.3f} {sweep.output_unit}",
            },
            plot=Plot(
                x_label=f"{sweep.variable} ({sweep.unit})",
                y_label=f"{sweep.quantity} ({sweep.output_unit})",
                points=list(curve.items()),
                baseline=(sweep.reference, before),
                trial=(task.setting, after),
            ),
        )
    case = lesson.case
    supported = set(case.evidence) <= set(task.evidence)
    passed = task.cause == case.cause and supported
    readings = case.readings()
    return Result(
        passed=passed,
        headline="Root cause supported" if passed else "Recheck the case evidence",
        detail=case.explanation
        if passed
        else "Cite a measurement locating the problem and a measurement showing its effect. Check these against your hypothesis.",
        readings={
            "Initial hypothesis": case.hypotheses[task.hypothesis],
            "Final diagnosis": case.hypotheses[task.cause],
            **{case.probes[e]: readings[e] for e in task.evidence},
        },
    )
