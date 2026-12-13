"""Two Panda arms play spring-mounted percussion pads in MuJoCo."""

from copy import deepcopy
from dataclasses import dataclass
from pathlib import Path
import xml.etree.ElementTree as ET

import mujoco
import numpy as np


STEP = 0.002
MIN_GAP = 0.65
FIRST_BEAT = 0.40
PAD_XY = ((0.55, -0.42), (0.55, -0.19), (0.55, 0.19), (0.55, 0.42))
PAD_COLORS = ((0.24, 0.88, 0.71), (0.20, 0.65, 1.00), (1.00, 0.57, 0.18), (0.98, 0.31, 0.42))
DEFAULT_PROFILES = (
    {"stiffness": 2100.0, "damping": 18.0, "mass": 0.26, "contact_time": 0.011},
    {"stiffness": 1100.0, "damping": 12.0, "mass": 0.21, "contact_time": 0.019},
    {"stiffness": 540.0, "damping": 7.5, "mass": 0.17, "contact_time": 0.028},
    {"stiffness": 1500.0, "damping": 15.0, "mass": 0.23, "contact_time": 0.015},
)
PAD_HEAD_Z = 0.190
TIP_RADIUS = 0.016
TOUCH_Z = PAD_HEAD_Z + TIP_RADIUS
REST_Z = TOUCH_Z + 0.080
HOME = np.array([0., -0.25, 0., -1.8, 0., 1.55, -np.pi / 4])
ORIENTATION = np.array([[0., 1., 0.], [1., 0., 0.], [0., 0., -1.]])
STRIKE_LEAD = 0.22
STRIKE_BOTTOM = 0.068
STRIKE_RECOVER = 0.24
FORCE_TRIGGER = 0.15
IK_LIMIT = 0.00012


def numbers(values):
    return ' '.join(f'{float(value):.9g}' for value in values)


def camera(world, name, position, look_at, fovy):
    direction = np.asarray(look_at) - position
    direction /= np.linalg.norm(direction)
    right = np.cross(direction, [0, 0, 1])
    right /= np.linalg.norm(right)
    up = np.cross(right, direction)
    ET.SubElement(world, "camera", name=name, pos=numbers(position), xyaxes=numbers([*right, *up]), fovy=str(fovy))


def add_arms(source):
    world = source.find("worldbody")
    template = deepcopy(world.find("body"))
    world.remove(world.find("body"))
    assets = source.find("asset")
    assets.find("material[@name='white']").set("rgba", "0.95 0.91 0.83 1")
    assets.find("material[@name='off_white']").set("rgba", "0.83 0.83 0.77 1")
    source.remove(source.find("keyframe"))
    references = ("joint", "joint1", "joint2", "tendon", "body1", "body2")
    sections = {}
    for tag in ("contact", "actuator", "tendon", "equality"):
        sections[tag] = list(source.find(tag))
        for child in sections[tag]:
            source.find(tag).remove(child)

    for arm, y in enumerate((-0.355, 0.355)):
        prefix = f"arm{arm}_"
        body = deepcopy(template)
        body.set("pos", numbers((0, y, 0.033)))
        hand = body.find(".//body[@name='hand']")
        tip_point = (0.030 if arm == 0 else -0.030, 0.067, 0.226)
        ET.SubElement(hand, "site", name="tip_site", pos=numbers(tip_point), size="0.001", rgba="0 0 0 0")
        ET.SubElement(hand, "geom", name="stick_grip", type="capsule", fromto="0 0 0.037 0 0 0.106",
                      size="0.017", rgba="0.19 0.24 0.24 1", contype="0", conaffinity="0", mass="0.020")
        ET.SubElement(hand, "geom", name="stick_shaft", type="capsule",
                      fromto=numbers((0, 0, 0.088, *tip_point)), size="0.009",
                      rgba="0.88 0.70 0.46 1", contype="0", conaffinity="0", mass="0.032")
        ET.SubElement(hand, "geom", name="tip", type="sphere", pos=numbers(tip_point), size=str(TIP_RADIUS),
                      rgba="0.93 0.85 0.67 1", contype="2", conaffinity="4", mass="0.012",
                      friction="0.26 0.002 0.0001", group="0")
        for link in body.iter("body"):
            if link is not body:
                link.set("gravcomp", "1")
        for element in body.iter():
            if "name" in element.attrib:
                element.set("name", prefix + element.attrib["name"])
        world.append(body)

        for tag, children in sections.items():
            for child in children:
                copy = deepcopy(child)
                for element in copy.iter():
                    for key in ("name", *references):
                        if key in element.attrib:
                            element.set(key, prefix + element.attrib[key])
                if tag == "actuator" and copy.get("joint"):
                    gain = float(copy.get("gainprm"))
                    damping = gain * 0.024
                    copy.set("biasprm", numbers((0, -gain, -damping)))
                source.find(tag).append(copy)


def add_stage(source, profiles):
    visual = ET.SubElement(source, "visual")
    ET.SubElement(visual, "global", offwidth="1920", offheight="1080")
    ET.SubElement(visual, "quality", shadowsize="2048", offsamples="4")
    ET.SubElement(visual, "headlight", ambient="0.32 0.36 0.41", diffuse="0.48 0.51 0.55", specular="0.19 0.19 0.20")
    assets = source.find("asset")
    ET.SubElement(assets, "texture", name="sky", type="skybox", builtin="gradient", width="128", height="768",
                  rgb1="0.18 0.25 0.32", rgb2="0.04 0.075 0.11")
    ET.SubElement(assets, "material", name="deck", rgba="0.085 0.135 0.16 1", specular="0.38", shininess="0.35")
    ET.SubElement(assets, "material", name="rims", rgba="0.16 0.24 0.29 1", specular="0.65", shininess="0.50")
    world = source.find("worldbody")
    ET.SubElement(world, "light", name="key", directional="true", pos="1 -1 2", dir="-0.7 0.5 -1",
                  diffuse="0.56 0.53 0.46")
    ET.SubElement(world, "light", name="fill", directional="true", pos="-1 1 1", dir="0.6 -0.45 -1",
                  castshadow="false", diffuse="0.26 0.37 0.49")
    camera(world, "stage", np.array([1.85, -0.09, 1.01]), [0.28, 0, 0.35], 38)
    camera(world, "detail", np.array([1.26, -0.56, 0.63]), [0.53, -0.02, 0.235], 46)
    camera(world, "side", np.array([1.20, 0.67, 0.55]), [0.43, 0.0, 0.29], 47)
    fixed = {"contype": "0", "conaffinity": "0"}
    ET.SubElement(world, "geom", name="stage_platform", type="box", pos="0.31 0 -0.037",
                  size="0.67 0.70 0.037", material="deck", **fixed)
    ET.SubElement(world, "geom", name="stage_trim", type="box", pos="0.31 0 -0.074",
                  size="0.675 0.705 0.004", rgba="0.17 0.34 0.39 1", **fixed)
    ET.SubElement(world, "geom", name="floor", type="plane", pos="0 0 -0.57", size="6 6 0.08",
                  rgba="0.067 0.102 0.135 1", **fixed)
    for arm, y in enumerate((-0.355, 0.355)):
        ET.SubElement(world, "geom", name=f"base_{arm}", type="cylinder", pos=numbers((-0.015, y, 0.017)),
                      size="0.143 0.017", material="rims", **fixed)
    for pad, (xy, color, profile) in enumerate(zip(PAD_XY, PAD_COLORS, profiles)):
        x, y = xy
        ET.SubElement(world, "geom", name=f"pedestal_{pad}", type="cylinder", pos=numbers((x, y, 0.027)),
                      size="0.105 0.027", material="rims", **fixed)
        ET.SubElement(world, "geom", name=f"stand_{pad}", type="cylinder", pos=numbers((x, y, 0.089)),
                      size="0.032 0.065", rgba=numbers((*color, 1)), **fixed)
        ET.SubElement(world, "geom", name=f"rim_{pad}", type="cylinder", pos=numbers((x, y, 0.117)),
                      size="0.099 0.014", material="rims", **fixed)
        head = ET.SubElement(world, "body", name=f"pad_{pad}", pos=numbers((x, y, PAD_HEAD_Z - 0.009)), gravcomp="1")
        ET.SubElement(head, "joint", name=f"stroke_{pad}", type="slide", axis="0 0 1", range="-0.051 0.012",
                      stiffness=str(profile["stiffness"]), damping=str(profile["damping"]))
        ET.SubElement(head, "geom", name=f"head_{pad}", type="cylinder", size="0.087 0.009", mass=str(profile["mass"]),
                      rgba=numbers((*color, 1)), contype="4", conaffinity="2", priority="1",
                      solref=numbers((profile["contact_time"], 0.87)), solimp="0.90 0.96 0.006",
                      friction="0.26 0.002 0.0001")
        ET.SubElement(head, "geom", name=f"head_accent_{pad}", type="cylinder", pos="0 0 -0.0105",
                      size="0.092 0.003", rgba=numbers((*(0.65 * channel for channel in color), 1)), mass="0", **fixed)
        ET.SubElement(head, "geom", name=f"head_center_{pad}", type="cylinder", pos="0 0 0.0095",
                      size="0.026 0.0008", rgba=numbers((*(0.85 + 0.15 * channel for channel in color), 0.65)),
                      mass="0", **fixed)


def load_profiles(overrides):
    if overrides is None:
        overrides = ({},) * len(PAD_XY)
    if len(overrides) != len(PAD_XY):
        raise ValueError("Four pad profiles are required")
    profiles = []
    for default, override in zip(DEFAULT_PROFILES, overrides):
        if override.keys() - default.keys():
            raise ValueError(f"Unknown profile option: {override.keys() - default.keys()}")
        profile = {key: float(override.get(key, value)) for key, value in default.items()}
        if not all(np.isfinite(value) and value > 0 for value in profile.values()):
            raise ValueError("Pad mass, stiffness, damping and contact time must be positive")
        if profile["contact_time"] < 2 * STEP:
            raise ValueError("Contact time must be at least twice the integration step")
        profiles.append(profile)
    return tuple(profiles)


@dataclass
class Arm:
    qpos: np.ndarray
    dofs: np.ndarray
    limits: np.ndarray
    actuators: list
    gripper: int
    fingers: list
    site: int


def cubic(a, b, u, seconds, va=0, vb=0):
    """Hermite position and velocity for a segment of known duration."""
    u = float(np.clip(u, 0, 1))
    slope_a = seconds * va
    slope_b = seconds * vb
    delta = b - a
    p = a + u * (slope_a + u * (3 * delta - 2 * slope_a - slope_b + u * (-2 * delta + slope_a + slope_b)))
    v = (slope_a + u * (6 * delta - 4 * slope_a - 2 * slope_b + u * (-6 * delta + 3 * slope_a + 3 * slope_b))) / seconds
    return p, v


class Kit:
    def __init__(self, panda_dir, profiles=None):
        self.profiles = load_profiles(profiles)
        panda_dir = Path(panda_dir).resolve()
        source = ET.parse(panda_dir / "panda.xml").getroot()
        source.set("model", "beatlab")
        source.find("compiler").set("meshdir", str(panda_dir / "assets"))
        source.find("option").attrib.update(timestep=str(STEP), integrator="implicitfast", iterations="50")
        add_arms(source)
        add_stage(source, self.profiles)
        self.model = mujoco.MjModel.from_xml_string(ET.tostring(source, encoding="unicode"))
        self.data = mujoco.MjData(self.model)
        self._ik_data = mujoco.MjData(self.model)
        self._arms = [self._make_arm(arm) for arm in range(2)]
        self._tip_ids = {self.model.geom(f"arm{arm}_tip").id for arm in range(2)}
        self._head_ids = {self.model.geom(f"head_{pad}").id: pad for pad in range(4)}
        self._pad_addresses = np.array([self.model.jnt_qposadr[self.model.joint(f"stroke_{pad}").id] for pad in range(4)])
        self.forces = np.zeros(4)
        self.pad_displacements = np.zeros(4)
        self._wrench = np.zeros(6)
        self._poses = {}
        self._reset((0, 3))

    def _make_arm(self, arm):
        prefix = f"arm{arm}_"
        joint_ids = [self.model.joint(f"{prefix}joint{index}").id for index in range(1, 8)]
        return Arm(self.model.jnt_qposadr[joint_ids], self.model.jnt_dofadr[joint_ids], self.model.jnt_range[joint_ids],
                   [self.model.actuator(f"{prefix}actuator{index}").id for index in range(1, 8)],
                   self.model.actuator(f"{prefix}actuator8").id,
                   [self.model.joint(f"{prefix}finger_joint{index}").id for index in (1, 2)],
                   self.model.site(f"{prefix}tip_site").id)

    def inverse_kinematics(self, pad, z, seed):
        arm = self._arms[pad // 2]
        goal = np.array([*PAD_XY[pad], z])
        trial = self._ik_data
        trial.qpos[arm.qpos] = seed
        jacobian_pos = np.zeros((3, self.model.nv))
        jacobian_rot = np.zeros_like(jacobian_pos)
        regularizer = 0.002**2 * np.eye(6)
        weight = 0.24
        for _ in range(100):
            mujoco.mj_kinematics(self.model, trial)
            mujoco.mj_comPos(self.model, trial)
            position_error = goal - trial.site_xpos[arm.site]
            current = trial.site_xmat[arm.site].reshape(3, 3)
            rotation_error = 0.5 * np.cross(current.T, ORIENTATION.T).sum(axis=0)
            if np.linalg.norm(position_error) < IK_LIMIT and np.linalg.norm(rotation_error) < 0.001:
                return trial.qpos[arm.qpos].copy()
            mujoco.mj_jacSite(self.model, trial, jacobian_pos, jacobian_rot, arm.site)
            jacobian = np.vstack((jacobian_pos[:, arm.dofs], weight * jacobian_rot[:, arm.dofs]))
            error = np.r_[position_error, weight * rotation_error]
            delta = jacobian.T @ np.linalg.solve(jacobian @ jacobian.T + regularizer, error)
            trial.qpos[arm.qpos] = np.clip(trial.qpos[arm.qpos] + np.clip(delta, -0.15, 0.15),
                                         arm.limits[:, 0] + 0.02, arm.limits[:, 1] - 0.02)
        raise RuntimeError(f"Panda {pad // 2} could not reach pad {pad} at z={z:.3f}")

    def _pose(self, pad, z):
        key = (pad, z)
        if key not in self._poses:
            seed = HOME if z == REST_Z else self._pose(pad, REST_Z)
            self._poses[key] = self.inverse_kinematics(pad, z, seed)
        return self._poses[key]

    def _reset(self, pads):
        mujoco.mj_resetData(self.model, self.data)
        for arm, pad in zip(self._arms, pads):
            ready = self._pose(pad, REST_Z)
            self.data.qpos[arm.qpos] = ready
            self.data.ctrl[arm.actuators] = ready
            for finger in arm.fingers:
                self.data.qpos[self.model.jnt_qposadr[finger]] = 0.008
            self.data.ctrl[arm.gripper] = 51
        mujoco.mj_forward(self.model, self.data)
        self.forces.fill(0)
        self.pad_displacements.fill(0)

    def _prepare(self, event):
        pad, beat, action = event["pad"], event["time"], event["action"]
        depth = 0.011 + 0.029 * action
        high = self._pose(pad, REST_Z)
        touch = self._pose(pad, TOUCH_Z)
        low = self._pose(pad, TOUCH_Z - depth)
        strike_velocity = (low - touch) * ((0.21 + 0.49 * action) / depth)
        return beat, high, touch, low, strike_velocity

    @staticmethod
    def _target(clock, score, cursor, idle):
        if not score:
            return idle, 0
        beat, high, touch, low, strike_velocity = score[cursor]
        relative = clock - beat
        if relative < -STRIKE_LEAD:
            if cursor == 0:
                return high, 0
            previous_time, previous_high, *_ = score[cursor - 1]
            start = previous_time + STRIKE_RECOVER
            travel = beat - STRIKE_LEAD - start
            return cubic(previous_high, high, (clock - start) / travel, travel)
        if relative < 0:
            return cubic(high, touch, (relative + STRIKE_LEAD) / STRIKE_LEAD, STRIKE_LEAD, vb=strike_velocity)
        if relative < STRIKE_BOTTOM:
            return cubic(touch, low, relative / STRIKE_BOTTOM, STRIKE_BOTTOM, va=strike_velocity)
        travel = STRIKE_RECOVER - STRIKE_BOTTOM
        return cubic(low, high, (relative - STRIKE_BOTTOM) / travel, travel)

    def _normal_forces(self):
        self.forces.fill(0)
        for index, contact in enumerate(self.data.contact):
            first, second = contact.geom
            if first in self._tip_ids and second in self._head_ids:
                pad = self._head_ids[second]
            elif second in self._tip_ids and first in self._head_ids:
                pad = self._head_ids[first]
            else:
                continue
            mujoco.mj_contactForce(self.model, self.data, index, self._wrench)
            self.forces[pad] += max(0, self._wrench[0])
        self.pad_displacements[:] = self.data.qpos[self._pad_addresses]

    def play(self, events, on_step=None, duration=None):
        """Reset and play the requested percussion hits, returning measurements in input order."""
        by_arm = [[], []]
        by_pad = [[], [], [], []]
        metrics = []
        for item in events:
            pad, beat, action = int(item["pad"]), float(item["time"]), float(item["action"])
            if pad != item["pad"] or pad not in range(4):
                raise ValueError("Event pad must be an integer from 0 through 3")
            if not np.isfinite(beat) or beat < FIRST_BEAT or not 0 <= action <= 1:
                raise ValueError(f"Start events at {FIRST_BEAT:g} s or later with actions from 0 through 1")
            row = {**item, "pad": pad, "time": beat, "action": action, "onset": None, "impulse": 0.,
                   "peak": 0., "contact_s": 0., "deflection_mm": 0.}
            metrics.append(row)
            by_arm[pad // 2].append(row)
            by_pad[pad].append(row)
        for score in by_arm:
            score.sort(key=lambda event: event["time"])
            if any(right["time"] - left["time"] < MIN_GAP - 1e-9 for left, right in zip(score, score[1:])):
                raise ValueError(f"Leave at least {MIN_GAP:g} s between strikes by the same arm")
        base_duration = max((row["time"] for row in metrics), default=0.0) + 0.32
        if duration is None:
            duration = base_duration
        elif not np.isfinite(duration) or duration < base_duration:
            raise ValueError("Playback duration must include the rebound after the last strike")

        initial_pads = [score[0]["pad"] if score else (0, 3)[index] for index, score in enumerate(by_arm)]
        self._reset(initial_pads)
        prepared = [[self._prepare(event) for event in score] for score in by_arm]
        idle = [self._pose(pad, REST_Z) for pad in initial_pads]
        cursors = [0, 0]
        for index in range(round(duration / STEP)):
            clock = index * STEP
            for arm_index, arm in enumerate(self._arms):
                score = prepared[arm_index]
                cursor = cursors[arm_index]
                if cursor + 1 < len(score) and clock > score[cursor][0] + STRIKE_RECOVER:
                    cursor += 1
                    cursors[arm_index] = cursor
                desired, velocity = self._target(clock, score, cursor, idle[arm_index])
                self.data.ctrl[arm.actuators] = desired + 0.022 * velocity
            mujoco.mj_step(self.model, self.data)
            self._normal_forces()
            t = float(self.data.time)
            for pad, rows in enumerate(by_pad):
                for row in rows:
                    if not row["time"] - 0.105 <= t <= row["time"] + 0.25:
                        continue
                    force = float(self.forces[pad])
                    row["peak"] = max(row["peak"], force)
                    row["impulse"] += force * STEP
                    row["deflection_mm"] = max(row["deflection_mm"], float(-1000 * self.pad_displacements[pad]))
                    if force >= FORCE_TRIGGER:
                        row["contact_s"] += STEP
                        if row["onset"] is None:
                            row["onset"] = t
            if on_step is not None:
                on_step(self)
        for row in metrics:
            for key in ("onset", "impulse", "peak", "contact_s", "deflection_mm"):
                if row[key] is not None:
                    row[key] = round(row[key], 6)
            row["onset_error_s"] = None if row["onset"] is None else round(row["onset"] - row["time"], 6)
        return metrics
