//! The scene's beats, shared by every art style.
//!
//! Each style spawns its own art and tags the moving pieces with [`Part`].
//! Everything here (character animation, camera moves, captions, the
//! celebration) is computed from the current [`Phase`] and how long we've been
//! in it, so all three styles play exactly the same scene.

use bevy::prelude::*;
use std::f32::consts::PI;

pub struct StoryPlugin;

impl Plugin for StoryPlugin {
    fn build(&self, app: &mut App) {
        app.init_resource::<Story>()
            .init_resource::<StageMap>()
            .add_systems(Startup, setup_ui)
            .add_systems(
                Update,
                (
                    advance_story,
                    animate_parts,
                    move_camera,
                    update_captions,
                    spawn_effects,
                    move_effects,
                )
                    .chain()
                    .in_set(StorySet),
            );
    }
}

#[derive(SystemSet, Clone, PartialEq, Eq, Hash, Debug)]
pub struct StorySet;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Phase {
    /// Waiting for the style's art to finish loading.
    Loading,
    Intro,
    Point,
    ZoomIn,
    Wiping,
    Clean,
    ZoomOut,
    Celebrate,
    Done,
}

#[derive(Resource)]
pub struct Story {
    pub phase: Phase,
    /// Seconds since the current phase began.
    pub t: f32,
    /// Seconds since the scene started.
    pub clock: f32,
    /// Set by the wipe puzzle when the filter is clean enough.
    pub cleaned: bool,
    /// Set by the style once its art is ready.
    pub ready: bool,
    /// Set when the player asks to play again.
    pub restart: bool,
}

impl Default for Story {
    fn default() -> Self {
        Story { phase: Phase::Loading, t: 0.0, clock: 0.0, cleaned: false, ready: false, restart: false }
    }
}

impl Story {
    fn go(&mut self, p: Phase) {
        self.phase = p;
        self.t = 0.0;
    }
}

/// Every moving piece in the scene. Each style maps its own art onto these.
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
pub enum Role {
    Reid,
    ReidHead,
    ReidEyelids,
    ReidArmPoint,
    ReidArmBack,
    ReidLegFront,
    ReidLegBack,
    Ruby,
    RubyHead,
    RubyEar,
    RubyTail,
    RubyTongue,
    RubyEyelids,
    CatSeg(u8),
    CatHead,
    Caterpillar,
    Ac,
    AcFlap,
    AcLightOn,
    AcLightOff,
}

/// An animated piece. `rest` is its pose as authored; the animation is applied
/// as an offset from it, in screen terms, so 2D and 3D share the same code.
#[derive(Component)]
pub struct Part {
    pub role: Role,
    pub rest: Transform,
    /// Rotation axis, in the parent's space, that turns the piece within the
    /// screen plane (counter-clockwise as seen by the camera).
    pub spin_axis: Vec3,
    /// One stage pixel to the right / up, in the parent's space.
    pub right: Vec3,
    pub up: Vec3,
    /// Axis for the AC flap to swing open (3D only).
    pub hinge_axis: Option<Vec3>,
    /// The caterpillar segment's parent role, if it is itself animated: the
    /// wave is absolute, so we subtract what the parent already moved.
    pub parent_role: Option<Role>,
}

/// How the style's camera and stage relate, filled in by the style.
#[derive(Resource, Default)]
pub struct StageMap {
    /// Camera poses: wide shot and close-up on the AC.
    pub wide: Option<CamPose>,
    pub close: Option<CamPose>,
    /// The AC grille's corners in world space (where the dust goes).
    pub grille: Vec<Vec3>,
    /// Where cool air comes out of the AC, in world space.
    pub vent: Vec3,
}

#[derive(Clone, Copy, Debug)]
pub struct CamPose {
    pub transform: Transform,
    /// Orthographic scale for 2D, ignored in 3D.
    pub scale: f32,
}

#[derive(Component)]
pub struct MainCamera;

fn ease(x: f32) -> f32 {
    let x = x.clamp(0.0, 1.0);
    x * x * (3.0 - 2.0 * x)
}

pub const WALK_IN: f32 = 2.6;
const ZOOM_TIME: f32 = 1.4;

fn advance_story(
    time: Res<Time>,
    mut story: ResMut<Story>,
    keys: Res<ButtonInput<KeyCode>>,
    mouse: Res<ButtonInput<MouseButton>>,
    touches: Res<Touches>,
    pads: Query<&Gamepad>,
    args: Res<crate::Args>,
) {
    let dt = time.delta_secs();
    story.t += dt;
    story.clock += dt;
    let pressed = keys.just_pressed(KeyCode::Space)
        || keys.just_pressed(KeyCode::Enter)
        || mouse.just_pressed(MouseButton::Left)
        || touches.any_just_pressed()
        || pads.iter().any(|p| p.get_just_pressed().next().is_some());
    let t = story.t;
    match story.phase {
        Phase::Loading if story.ready => story.go(Phase::Intro),
        Phase::Intro if t > WALK_IN + 1.6 => story.go(Phase::Point),
        Phase::Point if t > 3.6 => story.go(Phase::ZoomIn),
        Phase::ZoomIn if t > ZOOM_TIME => story.go(Phase::Wiping),
        Phase::Wiping if story.cleaned => story.go(Phase::Clean),
        Phase::Clean if t > 1.2 => story.go(Phase::ZoomOut),
        Phase::ZoomOut if t > ZOOM_TIME => story.go(Phase::Celebrate),
        Phase::Celebrate if t > 5.0 => story.go(Phase::Done),
        Phase::Done if pressed && t > 0.5 && !args.auto => {
            story.restart = true;
            story.cleaned = false;
            story.clock = 0.0;
            story.go(Phase::Intro);
        }
        _ => {}
    }
}

/// Per-role offset in stage pixels (x right, y up) and rotation in degrees.
fn pose(role: Role, story: &Story) -> (Vec2, f32) {
    let ph = story.phase;
    let t = story.t;
    let g = story.clock;
    let party = matches!(ph, Phase::Celebrate | Phase::Done);
    let walking = ph == Phase::Intro && t < WALK_IN;
    match role {
        Role::Reid => {
            let mut dx = 0.0;
            let mut dy = (g * 2.2).sin() * 2.0;
            if ph == Phase::Intro || ph == Phase::Loading {
                dx = -900.0 * (1.0 - ease(t / WALK_IN));
                if ph == Phase::Loading {
                    dx = -900.0;
                }
            }
            if walking {
                dy = (g * 11.0).sin().abs() * 9.0;
            }
            if party {
                dy = (g * 6.5).sin().max(0.0) * 34.0;
            }
            (Vec2::new(dx, dy), 0.0)
        }
        Role::ReidLegFront | Role::ReidLegBack => {
            let s = if role == Role::ReidLegFront { 1.0 } else { -1.0 };
            let a = if walking { (g * 11.0).sin() * 22.0 * s } else { 0.0 };
            (Vec2::ZERO, a)
        }
        Role::ReidArmBack => {
            let a = if walking {
                -(g * 11.0).sin() * 18.0
            } else if party {
                -40.0 - (g * 8.0).sin() * 14.0
            } else {
                0.0
            };
            (Vec2::ZERO, a)
        }
        Role::ReidArmPoint => {
            let a = match ph {
                Phase::Intro if walking => (g * 11.0).sin() * 18.0,
                Phase::Point => 128.0 * ease(t / 0.6),
                Phase::ZoomIn | Phase::Wiping | Phase::Clean => 128.0,
                Phase::ZoomOut => 128.0 + 12.0 * ease(t / ZOOM_TIME),
                Phase::Celebrate | Phase::Done => 140.0 + (g * 8.0).sin() * 22.0,
                _ => 0.0,
            };
            (Vec2::ZERO, a)
        }
        Role::ReidHead => {
            let a = match ph {
                Phase::Point | Phase::ZoomIn => 7.0 * ease(t / 0.5),
                _ if party => (g * 5.0).sin() * 7.0,
                _ => (g * 1.3).sin() * 2.0,
            };
            (Vec2::ZERO, a)
        }
        Role::Ruby => {
            let dy = if party { (g * 7.0).sin().max(0.0) * 16.0 } else { (g * 9.0).sin() * 1.5 };
            (Vec2::new(0.0, dy), 0.0)
        }
        Role::RubyHead => {
            let a = if party { (g * 4.5).sin() * 9.0 } else { -3.0 + (g * 9.0).sin() * 1.5 };
            (Vec2::ZERO, a)
        }
        Role::RubyEar => {
            let a = if party { (g * 9.0).sin() * 12.0 } else { (g * 2.0).sin() * 3.0 };
            (Vec2::ZERO, a)
        }
        Role::RubyTail => {
            let a = if party { (g * 16.0).sin() * 28.0 } else { (g * 3.0).sin() * 12.0 };
            (Vec2::ZERO, a)
        }
        Role::RubyTongue => {
            let a = if party { (g * 6.0).sin() * 4.0 } else { (g * 9.0).sin() * 7.0 };
            (Vec2::ZERO, a)
        }
        Role::CatSeg(i) => {
            let (speed, amp) = if party { (9.0, 16.0) } else { (3.0, 7.0) };
            let dy = (g * speed - i as f32 * 0.8).sin().max(0.0) * amp;
            (Vec2::new(0.0, dy), 0.0)
        }
        Role::CatHead => {
            let (speed, amp) = if party { (9.0, 16.0) } else { (3.0, 7.0) };
            let dy = (g * speed + 0.8).sin().max(0.0) * amp;
            let a = if party { (g * 5.0).sin() * 10.0 } else { (g * 1.5).sin() * 4.0 };
            (Vec2::new(0.0, dy), a)
        }
        _ => (Vec2::ZERO, 0.0),
    }
}

fn animate_parts(story: Res<Story>, mut parts: Query<(&Part, &mut Transform, Option<&mut Visibility>)>) {
    let g = story.clock;
    let ac_on = matches!(story.phase, Phase::Celebrate | Phase::Done)
        || (story.phase == Phase::ZoomOut && story.t > 0.4);
    for (part, mut tf, vis) in &mut parts {
        let (mut off, deg) = pose(part.role, &story);
        if let Some(pr) = part.parent_role {
            if matches!(part.role, Role::CatSeg(_) | Role::CatHead) {
                off -= pose(pr, &story).0;
            }
        }
        let mut t = part.rest;
        t.translation += part.right * off.x + part.up * off.y;
        t.rotation = Quat::from_axis_angle(part.spin_axis, deg * PI / 180.0) * part.rest.rotation;
        if part.role == Role::AcFlap {
            let open = if ac_on { ease(if story.phase == Phase::ZoomOut { story.t - 0.4 } else { 1.0 }) } else { 0.0 };
            match part.hinge_axis {
                Some(axis) => {
                    t.rotation = Quat::from_axis_angle(axis, -0.9 * open + (g * 2.0).sin() * 0.08 * open)
                        * part.rest.rotation;
                }
                None => {
                    // Seen head-on, a flap swinging open looks like it gets shorter.
                    t.scale.y = part.rest.scale.y * (1.0 - 0.45 * open);
                }
            }
        }
        *tf = t;
        if let Some(mut v) = vis {
            let show = match part.role {
                Role::ReidEyelids => (g % 3.7) < 0.13,
                Role::RubyEyelids => ((g + 1.3) % 4.3) < 0.14,
                Role::AcLightOn => ac_on,
                Role::AcLightOff => !ac_on,
                _ => true,
            };
            v.set_if_neq(if show { Visibility::Inherited } else { Visibility::Hidden });
        }
    }
}

fn move_camera(
    story: Res<Story>,
    map: Res<StageMap>,
    mut cams: Query<(&mut Transform, &mut Projection), With<MainCamera>>,
) {
    let (Some(w), Some(c)) = (map.wide, map.close) else { return };
    let k = match story.phase {
        Phase::ZoomIn => ease(story.t / ZOOM_TIME),
        Phase::Wiping | Phase::Clean => 1.0,
        Phase::ZoomOut => 1.0 - ease(story.t / ZOOM_TIME),
        _ => 0.0,
    };
    for (mut tf, mut proj) in &mut cams {
        tf.translation = w.transform.translation.lerp(c.transform.translation, k);
        tf.rotation = w.transform.rotation.slerp(c.transform.rotation, k);
        if let Projection::Orthographic(o) = &mut *proj {
            o.scale = w.scale + (c.scale - w.scale) * k;
        }
    }
}

#[derive(Component)]
struct Caption;
#[derive(Component)]
struct CaptionBox;
#[derive(Component)]
pub struct ButtonChip;

pub fn ui_font(assets: &AssetServer) -> Handle<Font> {
    assets.load("fonts/Fredoka.ttf")
}

fn setup_ui(mut commands: Commands, assets: Res<AssetServer>) {
    let font = ui_font(&assets);
    commands
        .spawn((
            Node {
                position_type: PositionType::Absolute,
                left: percent(12),
                right: percent(12),
                top: percent(1.2),
                padding: UiRect::axes(px(24), px(6)),
                justify_content: JustifyContent::Center,
                align_items: AlignItems::Center,
                column_gap: px(18),
                border: UiRect::all(px(5)),
                border_radius: BorderRadius::all(px(30)),
                ..default()
            },
            BackgroundColor(Color::srgba(1.0, 0.99, 0.95, 0.94)),
            BorderColor::all(Color::srgb_u8(0x4a, 0x34, 0x28)),
            GlobalZIndex(50),
            Visibility::Hidden,
            CaptionBox,
        ))
        .with_children(|p| {
            p.spawn((
                Text::new(""),
                TextFont { font: font.clone().into(), font_size: FontSize::Px(30.0), ..default() },
                TextColor(Color::srgb_u8(0x4a, 0x34, 0x28)),
                TextLayout::justify(Justify::Center),
                Caption,
            ));
            p.spawn((
                Node {
                    padding: UiRect::axes(px(16), px(6)),
                    border_radius: BorderRadius::all(px(40)),
                    border: UiRect::all(px(4)),
                    ..default()
                },
                BackgroundColor(Color::srgb(0.36, 0.75, 0.36)),
                BorderColor::all(Color::srgb_u8(0x4a, 0x34, 0x28)),
                Visibility::Hidden,
                ButtonChip,
                children![(
                    Text::new("A  Blow!"),
                    TextFont { font: font.clone().into(), font_size: FontSize::Px(26.0), ..default() },
                    TextColor(Color::WHITE),
                )],
            ));
        });
}

fn update_captions(
    story: Res<Story>,
    mut text: Single<&mut Text, With<Caption>>,
    mut boxv: Single<&mut Visibility, (With<CaptionBox>, Without<ButtonChip>)>,
    mut chip: Single<&mut Visibility, (With<ButtonChip>, Without<CaptionBox>)>,
) {
    let line = match story.phase {
        Phase::Loading => "",
        Phase::Intro if story.t > 0.6 => "Phew! It's sooo hot today!",
        Phase::Intro => "",
        Phase::Point | Phase::ZoomIn => "Look! The air conditioner is all dusty!",
        Phase::Wiping => "Wipe away the dust!",
        Phase::Clean => "Sparkly clean!",
        Phase::ZoomOut => "Let's turn it on...",
        Phase::Celebrate => "Hooray! Nice cool air! Ahhh...",
        Phase::Done => "Tap or press A to play again",
    };
    if text.0 != line {
        text.0 = line.to_string();
    }
    boxv.set_if_neq(if line.is_empty() { Visibility::Hidden } else { Visibility::Inherited });
    chip.set_if_neq(if story.phase == Phase::Wiping { Visibility::Inherited } else { Visibility::Hidden });
}

/// Little UI particles: cool-air puffs, confetti, sparkles, dust clouds.
#[derive(Component)]
pub struct Particle {
    pub vel: Vec2,
    pub life: f32,
    pub age: f32,
    pub gravity: f32,
    pub fade: bool,
    pub grow: f32,
}

pub fn spawn_particle(commands: &mut Commands, pos: Vec2, size: f32, color: Color, p: Particle, round: bool) {
    commands.spawn((
        Node {
            position_type: PositionType::Absolute,
            left: px(pos.x - size / 2.0),
            top: px(pos.y - size / 2.0),
            width: px(size),
            height: px(size),
            border_radius: if round { BorderRadius::MAX } else { BorderRadius::all(px(size * 0.2)) },
            ..default()
        },
        BackgroundColor(color),
        GlobalZIndex(40),
        UiTransform::default(),
        p,
    ));
}

pub struct Rng(pub u64);
impl Rng {
    pub fn f(&mut self) -> f32 {
        self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
        ((self.0 >> 40) as f32) / ((1u64 << 24) as f32)
    }
    pub fn range(&mut self, a: f32, b: f32) -> f32 {
        a + (b - a) * self.f()
    }
}

fn spawn_effects(
    mut commands: Commands,
    story: Res<Story>,
    map: Res<StageMap>,
    cam: Single<(&Camera, &GlobalTransform), With<MainCamera>>,
    screen: Res<crate::Screen>,
    mut rng: Local<Option<Rng>>,
    mut acc: Local<f32>,
    time: Res<Time>,
) {
    let rng = rng.get_or_insert(Rng(7));
    let (camera, cam_tf) = *cam;
    let size = screen.0;
    *acc += time.delta_secs();
    let tick = 1.0 / 30.0;
    while *acc > tick {
        *acc -= tick;
        // Cool air from the vent once it's on.
        let blowing = matches!(story.phase, Phase::Celebrate | Phase::Done)
            || (story.phase == Phase::ZoomOut && story.t > 0.6);
        if blowing && rng.f() < 0.55 {
            if let Ok(v) = camera.world_to_viewport(cam_tf, map.vent) {
                let spread = size.x * 0.12;
                let pos = v + Vec2::new(rng.range(-spread, spread), rng.range(0.0, 10.0));
                let s = size.x * rng.range(0.012, 0.024);
                spawn_particle(
                    &mut commands,
                    pos,
                    s,
                    Color::srgba(0.72, 0.9, 1.0, 0.85),
                    Particle {
                        vel: Vec2::new(rng.range(-30.0, 30.0), size.y * rng.range(0.12, 0.22)),
                        life: 2.2,
                        age: 0.0,
                        gravity: 0.0,
                        fade: true,
                        grow: 1.2,
                    },
                    true,
                );
            }
        }
        // Confetti at the start of the celebration.
        if story.phase == Phase::Celebrate && story.t < 1.2 && rng.f() < 0.9 {
            let colors = [
                Color::srgb(1.0, 0.45, 0.45),
                Color::srgb(1.0, 0.8, 0.25),
                Color::srgb(0.45, 0.8, 0.45),
                Color::srgb(0.45, 0.65, 1.0),
                Color::srgb(0.85, 0.5, 1.0),
            ];
            for _ in 0..3 {
                let c = colors[(rng.f() * colors.len() as f32) as usize % colors.len()];
                let s = size.x * rng.range(0.008, 0.016);
                spawn_particle(
                    &mut commands,
                    Vec2::new(rng.range(0.0, size.x), -20.0),
                    s,
                    c,
                    Particle {
                        vel: Vec2::new(rng.range(-60.0, 60.0), size.y * rng.range(0.2, 0.45)),
                        life: 4.0,
                        age: 0.0,
                        gravity: 40.0,
                        fade: false,
                        grow: 0.0,
                    },
                    rng.f() < 0.4,
                );
            }
        }
    }
}

fn move_effects(
    mut commands: Commands,
    time: Res<Time>,
    mut q: Query<(Entity, &mut Particle, &mut Node, &mut BackgroundColor, &mut UiTransform)>,
) {
    let dt = time.delta_secs();
    for (e, mut p, mut node, mut bg, mut tf) in &mut q {
        p.age += dt;
        if p.age > p.life {
            commands.entity(e).despawn();
            continue;
        }
        p.vel.y += p.gravity * dt;
        let (Val::Px(l), Val::Px(t)) = (node.left, node.top) else { continue };
        node.left = px(l + p.vel.x * dt);
        node.top = px(t + p.vel.y * dt);
        let k = p.age / p.life;
        if p.fade {
            bg.0.set_alpha((1.0 - k).max(0.0) * 0.85);
        }
        tf.scale = Vec2::splat(1.0 + p.grow * k);
        tf.rotation = Rot2::radians(p.age * (p.vel.x * 0.05));
    }
}
