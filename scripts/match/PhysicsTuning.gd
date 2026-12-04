class_name PhysicsTuning
extends Resource

## Data-driven baseline parameters for Touchline '98 simulation, camera, and input.
## Values not directly measured from the 6 reference images are marked as tunable baselines.

@export_group("Pitch Geometry (meters)")
@export var pitch_length: float = 105.0
@export var pitch_width: float = 68.0
@export var goal_width: float = 7.32
@export var goal_height: float = 2.44
@export var goal_depth: float = 2.20
@export var post_radius: float = 0.08
@export var penalty_area_depth: float = 16.5
@export var penalty_area_width: float = 40.32
@export var goal_area_depth: float = 5.5
@export var goal_area_width: float = 18.32
@export var penalty_spot_dist: float = 11.0
@export var center_circle_radius: float = 9.15

@export_group("Ball Physics (tunable baselines)")
@export var ball_radius: float = 0.11
@export var gravity: float = 9.81
@export var grass_roll_drag: float = 1.35
@export var rain_roll_drag_mult: float = 1.26
@export var air_drag: float = 0.28
@export var magnus_coeff: float = 0.045
@export var ground_bounce_restitution: float = 0.62
@export var post_restitution: float = 0.78
@export var net_damping: float = 0.18
@export var swept_substeps: int = 4

@export_group("Passing & Shooting")
@export var ground_pass_min_speed: float = 13.5
@export var ground_pass_max_speed: float = 23.0
@export var through_pass_min_speed: float = 14.5
@export var through_pass_max_speed: float = 24.5
@export var loft_pass_min_speed: float = 16.0
@export var loft_pass_max_speed: float = 27.5
@export var shot_min_speed: float = 18.5
@export var shot_max_speed: float = 33.5
@export var shot_max_charge_s: float = 0.55
@export var pass_max_charge_s: float = 0.45

@export_group("Player Movement & Touch")
@export var base_jog_speed: float = 6.2
@export var base_sprint_speed: float = 7.9
@export var turn_inertia_rate: float = 10.5
@export var dribble_touch_interval_s: float = 0.24
@export var dribble_touch_dist: float = 0.85
@export var sprint_knock_dist: float = 1.40
@export var slide_tackle_speed: float = 10.2
@export var slide_tackle_duration_s: float = 0.48
@export var slide_recovery_s: float = 0.55
@export var stumble_recovery_s: float = 0.42
@export var first_touch_error_base: float = 0.45

@export_group("Input & Controls")
@export var input_buffer_ms: float = 120.0
@export var stick_deadzone: float = 0.16

@export_group("Broadcast Camera")
@export var cam_classic_height: float = 15.5
@export var cam_classic_z_offset: float = 28.0
@export var cam_classic_fov: float = 40.0
@export var cam_wide_height: float = 17.8
@export var cam_wide_z_offset: float = 33.0
@export var cam_wide_fov: float = 44.0
@export var cam_close_height: float = 12.8
@export var cam_close_z_offset: float = 23.5
@export var cam_close_fov: float = 38.0
@export var cam_follow_smooth: float = 4.6
@export var cam_lookahead_m: float = 5.5
