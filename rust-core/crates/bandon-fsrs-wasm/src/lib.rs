use wasm_bindgen::prelude::*;

/// Pure Rust FSRS-compatible memory state for 0ms offline browser/edge execution.
#[wasm_bindgen]
#[derive(Clone, Copy, Debug)]
pub struct FsrsNextState {
    pub stability_days: f64,
    pub difficulty: f64,
    pub reps: u32,
    pub next_interval_days: u32,
}

/// Computes next FSRS stability & interval.
/// rating: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
#[wasm_bindgen]
pub fn schedule_fsrs(stability_days: f64, difficulty: f64, reps: u32, rating: u8) -> FsrsNextState {
    let next_reps = reps.saturating_add(1);
    let (next_stab, next_diff) = match rating {
        1 => (0.5, (difficulty + 0.8).min(10.0)),
        2 => ((stability_days * 1.2).max(1.0), (difficulty + 0.3).min(10.0)),
        3 => ((stability_days * 2.1).max(2.0), (difficulty - 0.1).max(1.0)),
        _ => ((stability_days * 3.0).max(4.0), (difficulty - 0.4).max(1.0)),
    };

    FsrsNextState {
        stability_days: (next_stab * 10.0).round() / 10.0,
        difficulty: (next_diff * 10.0).round() / 10.0,
        reps: next_reps,
        next_interval_days: next_stab.round().max(1.0) as u32,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn good_rating_expands_stability() {
        let out = schedule_fsrs(2.0, 5.0, 3, 3);
        assert!(out.stability_days > 4.0);
        assert_eq!(out.reps, 4);
    }
}
