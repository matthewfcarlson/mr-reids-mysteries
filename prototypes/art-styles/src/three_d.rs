//! Toon-shaded 3D style. The scene, both camera shots and every moving part
//! come from one glTF file built by a Blender script
//! (`blender/build_3d.py`). Here we swap its materials for a cel shader and
//! tag the parts by name so the shared story can animate them.

use crate::story::{CamPose, MainCamera, Part, Role, StageMap, Story};
use bevy::camera::primitives::Aabb;
use bevy::gltf::GltfMaterialName;
use bevy::prelude::*;
use bevy::render::render_resource::{AsBindGroup, ShaderType};
use bevy::shader::ShaderRef;
use bevy::world_serialization::{WorldAssetRoot, WorldInstanceReady};
use std::collections::HashMap;

pub struct ThreeDPlugin;

impl Plugin for ThreeDPlugin {
    fn build(&self, app: &mut App) {
        app.add_plugins(MaterialPlugin::<ToonMaterial>::default())
            .init_resource::<Loaded>()
            .add_systems(Startup, setup)
            .add_systems(Update, finish_setup);
    }
}

#[derive(Clone, Default, ShaderType, Debug)]
pub struct ToonUniform {
    color: Vec4,
    light: Vec4,
    params: Vec4,
}

#[derive(Asset, TypePath, AsBindGroup, Debug, Clone)]
pub struct ToonMaterial {
    #[uniform(0)]
    u: ToonUniform,
}

impl Material for ToonMaterial {
    fn fragment_shader() -> ShaderRef {
        "shaders/toon.wesl".into()
    }
}

#[derive(Resource, Default)]
struct Loaded {
    root: Option<Entity>,
    frames: u32,
    done: bool,
}

fn setup(mut commands: Commands, assets: Res<AssetServer>, target: Option<Res<crate::Target>>) {
    commands.spawn((
        Camera3d::default(),
        Projection::Perspective(PerspectiveProjection::default()),
        bevy::render::view::Tonemapping::None,
        bevy::core_pipeline::tonemapping::DebandDither::Disabled,
        Transform::from_xyz(0.0, 1.5, 8.0).looking_at(Vec3::new(0.0, 1.2, 0.0), Vec3::Y),
        MainCamera,
        crate::camera_target(&target),
        IsDefaultUiCamera,
    ));
    commands
        .spawn(WorldAssetRoot(assets.load(GltfAssetLabel::Scene(0).from_asset("3d/scene.glb"))))
        .observe(|ready: On<WorldInstanceReady>, mut loaded: ResMut<Loaded>| {
            loaded.root = Some(ready.entity);
        });
}

fn role_for(name: &str) -> Option<Role> {
    Some(match name {
        "Reid" => Role::Reid,
        "Reid_Head" => Role::ReidHead,
        "Reid_ArmPoint" => Role::ReidArmPoint,
        "Reid_ArmBack" => Role::ReidArmBack,
        "Reid_LegR" => Role::ReidLegFront,
        "Reid_LegL" => Role::ReidLegBack,
        "Ruby" => Role::Ruby,
        "Ruby_Head" => Role::RubyHead,
        "Ruby_Ear" => Role::RubyEar,
        "Ruby_Tail" => Role::RubyTail,
        "Ruby_Tongue" => Role::RubyTongue,
        "Caterpillar" => Role::Caterpillar,
        "Cat_Head" => Role::CatHead,
        "AC" => Role::Ac,
        "AC_Flap" => Role::AcFlap,
        "AC_LightOn" => Role::AcLightOn,
        "AC_LightOff" => Role::AcLightOff,
        n if n.starts_with("Cat_Seg") => Role::CatSeg(n[7..].parse().ok()?),
        _ => return None,
    })
}

#[allow(clippy::too_many_arguments)]
fn finish_setup(
    mut commands: Commands,
    mut loaded: ResMut<Loaded>,
    mut story: ResMut<Story>,
    mut map: ResMut<StageMap>,
    children: Query<&Children>,
    nodes: Query<(Entity, &Name, &Transform, &GlobalTransform, Option<&ChildOf>), Without<MainCamera>>,
    globals: Query<&GlobalTransform>,
    names: Query<&Name>,
    gltf_cams: Query<&Projection, Without<MainCamera>>,
    aabbs: Query<(&Aabb, &GlobalTransform)>,
    mats: Query<(Entity, &MeshMaterial3d<StandardMaterial>, Option<&GltfMaterialName>)>,
    std_mats: Res<Assets<StandardMaterial>>,
    mut toon_mats: ResMut<Assets<ToonMaterial>>,
    mut cam: Single<(&mut Transform, &mut Projection), With<MainCamera>>,
) {
    let Some(root) = loaded.root else { return };
    if loaded.done {
        return;
    }
    // Let transforms and bounding boxes settle for a couple of frames.
    loaded.frames += 1;
    if loaded.frames < 3 {
        return;
    }
    loaded.done = true;

    let mut by_name: HashMap<String, Entity> = HashMap::new();
    for e in children.iter_descendants(root) {
        if let Ok((_, n, ..)) = nodes.get(e) {
            by_name.insert(n.as_str().to_string(), e);
        }
    }

    // Camera shots from the glTF; then drop its cameras so only ours renders.
    let shot = |name: &str| -> Option<(Transform, f32)> {
        let e = *by_name.get(name)?;
        let (_, _, _, g, _) = nodes.get(e).ok()?;
        let fov = match gltf_cams.get(e) {
            Ok(Projection::Perspective(p)) => p.fov,
            _ => 0.65,
        };
        Some((g.compute_transform(), fov))
    };
    let (mut wide, fov) = shot("MainCam").expect("scene.glb has no MainCam");
    // Pull back and look a little higher than the authored shot, so the AC
    // sits clear of the caption at the top of the screen.
    wide.translation += Vec3::new(0.0, 0.05, 0.75);
    wide.look_at(Vec3::new(0.0, 1.32, -1.85), Vec3::Y);
    let (close, _) = shot("CloseCam").unwrap_or((wide, fov));
    for n in ["MainCam", "CloseCam"] {
        if let Some(e) = by_name.get(n) {
            commands.entity(*e).remove::<(Camera, Camera3d)>();
        }
    }
    let (cam_tf, cam_proj) = &mut *cam;
    **cam_tf = wide;
    **cam_proj = Projection::Perspective(PerspectiveProjection { fov, ..default() });
    map.wide = Some(CamPose { transform: wide, scale: 1.0 });
    map.close = Some(CamPose { transform: close, scale: 1.0 });

    // Screen directions in world space, and how big a stage pixel is at Reid's depth.
    let back = wide.back().as_vec3();
    let right = wide.right().as_vec3();
    let up = wide.up().as_vec3();
    let reid_pos = by_name.get("Reid").and_then(|e| globals.get(*e).ok()).map(|g| g.translation()).unwrap_or(Vec3::ZERO);
    let depth = (reid_pos - wide.translation).dot(-back).max(1.0);
    let per_px = 2.0 * depth * (fov / 2.0).tan() / 1080.0;

    for (name, e) in &by_name {
        let Some(role) = role_for(name) else { continue };
        let Ok((_, _, tf, _, parent)) = nodes.get(*e) else { continue };
        let pg = parent.and_then(|p| globals.get(p.parent()).ok()).copied().unwrap_or_default();
        let inv = pg.affine().inverse();
        let rot_inv = pg.compute_transform().rotation.inverse();
        let parent_role = parent.and_then(|p| names.get(p.parent()).ok()).and_then(|n| role_for(n.as_str()));
        commands.entity(*e).insert(Part {
            role,
            rest: *tf,
            spin_axis: (rot_inv * back).normalize(),
            right: inv.transform_vector3(right * per_px),
            up: inv.transform_vector3(up * per_px),
            hinge_axis: Some((rot_inv * right).normalize()),
            parent_role,
        });
    }

    // Where the dust goes: the grille's bounding box, in world space.
    if let Some(g) = by_name.get("AC_Grille") {
        let mut corners = Vec::new();
        for e in std::iter::once(*g).chain(children.iter_descendants(*g)) {
            if let Ok((aabb, gt)) = aabbs.get(e) {
                let (c, h) = (Vec3::from(aabb.center), Vec3::from(aabb.half_extents));
                for sx in [-1.0, 1.0] {
                    for sy in [-1.0, 1.0] {
                        for sz in [-1.0, 1.0] {
                            corners.push(gt.transform_point(c + h * Vec3::new(sx, sy, sz)));
                        }
                    }
                }
            }
        }
        map.grille = corners;
    } else {
        warn!("scene.glb has no AC_Grille");
    }
    map.vent = by_name
        .get("AC_Flap")
        .and_then(|e| globals.get(*e).ok())
        .map(|g| g.translation() - up * 0.12)
        .unwrap_or(Vec3::new(0.0, 1.8, 0.0));

    // Cel shading: one toon material per glTF material, keeping its colour.
    let light = (-0.55 * right + 0.85 * up + 0.7 * back).normalize().extend(0.0);
    let mut made: HashMap<AssetId<StandardMaterial>, Handle<ToonMaterial>> = HashMap::new();
    for e in std::iter::once(root).chain(children.iter_descendants(root)) {
        let Ok((e, m, name)) = mats.get(e) else { continue };
        let h = made
            .entry(m.0.id())
            .or_insert_with(|| {
                let sm = std_mats.get(&m.0);
                let base = sm.map(|s| LinearRgba::from(s.base_color)).unwrap_or(LinearRgba::WHITE);
                let glow = sm.map(|s| s.emissive).unwrap_or(LinearRgba::BLACK);
                let is_outline = name.is_some_and(|n| n.0.starts_with("Outline"));
                let glowing = glow.red + glow.green + glow.blue > 0.3;
                let color = if glowing && !is_outline { glow } else { base };
                toon_mats.add(ToonMaterial {
                    u: ToonUniform {
                        color: color.to_vec4(),
                        light,
                        params: Vec4::new(if is_outline || glowing { 1.0 } else { 0.0 }, 0.0, 0.0, 0.0),
                    },
                })
            })
            .clone();
        commands.entity(e).remove::<MeshMaterial3d<StandardMaterial>>().insert(MeshMaterial3d(h));
    }
    story.ready = true;
}
