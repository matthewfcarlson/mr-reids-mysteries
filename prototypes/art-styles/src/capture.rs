//! `--auto`: play the scene by itself with scripted wiping, saving screenshots
//! at the key beats (and every frame with `--record`), then quit. This is how an
//! agent checks the scene without anyone touching it.

use crate::story::{MainCamera, Phase, StageMap, Story, StorySet};
use crate::wipe::Pointer;
use crate::Args;
use bevy::prelude::*;
use bevy::render::view::screenshot::{save_to_disk, Screenshot};
use bevy::time::TimeUpdateStrategy;
use std::time::Duration;

pub struct CapturePlugin;

impl Plugin for CapturePlugin {
    fn build(&self, app: &mut App) {
        let args = app.world().resource::<Args>().clone();
        if !args.auto {
            return;
        }
        app.insert_resource(TimeUpdateStrategy::ManualDuration(Duration::from_secs_f64(1.0 / 30.0)))
            .add_systems(Update, (drive, shoot).chain().after(StorySet).before(crate::wipe::WipeSet));
    }
}

const WIPE_SECS: f32 = 6.0;

fn drive(
    story: Res<Story>,
    map: Res<StageMap>,
    mut ptr: ResMut<Pointer>,
    cam: Single<(&Camera, &GlobalTransform), With<MainCamera>>,
    mut puffed: Local<u8>,
) {
    ptr.scripted = true;
    ptr.puff = false;
    if story.phase != Phase::Wiping {
        ptr.down = false;
        ptr.pos = None;
        return;
    }
    let (camera, cam_tf) = *cam;
    let mut r = Rect { min: Vec2::splat(f32::MAX), max: Vec2::splat(f32::MIN) };
    for c in &map.grille {
        if let Ok(p) = camera.world_to_viewport(cam_tf, *c) {
            r = r.union_point(p);
        }
    }
    // Reid's puffs.
    for (i, at) in [0.4f32, 2.5].iter().enumerate() {
        if story.t > *at && *puffed <= i as u8 {
            *puffed = i as u8 + 1;
            ptr.puff = true;
        }
    }
    // Dad zig-zags across the grille, row by row.
    let rows = 5.0;
    let u = (story.t / WIPE_SECS).min(0.999) * rows;
    let row = u.floor();
    let mut x = u - row;
    if row as i32 % 2 == 1 {
        x = 1.0 - x;
    }
    let y = (row + 0.5) / rows + (story.t * 9.0).sin() * 0.04;
    ptr.pos = Some(Vec2::new(r.min.x + r.width() * (0.03 + 0.94 * x), r.min.y + r.height() * y));
    ptr.down = true;
}

fn shoot(
    mut commands: Commands,
    story: Res<Story>,
    args: Res<Args>,
    mut taken: Local<Vec<&'static str>>,
    mut frame: Local<u32>,
    mut exit: MessageWriter<AppExit>,
    target: Res<crate::Target>,
) {
    let Some(dir) = &args.shots else { return };
    let style = args.style.name();
    let beats: [(&str, Phase, f32); 8] = [
        ("01-walk-in", Phase::Intro, 1.3),
        ("02-hot", Phase::Intro, 3.6),
        ("03-point", Phase::Point, 2.0),
        ("04-zoom", Phase::ZoomIn, 1.3),
        ("05-wiping", Phase::Wiping, 2.8),
        ("06-clean", Phase::Clean, 0.9),
        ("07-cool-air", Phase::Celebrate, 0.8),
        ("08-party", Phase::Celebrate, 3.0),
    ];
    // One screenshot per frame at most: two of the same image in a frame clash.
    let mut paths: Vec<String> = Vec::new();
    for (name, ph, at) in beats {
        if story.phase == ph && story.t >= at && !taken.contains(&name) {
            taken.push(name);
            paths.push(format!("{dir}/{style}-{name}.png"));
        }
    }
    if args.record && story.phase != Phase::Loading && !(story.phase == Phase::Done && story.t > 1.0) {
        *frame += 1;
        if *frame == 1 {
            std::fs::create_dir_all(format!("{dir}/frames-{style}")).ok();
        }
        paths.push(format!("{dir}/frames-{style}/{:05}.png", *frame));
    }
    if !paths.is_empty() {
        let mut shot = commands.spawn(Screenshot::image(target.0.clone()));
        for p in paths {
            shot.observe(save_to_disk(p));
        }
    }
    if story.phase == Phase::Done && story.t > 2.0 {
        exit.write(AppExit::Success);
    }
}
