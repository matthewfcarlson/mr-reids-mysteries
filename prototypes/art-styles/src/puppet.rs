//! 2D cutout-puppet style, and the hybrid style (painted 3D background + puppets).
//!
//! Each character is one SVG file whose top-level `<g id=...>` groups are the
//! puppet's parts, plus a `.rig.ron` file giving each part's parent and pivot.
//! We rasterize every part with resvg at load time and rig them as a sprite
//! hierarchy, so the agent can author characters as plain text.

use crate::story::{CamPose, MainCamera, Part, Role, StageMap, Story};
use crate::{Args, Style};
use bevy::asset::RenderAssetUsages;
use bevy::camera::ScalingMode;
use bevy::prelude::*;
use bevy::render::render_resource::{Extent3d, TextureDimension, TextureFormat};
use bevy::sprite::Anchor;
use serde::Deserialize;
use std::collections::HashMap;
use std::path::PathBuf;

pub struct PuppetPlugin;

impl Plugin for PuppetPlugin {
    fn build(&self, app: &mut App) {
        app.add_systems(Startup, setup);
    }
}

#[derive(Deserialize)]
struct Rig {
    #[allow(dead_code)]
    size: (f32, f32),
    parts: Vec<RigPart>,
}

#[derive(Deserialize)]
struct RigPart {
    id: String,
    parent: Option<String>,
    pivot: (f32, f32),
}

/// Rasterization scale: stage pixels to texture pixels (2x so close-ups stay crisp).
const RASTER: f32 = 2.0;

pub fn assets_dir() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("assets")
}

/// Stage pixels (origin top-left, y down, 1920x1080) to world units.
pub fn stage(p: Vec2) -> Vec2 {
    Vec2::new(p.x - 960.0, 540.0 - p.y)
}

fn raster(node: &resvg::usvg::Node, scale: f32) -> Option<(Image, Rect)> {
    let bb = node.abs_layer_bounding_box()?;
    let w = (bb.width() * scale).ceil() as u32;
    let h = (bb.height() * scale).ceil() as u32;
    let mut pm = resvg::tiny_skia::Pixmap::new(w.max(1), h.max(1))?;
    resvg::render_node(node, resvg::tiny_skia::Transform::from_scale(scale, scale), &mut pm.as_mut());
    // tiny-skia gives premultiplied alpha; sprites want straight alpha.
    let mut data = pm.take();
    for px in data.chunks_exact_mut(4) {
        let a = px[3] as u32;
        if a > 0 && a < 255 {
            for c in &mut px[..3] {
                *c = ((*c as u32 * 255 + a / 2) / a).min(255) as u8;
            }
        }
    }
    let img = Image::new(
        Extent3d { width: w.max(1), height: h.max(1), depth_or_array_layers: 1 },
        TextureDimension::D2,
        data,
        TextureFormat::Rgba8UnormSrgb,
        RenderAssetUsages::RENDER_WORLD,
    );
    let rect = Rect::new(bb.x(), bb.y(), bb.x() + bb.width(), bb.y() + bb.height());
    Some((img, rect))
}

fn role_for(character: &str, part: &str) -> Option<Role> {
    Some(match (character, part) {
        ("reid", "body") => Role::Reid,
        ("reid", "head") => Role::ReidHead,
        ("reid", "eyelids") => Role::ReidEyelids,
        ("reid", "arm_point") => Role::ReidArmPoint,
        ("reid", "arm_back") => Role::ReidArmBack,
        ("reid", "leg_front") => Role::ReidLegFront,
        ("reid", "leg_back") => Role::ReidLegBack,
        ("ruby", "body") => Role::Ruby,
        ("ruby", "head") => Role::RubyHead,
        ("ruby", "ear") => Role::RubyEar,
        ("ruby", "tail") => Role::RubyTail,
        ("ruby", "tongue") => Role::RubyTongue,
        ("ruby", "eyelids") => Role::RubyEyelids,
        ("caterpillar", "head") => Role::CatHead,
        ("caterpillar", s) if s.starts_with("seg") => Role::CatSeg(s[3..].parse().ok()?),
        ("ac", "body") => Role::Ac,
        ("ac", "flap") => Role::AcFlap,
        ("ac", "light_on") => Role::AcLightOn,
        ("ac", "light_off") => Role::AcLightOff,
        _ => return None,
    })
}

fn part2d(role: Role, rest: Transform, parent_role: Option<Role>) -> Part {
    Part {
        role,
        rest,
        spin_axis: Vec3::Z,
        right: Vec3::X,
        up: Vec3::Y,
        hinge_axis: None,
        parent_role,
    }
}

/// Spawn one rigged character. `offset` maps the SVG's coordinates onto the stage.
fn spawn_puppet(
    commands: &mut Commands,
    images: &mut Assets<Image>,
    name: &str,
    offset: Vec2,
    base_z: f32,
) {
    let dir = assets_dir().join("puppet");
    let svg = std::fs::read(dir.join(format!("{name}.svg"))).unwrap_or_else(|e| panic!("{name}.svg: {e}"));
    let rig_txt = std::fs::read_to_string(dir.join(format!("{name}.rig.ron")))
        .unwrap_or_else(|e| panic!("{name}.rig.ron: {e}"));
    let rig: Rig = ron::from_str(&rig_txt).unwrap_or_else(|e| panic!("{name}.rig.ron: {e}"));
    let opt = resvg::usvg::Options::default();
    let tree = resvg::usvg::Tree::from_data(&svg, &opt, &Default::default()).expect("parse svg");

    let index: HashMap<&str, usize> = rig.parts.iter().enumerate().map(|(i, p)| (p.id.as_str(), i)).collect();
    let mut entities: Vec<Entity> = Vec::new();
    for (i, p) in rig.parts.iter().enumerate() {
        let pivot = Vec2::new(p.pivot.0, p.pivot.1);
        let Some(node) = tree.node_by_id(&p.id) else {
            warn!("{name}: no <g id=\"{}\">", p.id);
            entities.push(commands.spawn((Transform::default(), Visibility::default())).id());
            continue;
        };
        let (sprite, anchor) = match raster(node, RASTER) {
            Some((img, r)) => {
                let a = Vec2::new((pivot.x - r.min.x) / r.width() - 0.5, 0.5 - (pivot.y - r.min.y) / r.height());
                let s = Sprite { image: images.add(img), custom_size: Some(r.size()), ..default() };
                (Some(s), a)
            }
            None => (None, Vec2::ZERO),
        };
        let parent = p.parent.as_deref().and_then(|n| index.get(n).copied());
        let translation = match parent {
            Some(pi) => {
                let pp = Vec2::new(rig.parts[pi].pivot.0, rig.parts[pi].pivot.1);
                Vec3::new(pivot.x - pp.x, pp.y - pivot.y, (i as f32 - pi as f32) * 0.1)
            }
            None => stage(offset + pivot).extend(base_z + i as f32 * 0.1),
        };
        let rest = Transform::from_translation(translation);
        let mut e = commands.spawn((rest, Visibility::default(), Name::new(format!("{name}:{}", p.id))));
        if let Some(s) = sprite {
            e.insert((s, Anchor(anchor)));
        }
        if let Some(role) = role_for(name, &p.id) {
            let prole = p.parent.as_deref().and_then(|n| role_for(name, n));
            e.insert(part2d(role, rest, prole));
        }
        entities.push(e.id());
    }
    // Parent after spawning so parts can be listed in draw order, not tree order.
    for (i, p) in rig.parts.iter().enumerate() {
        if let Some(pi) = p.parent.as_deref().and_then(|n| index.get(n).copied()) {
            commands.entity(entities[i]).insert(ChildOf(entities[pi]));
        }
    }
}

fn setup(
    mut commands: Commands,
    mut images: ResMut<Assets<Image>>,
    mut map: ResMut<StageMap>,
    mut story: ResMut<Story>,
    args: Res<Args>,
    assets: Res<AssetServer>,
    target: Option<Res<crate::Target>>,
) {
    commands.spawn((
        Camera2d,
        Projection::Orthographic(OrthographicProjection {
            scaling_mode: ScalingMode::AutoMin { min_width: 1920.0, min_height: 1080.0 },
            ..OrthographicProjection::default_2d()
        }),
        bevy::render::view::Tonemapping::None,
        bevy::core_pipeline::tonemapping::DebandDither::Disabled,
        MainCamera,
        crate::camera_target(&target),
        IsDefaultUiCamera,
    ));

    if args.style == Style::Hybrid {
        // Background and AC rendered in Blender; the AC's on/off states are two images.
        commands.spawn((
            Sprite { image: assets.load("hybrid/room.png"), custom_size: Some(Vec2::new(1920.0, 1080.0)), ..default() },
            Transform::from_xyz(0.0, 0.0, 0.0),
        ));
        let c = stage(Vec2::new(960.0, 280.0));
        for (file, role) in [("hybrid/ac.png", Role::AcLightOff), ("hybrid/ac_on.png", Role::AcLightOn)] {
            let rest = Transform::from_xyz(c.x, c.y, 10.0);
            commands.spawn((
                Sprite { image: assets.load(file), custom_size: Some(Vec2::new(560.0, 220.0)), ..default() },
                rest,
                Visibility::default(),
                part2d(role, rest, None),
            ));
        }
    } else {
        spawn_puppet(&mut commands, &mut images, "room", Vec2::ZERO, 0.0);
        spawn_puppet(&mut commands, &mut images, "ac", Vec2::new(680.0, 170.0), 10.0);
    }
    // Feet / base positions on the stage (see the art brief).
    spawn_puppet(&mut commands, &mut images, "caterpillar", Vec2::new(1560.0 - 120.0, 640.0 - 128.0), 20.0);
    spawn_puppet(&mut commands, &mut images, "ruby", Vec2::new(1080.0 - 180.0, 930.0 - 292.0), 30.0);
    spawn_puppet(&mut commands, &mut images, "reid", Vec2::new(620.0 - 150.0, 900.0 - 452.0), 40.0);

    map.wide = Some(CamPose { transform: Transform::from_xyz(0.0, 0.0, 0.0), scale: 1.0 });
    let close = stage(Vec2::new(960.0, 282.0));
    map.close = Some(CamPose { transform: Transform::from_xyz(close.x, close.y, 0.0), scale: 0.36 });
    // The Blender-rendered AC (hybrid) has its grille in a slightly different spot.
    let grille = if args.style == Style::Hybrid {
        [Vec2::new(737.0, 224.0), Vec2::new(1183.0, 304.0)]
    } else {
        [Vec2::new(720.0, 230.0), Vec2::new(1200.0, 330.0)]
    };
    map.grille = grille
        .iter()
        .map(|p| stage(*p).extend(0.0))
        .collect();
    map.vent = stage(Vec2::new(960.0, 400.0)).extend(0.0);
    story.ready = true;
}
