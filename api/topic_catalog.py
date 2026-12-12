"""Teaching fixtures for the model benches. All instrument readings come from the Lab models."""

from collections.abc import Callable
from dataclasses import asdict, dataclass
from typing import Literal

from .energy import SolarSettings, equilibrium_kelvin, solar_readings, tungsten_ohms
from .mechanics import (
    GearSettings,
    LiftSettings,
    PendulumSettings,
    gear_preview,
    lift_preview,
    pendulum_preview,
)

TopicId = Literal["pendulum", "gears", "hydraulics", "bulb", "solar"]


@dataclass(frozen=True)
class Part:
    id: str
    name: str
    station: str
    detail: str


@dataclass(frozen=True)
class Sweep:
    variable: str
    unit: str
    quantity: str
    output_unit: str
    settings: tuple[float, ...]
    reference: float
    conditions: str
    measure: Callable[[float], float]


@dataclass(frozen=True)
class Case:
    incident: str
    probes: dict[str, str]
    readings: Callable[[], dict[str, str]]
    hypotheses: dict[str, str]
    cause: str
    evidence: tuple[str, str]
    explanation: str


@dataclass(frozen=True)
class Lesson:
    parts: tuple[Part, Part, Part]
    question: str
    answer: str
    connections: tuple[tuple[str, str], ...]
    assembly: str
    sweep: Sweep
    case: Case

    def public(self):
        sweep = self.sweep
        return {
            "parts": [asdict(p) for p in self.parts],
            "question": self.question,
            "assembly": self.assembly,
            "sweep": {
                "variable": sweep.variable,
                "unit": sweep.unit,
                "quantity": sweep.quantity,
                "output_unit": sweep.output_unit,
                "settings": sweep.settings,
                "reference": sweep.reference,
                "conditions": sweep.conditions,
            },
            "case": {
                "incident": self.case.incident,
                "probes": self.case.probes,
                "hypotheses": self.case.hypotheses,
            },
        }


def period(length: float) -> float:
    settings = PendulumSettings(length_m=length, angle_deg=15, mass_g=150, world="earth")
    return pendulum_preview(settings)["period_s"]


def gears(teeth: int):
    return gear_preview(GearSettings(driver=12, driven=teeth, rpm=90, torque_nm=0.5, idler=False))


def lift(effort: int, ram: int = 20):
    return lift_preview(
        LiftSettings(input_cm2=2, ram_cm2=ram, effort_n=effort, load_kg=40, volume_ml=0)
    )


def lamp_power(volts: float) -> float:
    return volts**2 / tungsten_ohms(equilibrium_kelvin(volts))


def panel(shade: int):
    settings = SolarSettings(irradiance=1000, tilt=45, elevation=45, shade=shade, cell_c=25)
    return solar_readings(settings, settings.tilt)


def pendulum_case():
    return {
        "length": "1.00 m from pivot to bob centre",
        "timer": f"{10 * period(1):.2f} s for ten swings",
        "mass": "150 g on the balance",
    }


def gear_case():
    return {
        "teeth": "12 input / 24 output; no idler",
        "output": f"{gears(24)['output_rpm']:+.1f} rpm",
        "input": "+90.0 rpm",
    }


def lift_case():
    actual = lift(50, ram=12)
    return {
        "bore": "12 cm² ram face",
        "force": f"{actual['capacity_n']:.0f} N capacity; {40 * 9.81:.1f} N load",
        "pump": f"{actual['available_kpa']:.0f} kPa available",
    }


def bulb_case():
    return {
        "voltage": "3.00 V across the lit lamp",
        "power": f"{lamp_power(3):.2f} W after settling",
        "cold": f"{tungsten_ohms(300):.2f} Ω isolated at 300 K",
    }


def solar_case():
    reading = panel(50)
    return {
        "light": f"{reading['plane']:.0f} W/m² incident; {reading['effective']:.0f} W/m² at cells",
        "power": f"{reading['watts']:.1f} W DC",
        "temperature": "25 °C cell temperature",
    }


TOPICS: dict[TopicId, Lesson] = {
    "pendulum": Lesson(
        (
            Part(
                "pivot",
                "Pivot bearing",
                "Fixed support",
                "The bearing fixes the suspension point while allowing the string to swing.",
            ),
            Part(
                "string",
                "Suspension string",
                "Suspension span",
                "Its effective length runs from the pivot to the bob’s centre. Increasing it slows the swing.",
            ),
            Part(
                "bob",
                "Brass bob",
                "Free end",
                "Gravity pulls on this mass. Changing mass changes energy, but not the ideal period.",
            ),
        ),
        "Which component sets the distance from the pivot to the bob?",
        "string",
        (("pivot", "string"), ("string", "bob")),
        "Suspend the bob from the bearing using the string.",
        Sweep(
            "String length",
            "m",
            "Swing period",
            "s",
            tuple(i / 20 for i in range(5, 41)),
            0.5,
            "Earth gravity, 150 g bob, released from 15°. Time one full swing.",
            period,
        ),
        Case(
            f"A 0.50 m timing rig should take {10 * period(0.5):.2f} s for ten swings on Earth at 15°. This rig runs slow.",
            {"length": "Measure effective length", "timer": "Time ten swings", "mass": "Weigh the bob"},
            pendulum_case,
            {
                "mass": "A heavier bob",
                "length": "An overlong suspension",
                "gravity": "Stronger gravity",
            },
            "length",
            ("length", "timer"),
            "The measured suspension is twice the specified length. The period grows by √2.",
        ),
    ),
    "gears": Lesson(
        (
            Part(
                "driver",
                "Input gear",
                "Drive shaft",
                "The brass wheel receives the input torque and speed.",
            ),
            Part(
                "idler",
                "Idler gear",
                "Intermediate shaft",
                "This wheel adds a second external mesh. It reverses direction again without changing the end-to-end reduction.",
            ),
            Part(
                "driven",
                "Output gear",
                "Load shaft",
                "Its tooth count relative to the input sets output speed and torque.",
            ),
        ),
        "Which wheel restores the input direction without changing the end-to-end reduction?",
        "idler",
        (("driver", "idler"), ("idler", "driven")),
        "Build a three-wheel train. Mesh neighbouring wheels so input and output turn in the same direction.",
        Sweep(
            "Output teeth",
            "teeth",
            "Output speed magnitude",
            "rpm",
            (18, 24, 36, 48),
            36,
            "12-tooth driver at +90 rpm, two external gears and no losses. Compare speed magnitudes.",
            lambda x: abs(gears(int(x))["output_rpm"]),
        ),
        Case(
            "A 12:36 pair should deliver −30 rpm from +90 rpm. The output is turning too fast.",
            {
                "teeth": "Count the meshing teeth",
                "output": "Measure output speed",
                "input": "Measure input speed",
            },
            gear_case,
            {
                "idler": "An extra idler",
                "wheel": "A smaller output gear was fitted",
                "slow": "A slower input shaft",
            },
            "wheel",
            ("teeth", "output"),
            "The fitted 24-tooth output makes a 2:1 reduction rather than 3:1. At +90 rpm it gives −45 rpm.",
        ),
    ),
    "hydraulics": Lesson(
        (
            Part(
                "pump",
                "Pump piston",
                "Input cylinder",
                "Applied force divided by the pump area sets the available pressure.",
            ),
            Part(
                "hose",
                "Pressure hose",
                "Fluid passage",
                "The sealed line transmits pressure and displaced oil from the pump to the ram.",
            ),
            Part(
                "ram",
                "Lifting ram",
                "Load cylinder",
                "Fluid pressure acts on the ram face. A larger face produces more force but less travel for the same oil volume.",
            ),
        ),
        "Which component carries displaced oil between the two cylinders?",
        "hose",
        (("pump", "hose"), ("hose", "ram")),
        "Join the pump to the ram through the sealed pressure hose.",
        Sweep(
            "Pump effort",
            "N",
            "Available lifting force",
            "N",
            tuple(range(0, 151, 10)),
            50,
            "2 cm² pump, 20 cm² ram. Compare available force, not actual motion under load.",
            lambda x: lift(int(x))["capacity_n"],
        ),
        Case(
            "The lift is specified for a 20 cm² ram and a 2 cm² pump. A 50 N stroke should raise 40 kg, but this unit holds still.",
            {
                "bore": "Gauge the ram area",
                "force": "Compare capacity and weight",
                "pump": "Read pump pressure",
            },
            lift_case,
            {
                "stop": "Ram at its upper stop",
                "ram": "An undersized ram was fitted",
                "effort": "No pump effort",
            },
            "ram",
            ("bore", "force"),
            "The 12 cm² ram can supply only 300 N at this pressure, below the load’s 392.4 N weight.",
        ),
    ),
    "bulb": Lesson(
        (
            Part(
                "base",
                "Screw base",
                "Socket contacts",
                "The centre contact and threaded shell connect opposite ends of the filament to the supply.",
            ),
            Part(
                "filament",
                "Tungsten filament",
                "Lead supports",
                "The coiled tungsten wire heats up electrically. Its resistance increases as it becomes incandescent.",
            ),
            Part(
                "glass",
                "Glass envelope",
                "Envelope seal",
                "The envelope seals around the base and keeps oxygen away from the hot filament.",
            ),
        ),
        "Which component changes resistance as electrical heating makes it glow?",
        "filament",
        (("base", "filament"), ("base", "glass")),
        "Connect the filament leads to the base contacts and seal the envelope to the base.",
        Sweep(
            "Supply voltage",
            "V",
            "Settled electrical power",
            "W",
            tuple(i / 4 for i in range(25)),
            3,
            "Use the 6 V / 3 W tungsten lamp. Let the filament reach thermal equilibrium at each voltage.",
            lamp_power,
        ),
        Case(
            "A 6 V / 3 W lamp glows dimly after settling. Determine whether the supply, filament continuity or switching transient explains it.",
            {
                "voltage": "Probe lamp terminals",
                "power": "Measure settled power",
                "cold": "Measure isolated cold resistance",
            },
            bulb_case,
            {
                "open": "An open filament",
                "warmup": "A normal switch-on transient",
                "supply": "Insufficient terminal voltage",
            },
            "supply",
            ("voltage", "power"),
            "The lamp has continuity and receives only half its rated voltage. Its settled power is below 3 W.",
        ),
    ),
    "solar": Lesson(
        (
            Part(
                "frame",
                "Frame and hinge",
                "Pivot mount",
                "The frame supports the laminate and the hinge sets its angle to the beam.",
            ),
            Part(
                "cells",
                "Silicon cells",
                "Illuminated face",
                "Absorbed photons generate charge carriers. The metal fingers collect current from the cells.",
            ),
            Part(
                "junction",
                "Junction box",
                "Rear output",
                "The rear junction collects the cell connections and carries DC power to the output leads.",
            ),
        ),
        "Which component converts absorbed light into electric charge carriers?",
        "cells",
        (("frame", "cells"), ("cells", "junction")),
        "Seat the cell laminate in its frame and connect its output to the rear junction box.",
        Sweep(
            "Uniform shade",
            "%",
            "Available DC power",
            "W",
            tuple(range(0, 101, 5)),
            0,
            "100 W panel aimed at a 1,000 W/m² direct beam with cells at 25 °C.",
            lambda x: panel(int(x))["watts"],
        ),
        Case(
            "An aligned 100 W module produces half its rated power at reference sun. Find where the loss occurs.",
            {
                "light": "Compare face and cell irradiance",
                "power": "Read the DC wattmeter",
                "temperature": "Measure cell temperature",
            },
            solar_case,
            {
                "heat": "Overheated cells",
                "filter": "A uniform filter covers the cells",
                "angle": "The frame faces away from the beam",
            },
            "filter",
            ("light", "power"),
            "The face receives the full beam but only half reaches the cells, accounting for the 50 W output at 25 °C.",
        ),
    ),
}
