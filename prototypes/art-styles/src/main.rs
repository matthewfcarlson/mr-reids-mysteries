//! Art-style prototype for Mr. Reid's Mysteries.
//!
//! One small interactive scene (Reid, Ruby and the caterpillar in a hot living
//! room, wiping the dust off the air conditioner), rendered in three styles:
//!
//!   cargo run -p art-styles --release -- --style puppet   (2D SVG cutout rig)
//!   cargo run -p art-styles --release -- --style 3d       (toon-shaded 3D)
//!   cargo run -p art-styles --release -- --style hybrid   (painted 3D background + 2D puppets)
//!
//! Add `--auto --shots <dir>` to play the scene by itself and save screenshots,
//! and `--record` to save every frame too (for making a video).

mod capture;
mod puppet;
mod story;
mod three_d;
mod wipe;

use bevy::prelude::*;
use bevy::app::ScheduleRunnerPlugin;
use bevy::camera::RenderTarget;
use bevy::render::render_resource::TextureUsages;
use bevy::render::render_resource::TextureFormat;
use bevy::window::{ExitCondition, WindowResolution};
use std::time::Duration;

/// The size of what we draw into, in logical pixels (window or headless image).
#[derive(Resource)]
pub struct Screen(pub Vec2);

/// The image we render into when running headless.
#[derive(Resource)]
pub struct Target(pub Handle<Image>);

fn make_target(mut commands: Commands, mut images: ResMut<Assets<Image>>, args: Res<Args>) {
    let mut img = Image::new_target_texture(args.width, args.height, TextureFormat::Rgba8UnormSrgb, None);
    img.texture_descriptor.usage |= TextureUsages::COPY_SRC;
    commands.insert_resource(Target(images.add(img)));
}

fn track_window(windows: Query<&Window>, mut screen: ResMut<Screen>) {
    if let Ok(w) = windows.single() {
        if w.size() != screen.0 {
            screen.0 = w.size();
        }
    }
}

/// The render target cameras should use: the headless image, or the window.
pub fn camera_target(target: &Option<Res<Target>>) -> RenderTarget {
    match target {
        Some(t) => RenderTarget::Image(t.0.clone().into()),
        None => RenderTarget::default(),
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Style {
    Puppet,
    ThreeD,
    Hybrid,
}

impl Style {
    pub fn name(self) -> &'static str {
        match self {
            Style::Puppet => "puppet",
            Style::ThreeD => "3d",
            Style::Hybrid => "hybrid",
        }
    }
}

#[derive(Resource, Clone, Debug)]
pub struct Args {
    pub style: Style,
    pub auto: bool,
    pub shots: Option<String>,
    pub record: bool,
    pub width: u32,
    pub height: u32,
}

fn parse_args() -> Args {
    let mut a = Args {
        style: Style::Puppet,
        auto: false,
        shots: None,
        record: false,
        width: 1280,
        height: 720,
    };
    let mut it = std::env::args().skip(1);
    while let Some(arg) = it.next() {
        match arg.as_str() {
            "--style" => {
                a.style = match it.next().as_deref() {
                    Some("puppet") => Style::Puppet,
                    Some("3d") => Style::ThreeD,
                    Some("hybrid") => Style::Hybrid,
                    other => panic!("unknown style {other:?}: use puppet, 3d or hybrid"),
                }
            }
            "--auto" => a.auto = true,
            "--shots" => a.shots = it.next(),
            "--record" => a.record = true,
            "--size" => {
                let s = it.next().expect("--size WxH");
                let (w, h) = s.split_once('x').expect("--size WxH");
                a.width = w.parse().unwrap();
                a.height = h.parse().unwrap();
            }
            other => panic!("unknown argument {other}"),
        }
    }
    a
}

fn main() {
    let args = parse_args();
    let mut app = App::new();
    let assets = AssetPlugin { file_path: puppet::assets_dir().to_string_lossy().into_owned(), ..default() };
    if args.auto {
        // Headless: render into an image instead of a window, as fast as possible.
        // This is also how a cloud agent with no display can check the scene.
        app.add_plugins((
            DefaultPlugins
                .set(assets)
                .set(WindowPlugin { primary_window: None, exit_condition: ExitCondition::DontExit, ..default() })
                .disable::<bevy::winit::WinitPlugin>(),
            ScheduleRunnerPlugin::run_loop(Duration::ZERO),
        ))
        .add_systems(PreStartup, make_target);
    } else {
        app.add_plugins(DefaultPlugins.set(assets).set(WindowPlugin {
            primary_window: Some(Window {
                title: format!("Mr. Reid's Mysteries: art prototype ({})", args.style.name()),
                resolution: WindowResolution::new(args.width, args.height),
                ..default()
            }),
            ..default()
        }))
        .add_systems(First, track_window);
    }
    app.insert_resource(Screen(Vec2::new(args.width as f32, args.height as f32)))
    .insert_resource(ClearColor(Color::srgb(0.99, 0.93, 0.84)))
    .insert_resource(args.clone())
    .add_plugins((story::StoryPlugin, wipe::WipePlugin, capture::CapturePlugin));

    match args.style {
        Style::Puppet | Style::Hybrid => {
            app.add_plugins(puppet::PuppetPlugin);
        }
        Style::ThreeD => {
            app.add_plugins(three_d::ThreeDPlugin);
        }
    }
    app.run();
}
