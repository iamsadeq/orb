//! Where the widget goes. Plain arithmetic in physical pixels.

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Area {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

/// Top-left corner for a card saved at `wanted`, kept inside the work area.
pub fn card(wanted: (i32, i32), size: (i32, i32), work: Area) -> (i32, i32) {
    (
        clamp(wanted.0, work.left, work.right - size.0),
        clamp(wanted.1, work.top, work.bottom - size.1),
    )
}

/// The strip only keeps its height: it always touches the right edge.
pub fn strip(wanted_top: i32, size: (i32, i32), work: Area) -> (i32, i32) {
    (
        work.right - size.0,
        clamp(wanted_top, work.top, work.bottom - size.1),
    )
}

/// "1520,-40", as it is kept in the settings.
pub fn parse_position(text: &str) -> Option<(i32, i32)> {
    let (x, y) = text.split_once(',')?;
    Some((x.parse().ok()?, y.parse().ok()?))
}

/// Top-left wins when the widget is larger than the screen.
fn clamp(value: i32, low: i32, high: i32) -> i32 {
    value.min(high).max(low)
}

#[cfg(test)]
mod tests {
    use super::*;

    const WORK: Area = Area {
        left: 0,
        top: 0,
        right: 1920,
        bottom: 1032,
    };

    #[test]
    fn saved_positions_are_read_back() {
        assert_eq!(parse_position("1520,-40"), Some((1520, -40)));
        assert_eq!(parse_position("1520"), None);
        assert_eq!(parse_position("a,b"), None);
    }

    #[test]
    fn card_stays_where_it_was_put() {
        assert_eq!(card((300, 200), (400, 500), WORK), (300, 200));
    }

    #[test]
    fn card_from_a_missing_screen_comes_back_into_view() {
        assert_eq!(card((3000, 900), (400, 500), WORK), (1520, 532));
        assert_eq!(card((-900, -40), (400, 500), WORK), (0, 0));
    }

    #[test]
    fn strip_sticks_to_the_right_edge_of_its_screen() {
        let second = Area {
            left: 1920,
            top: 0,
            right: 3840,
            bottom: 1032,
        };
        assert_eq!(strip(100, (70, 205), WORK), (1850, 100));
        assert_eq!(strip(2000, (70, 205), second), (3770, 827));
    }

    #[test]
    fn oversized_widget_shows_its_top() {
        assert_eq!(card((10, 10), (400, 2000), WORK), (10, 0));
    }
}
