//! Turns one look per second into sessions. Knows nothing about Windows or the
//! database, so the rules can be tested. All times are milliseconds since 1970.

/// Without any activity for this long, everything since the last activity was
/// idle, these minutes included.
const IDLE_AFTER: i64 = 5 * 60 * 1000;
/// Looks further apart than this had a sleep in between, which never counts.
const MAX_GAP: i64 = 10 * 1000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Active,
    Idle,
}

#[derive(Clone, Debug)]
pub struct Session {
    /// Set once it is in the database.
    pub id: Option<i64>,
    pub app: i64,
    pub kind: Kind,
    pub start: i64,
    pub end: i64,
    pub changed: bool,
}

#[derive(Default)]
pub struct Tracker {
    /// The previous look: when, and which app was in front.
    last: Option<(i64, i64)>,
    last_activity: i64,
    idle: bool,
    /// Sessions that can still change, oldest first.
    sessions: Vec<Session>,
}

impl Tracker {
    /// `app` is `None` while nothing counts: locked, or the screen is off.
    /// `activity` is the last input, or the last sound of the app in front.
    pub fn observe(&mut self, now: i64, app: Option<i64>, activity: i64) {
        let previous = self.last.take();
        self.last = app.map(|app| (now, app));
        if let Some((since, app)) = previous
            && (1..=MAX_GAP).contains(&(now - since))
        {
            self.append(app, since, now);
        }

        if activity > self.last_activity {
            if self.idle {
                self.mark(activity, Kind::Active);
                self.idle = false;
            }
            self.last_activity = activity;
        }
        if !self.idle && now - self.last_activity >= IDLE_AFTER {
            self.mark(self.last_activity, Kind::Idle);
            self.idle = true;
        }
    }

    pub fn sessions(&self) -> &[Session] {
        &self.sessions
    }

    /// Every change is in the database now; `ids` belong to `sessions`.
    pub fn saved(&mut self, ids: &[i64]) {
        for (session, id) in self.sessions.iter_mut().zip(ids) {
            session.id = Some(*id);
            session.changed = false;
        }
        // What ended before the last activity is settled. The last one may
        // still grow.
        let last = self.sessions.pop();
        self.sessions
            .retain(|session| session.end > self.last_activity);
        self.sessions.extend(last);
    }

    fn append(&mut self, app: i64, start: i64, end: i64) {
        let kind = if self.idle { Kind::Idle } else { Kind::Active };
        match self.sessions.last_mut() {
            Some(last) if last.app == app && last.kind == kind && last.end == start => {
                last.end = end;
                last.changed = true;
            }
            _ => self.sessions.push(Session {
                id: None,
                app,
                kind,
                start,
                end,
                changed: true,
            }),
        }
    }

    /// Gives everything from `from` on another kind.
    fn mark(&mut self, from: i64, kind: Kind) {
        let inside = |session: &Session| session.start < from && from < session.end;
        if let Some(index) = self.sessions.iter().position(inside) {
            let mut later = self.sessions[index].clone();
            later.id = None;
            later.start = from;
            self.sessions[index].end = from;
            self.sessions[index].changed = true;
            self.sessions.insert(index + 1, later);
        }
        for session in &mut self.sessions {
            if session.start >= from && session.kind != kind {
                session.kind = kind;
                session.changed = true;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const EDITOR: i64 = 1;
    const BROWSER: i64 = 2;
    const START: i64 = 1_000_000;

    /// A tracker with a stand-in for the database.
    #[derive(Default)]
    struct Recording {
        tracker: Tracker,
        rows: Vec<Session>,
    }

    impl Recording {
        /// One look per second; `activity` says when the last one was by then.
        fn run(
            &mut self,
            seconds: std::ops::RangeInclusive<i64>,
            app: Option<i64>,
            activity: impl Fn(i64) -> i64,
        ) {
            let at = |second: i64| START + second * 1000;
            for second in seconds {
                self.tracker.observe(at(second), app, at(activity(second)));
                // Saving at any moment must not change the outcome.
                if second % 30 == 0 {
                    self.save();
                }
            }
            self.save();
        }

        fn save(&mut self) {
            let mut ids = Vec::new();
            for session in self.tracker.sessions() {
                let id = session.id.unwrap_or(self.rows.len() as i64);
                if session.id.is_some() {
                    self.rows[id as usize] = session.clone();
                } else {
                    self.rows.push(session.clone());
                }
                ids.push(id);
            }
            self.tracker.saved(&ids);
        }

        fn seconds(&self, app: i64, kind: Kind) -> i64 {
            let of_kind = self
                .rows
                .iter()
                .filter(|session| session.app == app && session.kind == kind);
            of_kind
                .map(|session| session.end - session.start)
                .sum::<i64>()
                / 1000
        }
    }

    #[test]
    fn apps_get_the_time_they_were_in_front() {
        let mut recording = Recording::default();
        recording.run(0..=9, Some(EDITOR), |s| s);
        recording.run(10..=25, Some(BROWSER), |s| s);
        assert_eq!(recording.seconds(EDITOR, Kind::Active), 10);
        assert_eq!(recording.seconds(BROWSER, Kind::Active), 15);
    }

    #[test]
    fn five_quiet_minutes_stay_active_if_someone_was_there() {
        let mut recording = Recording::default();
        recording.run(0..=299, Some(EDITOR), |_| 0);
        recording.run(300..=310, Some(EDITOR), |_| 300);
        assert_eq!(recording.seconds(EDITOR, Kind::Idle), 0);
    }

    #[test]
    fn idle_time_counts_from_the_last_input() {
        let mut recording = Recording::default();
        recording.run(0..=60, Some(EDITOR), |s| s);
        recording.run(61..=200, Some(EDITOR), |_| 60);
        // Another window came up by itself meanwhile.
        recording.run(201..=420, Some(BROWSER), |_| 60);
        assert_eq!(recording.seconds(EDITOR, Kind::Idle), 141);
        assert_eq!(recording.seconds(BROWSER, Kind::Idle), 219);
        assert_eq!(recording.seconds(BROWSER, Kind::Active), 0);

        recording.run(421..=430, Some(BROWSER), |s| s);
        assert_eq!(recording.seconds(BROWSER, Kind::Idle), 220);
        assert_eq!(recording.seconds(BROWSER, Kind::Active), 9);
    }

    #[test]
    fn sound_of_the_app_in_front_is_activity() {
        let mut recording = Recording::default();
        // Sound is only looked for every five seconds.
        recording.run(0..=1800, Some(BROWSER), |s| s - s % 5);
        assert_eq!(recording.seconds(BROWSER, Kind::Active), 1800);
    }

    #[test]
    fn sleep_and_lock_count_as_nothing() {
        let mut recording = Recording::default();
        recording.run(0..=60, Some(EDITOR), |s| s);
        // Five minutes of sleep: nobody looked.
        recording.run(360..=400, Some(EDITOR), |s| s);
        // Five minutes locked; locking takes a key, which is input.
        recording.run(401..=700, None, |_| 401);
        recording.run(701..=711, Some(EDITOR), |s| s);
        // 60 before the sleep, 41 until the lock, 10 after it.
        assert_eq!(recording.seconds(EDITOR, Kind::Active), 111);
        assert_eq!(recording.seconds(EDITOR, Kind::Idle), 0);
    }
}
