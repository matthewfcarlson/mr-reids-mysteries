//! The puzzle: wipe the dust off the air conditioner's grille.
//!
//! The dust is one image laid over the grille on screen, so every art style
//! uses the same puzzle. Dad wipes with a finger (or the mouse, or the stick);
//! Reid presses any button to blow a big puff of dust away. Nothing times out,
//! and once most of it is gone the rest floats away by itself.

use crate::story::{spawn_particle, MainCamera, Particle, Phase, Rng, StageMap, Story};
use bevy::asset::RenderAssetUsages;
use bevy::prelude::*;
use bevy::render::render_resource::{Extent3d, TextureDimension, TextureFormat};

pub struct WipePlugin;

#[derive(SystemSet, Clone, PartialEq, Eq, Hash, Debug)]
pub struct WipeSet;

impl Plugin for WipePlugin {
    fn build(&self, app: &mut App) {
        app.init_resource::<Pointer>()
            .add_systems(Startup, setup)
            .add_systems(
                Update,
                (read_pointer, place_dust, wipe, move_cloth)
                    .chain()
                    .in_set(WipeSet)
                    .after(crate::story::StorySet),
            );
    }
}

const TEX_W: u32 = 960;
const TEX_H: u32 = 200;
const CLEAN_ENOUGH: f32 = 0.82;

/// Where the player is pointing, in window pixels, and whether they're
/// pressing. `--auto` fills this in from a script instead of real input.
#[derive(Resource, Default)]
pub struct Pointer {
    pub pos: Option<Vec2>,
    pub down: bool,
    /// Set for one frame when any button is pressed (Reid's puff).
    pub puff: bool,
    /// True while a script is driving the pointer.
    pub scripted: bool,
    stick_pos: Option<Vec2>,
}

#[derive(Resource)]
struct Dust {
    image: Handle<Image>,
    /// Starting alpha, to measure how clean it is.
    start_total: f32,
    total: f32,
    rect: Rect,
    rng: Rng,
    fade_out: f32,
}

#[derive(Component)]
struct DustNode;
#[derive(Component)]
struct Cloth;

fn make_dust(rng: &mut Rng) -> (Image, f32) {
    let mut data = vec![0u8; (TEX_W * TEX_H * 4) as usize];
    // A few soft clumps plus fine speckle, in warm greys.
    let clumps: Vec<(f32, f32, f32)> = (0..26)
        .map(|_| (rng.range(0.0, TEX_W as f32), rng.range(0.0, TEX_H as f32), rng.range(40.0, 110.0)))
        .collect();
    let mut total = 0.0;
    for y in 0..TEX_H {
        for x in 0..TEX_W {
            let (fx, fy) = (x as f32, y as f32);
            let mut d: f32 = 0.55;
            for &(cx, cy, r) in &clumps {
                let k = 1.0 - ((fx - cx).powi(2) + (fy - cy).powi(2)).sqrt() / r;
                if k > 0.0 {
                    d += k * 0.35;
                }
            }
            let n = hash(x, y);
            d = (d + (n - 0.5) * 0.35).clamp(0.0, 1.0);
            // Soft edges so it sits on the grille nicely.
            let ex = (fx.min(TEX_W as f32 - fx) / 18.0).min(1.0);
            let ey = (fy.min(TEX_H as f32 - fy) / 12.0).min(1.0);
            let a = (d * 0.95 * ex * ey).clamp(0.0, 1.0);
            let shade = 0.55 + 0.25 * hash(x / 3 + 7, y / 3 + 11) + 0.1 * d;
            let i = ((y * TEX_W + x) * 4) as usize;
            data[i] = (shade * 168.0) as u8;
            data[i + 1] = (shade * 150.0) as u8;
            data[i + 2] = (shade * 130.0) as u8;
            data[i + 3] = (a * 255.0) as u8;
            total += a;
        }
    }
    let img = Image::new(
        Extent3d { width: TEX_W, height: TEX_H, depth_or_array_layers: 1 },
        TextureDimension::D2,
        data,
        TextureFormat::Rgba8UnormSrgb,
        RenderAssetUsages::MAIN_WORLD | RenderAssetUsages::RENDER_WORLD,
    );
    (img, total)
}

fn hash(x: u32, y: u32) -> f32 {
    let mut h = x.wrapping_mul(374761393) ^ y.wrapping_mul(668265263);
    h = (h ^ (h >> 13)).wrapping_mul(1274126177);
    ((h ^ (h >> 16)) & 0xffff) as f32 / 65535.0
}

fn setup(mut commands: Commands, mut images: ResMut<Assets<Image>>) {
    let mut rng = Rng(42);
    let (img, total) = make_dust(&mut rng);
    let image = images.add(img);
    commands.spawn((
        Node { position_type: PositionType::Absolute, ..default() },
        ImageNode::new(image.clone()),
        GlobalZIndex(10),
        Visibility::Hidden,
        DustNode,
    ));
    // The cleaning sponge that follows your finger.
    commands.spawn((
        Node {
            position_type: PositionType::Absolute,
            width: px(90),
            height: px(64),
            border: UiRect::all(px(5)),
            border_radius: BorderRadius::all(px(18)),
            ..default()
        },
        BackgroundColor(Color::srgb(1.0, 0.86, 0.3)),
        BorderColor::all(Color::srgb_u8(0x4a, 0x34, 0x28)),
        GlobalZIndex(30),
        UiTransform::default(),
        Visibility::Hidden,
        Cloth,
    ));
    commands.insert_resource(Dust { image, start_total: total, total, rect: Rect::default(), rng, fade_out: 0.0 });
}

fn read_pointer(
    mut ptr: ResMut<Pointer>,
    windows: Query<&Window>,
    screen: Res<crate::Screen>,
    mouse: Res<ButtonInput<MouseButton>>,
    touches: Res<Touches>,
    keys: Res<ButtonInput<KeyCode>>,
    pads: Query<&Gamepad>,
    time: Res<Time>,
) {
    if ptr.scripted {
        return;
    }
    ptr.puff = keys.just_pressed(KeyCode::Space)
        || pads.iter().any(|p| p.get_just_pressed().any(|b| !matches!(b, GamepadButton::DPadUp | GamepadButton::DPadDown | GamepadButton::DPadLeft | GamepadButton::DPadRight)));
    if let Some(t) = touches.iter().next() {
        ptr.pos = Some(t.position());
        ptr.down = true;
        ptr.stick_pos = None;
        return;
    }
    // Stick or arrow keys move the sponge, which wipes as it moves.
    let mut dir = Vec2::ZERO;
    for p in &pads {
        dir += p.left_stick();
        dir.y = -dir.y;
    }
    if keys.pressed(KeyCode::ArrowLeft) { dir.x -= 1.0; }
    if keys.pressed(KeyCode::ArrowRight) { dir.x += 1.0; }
    if keys.pressed(KeyCode::ArrowUp) { dir.y -= 1.0; }
    if keys.pressed(KeyCode::ArrowDown) { dir.y += 1.0; }
    if dir.length() > 0.2 {
        let size = screen.0;
        let p = ptr.stick_pos.unwrap_or(size / 2.0) + dir.clamp_length_max(1.0) * size.x * 0.6 * time.delta_secs();
        let p = p.clamp(Vec2::ZERO, size);
        ptr.stick_pos = Some(p);
        ptr.pos = Some(p);
        ptr.down = true;
        return;
    }
    if ptr.stick_pos.is_some() {
        ptr.down = false;
        return;
    }
    ptr.pos = windows.single().ok().and_then(|w| w.cursor_position());
    ptr.down = mouse.pressed(MouseButton::Left);
}

fn place_dust(
    map: Res<StageMap>,
    mut dust: ResMut<Dust>,
    cam: Single<(&Camera, &GlobalTransform), With<MainCamera>>,
    mut node: Single<(&mut Node, &mut Visibility), With<DustNode>>,
    story: Res<Story>,
) {
    let (camera, cam_tf) = *cam;
    if map.grille.is_empty() || story.phase == Phase::Loading {
        return;
    }
    let mut r = Rect { min: Vec2::splat(f32::MAX), max: Vec2::splat(f32::MIN) };
    for c in &map.grille {
        if let Ok(p) = camera.world_to_viewport(cam_tf, *c) {
            r = r.union_point(p);
        }
    }
    dust.rect = r;
    let (n, v) = &mut *node;
    n.left = px(r.min.x);
    n.top = px(r.min.y);
    n.width = px(r.width());
    n.height = px(r.height());
    v.set_if_neq(Visibility::Inherited);
}

fn erase(img: &mut Image, center: Vec2, radius: f32, strength: f32) -> f32 {
    let mut removed = 0.0;
    let x0 = (center.x - radius).floor().max(0.0) as u32;
    let x1 = (center.x + radius).ceil().min(TEX_W as f32 - 1.0) as u32;
    let y0 = (center.y - radius).floor().max(0.0) as u32;
    let y1 = (center.y + radius).ceil().min(TEX_H as f32 - 1.0) as u32;
    if x0 > x1 || y0 > y1 {
        return 0.0;
    }
    let data = img.data.as_mut().unwrap();
    for y in y0..=y1 {
        for x in x0..=x1 {
            let d = Vec2::new(x as f32, y as f32).distance(center) / radius;
            if d >= 1.0 {
                continue;
            }
            let k = ((1.0 - d) * 2.5).min(1.0) * strength;
            let i = ((y * TEX_W + x) * 4 + 3) as usize;
            let a = data[i] as f32;
            let na = a * (1.0 - k);
            data[i] = na as u8;
            removed += (a - na) / 255.0;
        }
    }
    removed
}

#[allow(clippy::too_many_arguments)]
fn wipe(
    mut commands: Commands,
    mut ptr: ResMut<Pointer>,
    mut dust: ResMut<Dust>,
    mut images: ResMut<Assets<Image>>,
    mut story: ResMut<Story>,
    mut last: Local<Option<Vec2>>,
    time: Res<Time>,
    screen: Res<crate::Screen>,
) {
    if story.restart {
        story.restart = false;
        let mut rng = Rng(42);
        let (img, total) = make_dust(&mut rng);
        if let Some(mut i) = images.get_mut(&dust.image) {
            *i = img;
        }
        dust.total = total;
        dust.start_total = total;
        dust.fade_out = 0.0;
        return;
    }
    let r = dust.rect;
    if r.width() < 2.0 {
        return;
    }
    let scale = Vec2::new(TEX_W as f32 / r.width(), TEX_H as f32 / r.height());
    let to_tex = |p: Vec2| (p - r.min) * scale;

    match story.phase {
        Phase::Wiping => {}
        Phase::Clean => {
            // Whatever is left floats away.
            dust.fade_out = (dust.fade_out + time.delta_secs() * 1.6).min(1.0);
            if let Some(mut img) = images.get_mut(&dust.image) {
                let data = img.data.as_mut().unwrap();
                let k = 1.0 - time.delta_secs() * 4.0;
                for px in data.chunks_exact_mut(4) {
                    px[3] = (px[3] as f32 * k.max(0.0)) as u8;
                }
            }
            return;
        }
        _ => {
            *last = None;
            return;
        }
    }

    let mut removed = 0.0;
    let mut img = images.get_mut(&dust.image).unwrap();
    // The brush is about a fingertip and a half wide on screen.
    let brush = screen.0.x * 0.04 * scale.x;
    if ptr.down {
        if let Some(p) = ptr.pos {
            let a = last.unwrap_or(p);
            let steps = ((p - a).length() / 6.0).ceil().max(1.0) as i32;
            for s in 0..=steps {
                let q = a.lerp(p, s as f32 / steps as f32);
                removed += erase(&mut img, to_tex(q), brush, 0.55);
            }
            *last = Some(p);
            // A few dust motes where you wipe.
            if removed > 3.0 && dust.rng.f() < 0.5 {
                spawn_particle(
                    &mut commands,
                    p + Vec2::new(dust.rng.range(-20.0, 20.0), dust.rng.range(-10.0, 10.0)),
                    screen.0.x * dust.rng.range(0.008, 0.016),
                    Color::srgba(0.75, 0.68, 0.6, 0.8),
                    Particle { vel: Vec2::new(dust.rng.range(-60.0, 60.0), dust.rng.range(-80.0, -20.0)), life: 0.9, age: 0.0, gravity: 160.0, fade: true, grow: 0.5 },
                    true,
                );
            }
        }
    } else {
        *last = None;
    }
    if ptr.puff {
        ptr.puff = false;
        // Blow away the dustiest spot we can find.
        let data = img.data.as_ref().unwrap();
        let mut best = (Vec2::ZERO, -1.0);
        for _ in 0..40 {
            let c = Vec2::new(dust.rng.range(30.0, TEX_W as f32 - 30.0), dust.rng.range(20.0, TEX_H as f32 - 20.0));
            let mut s = 0.0;
            for (dx, dy) in [(-30, 0), (30, 0), (0, -25), (0, 25), (0, 0)] {
                let x = (c.x as i32 + dx).clamp(0, TEX_W as i32 - 1) as u32;
                let y = (c.y as i32 + dy).clamp(0, TEX_H as i32 - 1) as u32;
                s += data[((y * TEX_W + x) * 4 + 3) as usize] as f32;
            }
            if s > best.1 {
                best = (c, s);
            }
        }
        removed += erase(&mut img, best.0, 95.0, 0.95);
        let at = r.min + best.0 / scale;
        for _ in 0..18 {
            let ang = dust.rng.range(0.0, std::f32::consts::TAU);
            let sp = dust.rng.range(120.0, 380.0);
            spawn_particle(
                &mut commands,
                at,
                screen.0.x * dust.rng.range(0.015, 0.035),
                Color::srgba(0.8, 0.74, 0.66, 0.85),
                Particle { vel: Vec2::new(ang.cos(), ang.sin()) * sp, life: 1.1, age: 0.0, gravity: 0.0, fade: true, grow: 1.5 },
                true,
            );
        }
    }
    dust.total -= removed;
    if 1.0 - dust.total / dust.start_total >= CLEAN_ENOUGH {
        story.cleaned = true;
    }
}

fn move_cloth(
    ptr: Res<Pointer>,
    story: Res<Story>,
    time: Res<Time>,
    screen: Res<crate::Screen>,
    mut cloth: Single<(&mut Node, &mut Visibility, &mut UiTransform), With<Cloth>>,
) {
    let (n, v, tf) = &mut *cloth;
    let show = story.phase == Phase::Wiping && ptr.pos.is_some();
    v.set_if_neq(if show { Visibility::Inherited } else { Visibility::Hidden });
    if let Some(p) = ptr.pos {
        let w = screen.0.x * 0.07;
        n.width = px(w);
        n.height = px(w * 0.7);
        n.left = px(p.x - w / 2.0);
        n.top = px(p.y - w * 0.35);
        let wobble = if ptr.down { (time.elapsed_secs() * 18.0).sin() * 0.15 } else { 0.0 };
        tf.rotation = Rot2::radians(-0.2 + wobble);
    }
}
