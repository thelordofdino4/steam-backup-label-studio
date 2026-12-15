//! Keep the normal Windows frame within the desktop's *working* area.
//! All measurements below use physical pixels, including menu and frame insets.
use tauri::{PhysicalPosition as Point, PhysicalSize as Size};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Bounds {
    origin: Point<i32>,
    work: Size<u32>,
    chrome: Size<u32>,
    minimum: Size<u32>,
}

impl Bounds {
    fn new(
        origin: Point<i32>,
        work: Size<u32>,
        outer: Size<u32>,
        client: Size<u32>,
        preferred_min: Size<u32>,
    ) -> Self {
        let chrome = Size::new(
            outer.width.saturating_sub(client.width),
            outer.height.saturating_sub(client.height),
        );
        let minimum = Size::new(
            preferred_min
                .width
                .min(work.width.saturating_sub(chrome.width))
                .max(1),
            preferred_min
                .height
                .min(work.height.saturating_sub(chrome.height))
                .max(1),
        );
        Self {
            origin,
            work,
            chrome,
            minimum,
        }
    }

    fn fit(&self, position: Point<i32>, client: Size<u32>) -> (Point<i32>, Size<u32>) {
        fn axis(start: i32, span: u32, frame: u32, min: u32, pos: i32, extent: u32) -> (i32, u32) {
            let room = span.saturating_sub(frame);
            let size = extent.min(room).max(min);
            let end = start.saturating_add_unsigned(room.saturating_sub(size));
            (pos.clamp(start, end), size)
        }
        let (x, w) = axis(
            self.origin.x,
            self.work.width,
            self.chrome.width,
            self.minimum.width,
            position.x,
            client.width,
        );
        let (y, h) = axis(
            self.origin.y,
            self.work.height,
            self.chrome.height,
            self.minimum.height,
            position.y,
            client.height,
        );
        (Point::new(x, y), Size::new(w, h))
    }
}

#[cfg(windows)]
pub(crate) fn install(app: &tauri::App) {
    use tauri::{Manager, WindowEvent};

    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let Some(config) = app
        .config()
        .app
        .windows
        .iter()
        .find(|w| w.label == window.label())
    else {
        return;
    };
    let (Some(width), Some(height)) = (config.min_width, config.min_height) else {
        return;
    };
    let preferred = tauri::LogicalSize::new(width, height);

    // Apply at startup, then coalesce native events outside the dispatch callback.
    // Attaching the application menu changes the chrome after the first layout.
    let (signal, mut events) = tauri::async_runtime::channel(1);
    window.on_window_event(move |event| {
        if matches!(
            event,
            WindowEvent::Moved(_)
                | WindowEvent::Resized(_)
                | WindowEvent::ScaleFactorChanged { .. }
                | WindowEvent::Focused(true)
        ) {
            let _ = signal.try_send(());
        }
    });
    let handle = app.handle().clone();
    let mut previous = None;
    let mut update = move |window: &tauri::WebviewWindow| -> tauri::Result<()> {
        if window.is_minimized()? || window.is_maximized()? || window.is_fullscreen()? {
            previous = None;
            return Ok(());
        }
        let Some(monitor) = window.current_monitor()? else {
            return Ok(());
        };
        let work = monitor.work_area();
        let client = window.inner_size()?;
        let outer = window.outer_size()?;
        let min = preferred.to_physical(window.scale_factor()?);
        let bounds = Bounds::new(work.position, work.size, outer, client, min);
        // Leave normal drags, resizes and snap positions alone on the same desktop.
        if previous == Some(bounds) {
            return Ok(());
        }
        let position = window.outer_position()?;
        let (at, size) = bounds.fit(position, client);
        if previous.map(|p| p.minimum) != Some(bounds.minimum) {
            window.set_min_size(Some(bounds.minimum))?;
        }
        if client != size {
            window.set_size(size)?;
        }
        if position != at {
            window.set_position(at)?;
        }
        previous = Some(bounds);
        Ok(())
    };
    if let Err(err) = update(&window) {
        log::warn!("Initial window fit failed: {err}");
    }
    tauri::async_runtime::spawn(async move {
        while events.recv().await.is_some() {
            let Some(window) = handle.get_webview_window("main") else {
                break;
            };
            if let Err(err) = update(&window) {
                log::warn!("Window fit failed: {err}");
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use tauri::LogicalSize;

    #[test]
    fn work_area_includes_taskbar_menu_and_frame_at_each_display_scale() {
        for (width, height, factor) in [
            (1920, 1080, 1.0),
            (1920, 1080, 1.25),
            (1920, 1080, 1.5),
            (1920, 1080, 1.75),
            (1920, 1080, 2.0),
            (1366, 768, 1.25),
        ] {
            let physical = |x, y| LogicalSize::new(x, y).to_physical::<u32>(factor);
            let inset = physical(13, 55);
            let client = physical(1000, 720);
            let outer = Size::new(client.width + inset.width, client.height + inset.height);
            let origin = Point::new(0, 0);
            let work = Size::new(width, height - physical(0, 48).height);
            let bounds = Bounds::new(origin, work, outer, client, physical(900, 650));
            let (at, size) = bounds.fit(Point::new(320, 140), client);
            assert!(at.x >= 0 && at.y >= 0);
            assert!(at.x as u32 + size.width + inset.width <= work.width);
            assert!(at.y as u32 + size.height + inset.height <= work.height);
            assert_eq!(bounds.fit(at, size), (at, size));
            assert_eq!(size.height, client.height.min(work.height - inset.height));
            assert_eq!(
                bounds.minimum.height,
                physical(900, 650).height.min(work.height - inset.height)
            );
            assert_eq!(bounds.minimum.width, physical(900, 650).width);
        }
    }

    #[test]
    fn negative_monitor_origin_and_changed_chrome_recompute_the_client_budget() {
        let work = Size::new(1920, 984);
        let origin = Point::new(-1920, 48);
        let client = Size::new(2000, 1440);
        let minimum = Size::new(1800, 1300);
        let with_menu = Bounds::new(origin, work, Size::new(2026, 1550), client, minimum);
        assert_eq!(
            with_menu.fit(Point::new(-1600, 30), client),
            (origin, Size::new(1894, 874))
        );
        let without_menu = Bounds::new(origin, work, Size::new(2026, 1512), client, minimum);
        assert_eq!(without_menu.minimum.height, 912);
        let normal = Bounds::new(
            Point::new(0, 0),
            Size::new(1920, 1032),
            Size::new(960, 492),
            Size::new(947, 437),
            Size::new(900, 650),
        );
        assert_eq!(
            normal.fit(Point::new(40, 80), Size::new(947, 437)),
            (Point::new(40, 80), Size::new(947, 650))
        );
    }
}
