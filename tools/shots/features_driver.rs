//! The app driven from outside for the website's pictures: ZONUS_SITE_LIVE names a folder. Each
//! file `in` that appears there is a list of steps; the answer is written to `out`.
use super::rig::speakers;
use super::*;
use std::fmt::Write as _;
use std::time::{Duration, Instant};
use zonus_io_api::fake::FakeMidiBackend;
use zonus_io_api::{MidiDirection, MidiPortId, MidiPortInfo};
use zonus_ui::{Point, PointerButton};

fn port(name: &str, direction: MidiDirection) -> MidiPortInfo {
    MidiPortInfo {
        id: MidiPortId(name.into()),
        name: name.into(),
        direction,
        is_virtual: false,
    }
}

/// The overviews of a project's canonical 16-bit WAVs, which the app builds on import only.
fn peaks(project: &Path) {
    std::fs::create_dir_all(project.join("peaks")).unwrap();
    let Ok(media) = std::fs::read_dir(project.join("media")) else {
        return;
    };
    for e in media.flatten() {
        let wfc = project
            .join("peaks")
            .join(e.path().with_extension("wfc").file_name().unwrap());
        if wfc.exists() || e.path().extension().is_none_or(|x| x != "wav") {
            continue;
        }
        let b = std::fs::read(e.path()).unwrap();
        let ch = b[22] as usize;
        let mut x = vec![Vec::new(); ch];
        for (i, v) in b[44..].chunks_exact(2).enumerate() {
            x[i % ch].push(i16::from_le_bytes([v[0], v[1]]) as f32 / 32768.0);
        }
        let mut w = zonus_media::peaks::WaveformPeaks::default();
        w.build(&x);
        std::fs::write(wfc, w.to_bytes()).unwrap();
    }
}

/// The fake devices under the name of the driver a person sees.
struct Named(zonus_io_api::fake::FakeAudioBackend);
impl zonus_io_api::AudioBackend for Named {
    fn kind(&self) -> zonus_io_api::BackendKind {
        zonus_io_api::BackendKind::CoreAudio
    }
    fn devices(&self) -> zonus_io_api::IoResult<Vec<zonus_io_api::DeviceInfo>> {
        self.0.devices()
    }
    fn open(
        &self,
        d: &zonus_io_api::DeviceId,
        c: &zonus_io_api::StreamConfig,
        cb: Box<dyn zonus_io_api::AudioCallback>,
    ) -> zonus_io_api::IoResult<Box<dyn zonus_io_api::AudioStream>> {
        self.0.open(d, c, cb)
    }
    fn set_event_handler(&self, h: zonus_io_api::DeviceEventHandler) {
        self.0.set_event_handler(h)
    }
}

fn device(id: &str, name: &str, i: usize, o: usize) -> FakeDevice {
    let mut d = FakeDevice::interface(id, i, o);
    d.info.name = name.into();
    d
}

fn settle(f: &mut Fixture, n: usize) {
    for _ in 0..n {
        std::thread::sleep(Duration::from_millis(15));
        f.h.advance(Duration::from_millis(30));
        poll(f);
        f.with(|a, h| a.idle(h.ui(), Instant::now()));
        f.deliver();
    }
}

/// What the shell's idle turn does besides `idle`.
fn poll(f: &mut Fixture) {
    f.with(|a, h| {
        let now = Instant::now();
        a.poll_import(h, now);
        a.poll_session_import(h, now);
        a.poll_record(h, now);
        a.pump_stretches(now);
        a.poll_spectral(h.ui(), now);
        a.poll_wave_detail(h.ui(), now);
        a.poll_latency(h.ui(), now);
        a.settings_windows_idle(h, now);
        a.poll_lane_g(h, now);
        a.poll_tempo_detect(h, now);
    });
}

fn step(f: &mut Option<Fixture>, win: &mut Option<WindowKey>, line: &str, out: &mut String) {
    let (verb, rest) = line.split_once(' ').unwrap_or((line, ""));
    let w: Vec<&str> = rest.split_whitespace().collect();
    let n = |i: usize| w[i].parse::<f32>().unwrap();
    if verb == "open" {
        let p: Vec<&str> = rest.split('|').collect();
        let (settings, bundle, project) = (PathBuf::from(p[0]), p[1], p[2]);
        let dev = device("speakers", "Studio Interface 8x8", 8, 8).with_latency(98, 114);
        let mut x = Fixture::with_device_and_model(dev, ShellModel::load(Some(&settings)));
        x.backend.plug(device("b", "Second Interface 2x2", 2, 2));
        x.backend.plug(device("c", "Built-in Microphone", 1, 0));
        x.backend.plug(device("d", "Built-in Speakers", 0, 2));
        x.app.fx.templates.set_folder(settings.join("templates"));
        x.app.agent_wake = Some(std::sync::Arc::new(|| {}));
        x.app.settings_ui.audio.io = Some(crate::gui::audio_settings::Io {
            audio: vec![std::sync::Arc::new(Named(x.backend.clone()))],
            midi: Some(std::sync::Arc::new(FakeMidiBackend::new(vec![
                port("Keyboard", MidiDirection::Input),
                port("Control Surface", MidiDirection::Input),
                port("Synth", MidiDirection::Output),
            ]))),
        });
        x.app.audio.use_device_bundle(Path::new(bundle)).unwrap();
        if !project.is_empty() {
            let project = PathBuf::from(project);
            peaks(&project);
            x.with(|a, _| a.open_path(&project)).unwrap();
        }
        *win = x.app.main_window();
        *f = Some(x);
        settle(f.as_mut().unwrap(), 4);
        return;
    }
    let f = f.as_mut().expect("open first");
    match verb {
        "size" => {
            f.h.ui
                .resize_window(win.unwrap(), Size::new(n(0), n(1)), 2.0);
            f.with(|a, h| a.refresh_arrangement(h.ui()));
        }
        "sysio" => f.app.settings_ui.audio.io = Some(crate::gui::audio_settings::Io::system()),
        "wins" => {
            let keys: Vec<WindowKey> = f.h.ui.windows().collect();
            for (i, k) in keys.iter().enumerate() {
                let _ = writeln!(
                    out,
                    "win {i} {:?}{}",
                    f.h.ui.window_size(*k),
                    if Some(*k) == *win { " *" } else { "" }
                );
            }
            for s in &f.s.opened {
                let _ = writeln!(out, "opened {:?} {:?}", s.title, s.size);
            }
        }
        "win" => {
            let keys: Vec<WindowKey> = f.h.ui.windows().collect();
            let i = if w[0] == "last" {
                keys.len() - 1
            } else {
                w[0].parse().unwrap()
            };
            *win = Some(keys[i]);
            f.h.set_window(keys[i]);
            f.h.frame();
        }
        "cmd" => f.command(CommandId(
            u32::from_str_radix(w[0].trim_start_matches("0x"), 16).unwrap(),
        )),
        "move" => f.h.move_to(Point::new(n(0), n(1))),
        "click" => f.h.click(Point::new(n(0), n(1))),
        "rclick" => f.h.right_click(Point::new(n(0), n(1))),
        "dbl" => f.h.double_click(Point::new(n(0), n(1))),
        "drag" => f.h.drag(Point::new(n(0), n(1)), Point::new(n(2), n(3)), 12),
        "press" => f.h.press(PointerButton::Primary, Point::new(n(0), n(1))),
        "release" => f.h.release(PointerButton::Primary, Point::new(n(0), n(1))),
        "wheel" => f.h.wheel(Point::new(n(0), n(1)), n(2), n(3)),
        "pixels" => f.h.scroll_pixels(Point::new(n(0), n(1)), n(2), n(3)),
        "type" => f.h.type_text(rest),
        "key" => {
            if !f.h.shortcut(rest) {
                f.key(rest);
            }
        }
        "on" => {
            // The node whose label is, else starts with, the text.
            let nodes = f.h.access().nodes();
            let l = |x: &zonus_ui_testkit::AccessNode| x.label().map(str::to_string);
            let hit = nodes
                .iter()
                .rev()
                .find(|x| l(x).as_deref() == Some(rest))
                .or_else(|| {
                    nodes
                        .iter()
                        .rev()
                        .find(|x| l(x).is_some_and(|t| t.starts_with(rest)))
                });
            match hit {
                Some(x) => {
                    let p = x.centre();
                    let _ = writeln!(out, "at {p:?}");
                    f.h.click(p);
                }
                None => {
                    let _ = writeln!(out, "NO NODE {rest}");
                }
            }
        }
        "nodes" => {
            for x in f.h.access().nodes() {
                let Some(t) = x.label() else { continue };
                if rest.is_empty() || t.to_lowercase().contains(&rest.to_lowercase()) {
                    let p = x.centre();
                    let _ = writeln!(out, "{:?} {:?} {:.0},{:.0}", x.role(), t, p.x, p.y);
                }
            }
        }
        "outline" => out.push_str(&f.h.access().outline()),
        "files" => {
            f.s.files
                .push_back(rest.split('|').map(PathBuf::from).collect())
        }
        "folder" => f.s.folders.push_back(rest.into()),
        "save" => f.s.saves.push_back(rest.into()),
        "answer" => f.s.answers.push_back(Some(w[0].parse().unwrap())),
        "at" => {
            let r = f.app.audio.rate();
            f.app
                .audio
                .transport()
                .set_position((n(0) as f64 * r) as i64);
        }
        "pump" => {
            for _ in 0..w[0].parse::<usize>().unwrap() {
                f.backend.pump(&speakers(), 2);
                let _ = f.backend.take_output(&speakers(), 0);
                f.with(|a, h| a.idle(h.ui(), Instant::now()));
                f.deliver();
            }
        }
        "zoom" => {
            f.app.view.set_zoom_x(n(0) as f64);
            if w.len() > 1 {
                f.app.view.set_zoom_y(n(1) as f64);
            }
            f.with(|a, h| a.refresh_arrangement(h.ui()));
        }
        "scroll" => {
            let ZonusApp {
                arrangement, view, ..
            } = &mut f.app;
            arrangement.scroll_to(view, n(0) as f64, n(1) as f64);
            f.with(|a, h| a.refresh_arrangement(h.ui()));
        }
        "track" | "clip" => {
            let (name, i) = rest.split_once('|').unwrap_or((rest, "0"));
            let p = &f.app.session.project;
            let id = p
                .tracks()
                .into_iter()
                .find(|t| {
                    p.graph()
                        .get_box(*t)
                        .unwrap()
                        .get(zonus_model::schema::key::NAME)
                        .to_text()
                        == name
                })
                .expect("track");
            if verb == "track" {
                f.app.view.select_track(Some(id));
            } else {
                let mut ids = p.clip_ids(id);
                if ids.is_empty() {
                    ids = p.midi_clip_ids(id);
                }
                let c = ids[i.parse::<usize>().unwrap()];
                f.app.view.select_clip(c);
            }
            f.with(|a, h| a.refresh_arrangement(h.ui()));
        }
        "tracks" => {
            let p = &f.app.session.project;
            for t in p.tracks() {
                let _ = writeln!(
                    out,
                    "{}",
                    p.graph()
                        .get_box(t)
                        .unwrap()
                        .get(zonus_model::schema::key::NAME)
                        .to_text()
                );
            }
        }
        "status" => {
            let s = f.status();
            let _ = writeln!(out, "{s}");
        }
        "alerts" => {
            let _ = writeln!(out, "{:?}", f.s.alerts);
        }
        "poll" => {
            let end = Instant::now() + Duration::from_secs(w[0].parse().unwrap());
            while Instant::now() < end && f.app.freezing() {
                poll(f);
                f.deliver();
            }
        }
        "idle" => settle(f, w[0].parse().unwrap()),
        "shot" => {
            settle(f, 2);
            let gpu = zonus_ui_wgpu::Gpu::headless().expect("a GPU");
            let (now, bg, k) = (f.h.now(), f.h.ui.theme().window_background(), win.unwrap());
            let s = f.h.ui.window_size(k).unwrap();
            f.h.ui.resize_window(k, s, 2.0);
            f.h.frame();
            zonus_ui_wgpu::Snapshot::take(&gpu, &mut f.h.ui, k, now, bg)
                .write_ppm(Path::new(rest))
                .unwrap();
        }
        _ => {
            let _ = writeln!(out, "unknown {verb}");
        }
    }
    f.deliver();
}

#[test]
fn site_live() {
    let Some(dir) = std::env::var_os("ZONUS_SITE_LIVE").map(PathBuf::from) else {
        return;
    };
    let (mut f, mut win) = (None, None);
    let mut last = Instant::now();
    while last.elapsed() < Duration::from_secs(5400) {
        let Ok(text) = std::fs::read_to_string(dir.join("in")) else {
            std::thread::sleep(Duration::from_millis(20));
            continue;
        };
        std::fs::remove_file(dir.join("in")).unwrap();
        last = Instant::now();
        let mut out = String::new();
        for line in text.lines().filter(|l| !l.trim().is_empty()) {
            if line == "quit" {
                return;
            }
            let r = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
                step(&mut f, &mut win, line, &mut out)
            }));
            if let Err(e) = r {
                let m = e
                    .downcast_ref::<String>()
                    .cloned()
                    .or_else(|| e.downcast_ref::<&str>().map(|s| s.to_string()))
                    .unwrap_or_default();
                let _ = writeln!(out, "PANIC at {line:?}: {m}");
                break;
            }
        }
        std::fs::write(dir.join("out.tmp"), out).unwrap();
        std::fs::rename(dir.join("out.tmp"), dir.join("out")).unwrap();
    }
}
