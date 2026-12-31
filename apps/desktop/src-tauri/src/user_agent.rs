// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

use std::sync::LazyLock;

use crate::update::{RELEASE_IDENTIFIER, is_test_build};

pub(crate) fn moongazer() -> &'static str {
    static AGENT: LazyLock<String> = LazyLock::new(|| format!("Moongazer/{}", version()));
    &AGENT
}

/// The version servers are told: it keeps the dev branch's, test and unoptimized builds, and
/// their errors, apart from the release of the same number.
pub(crate) fn version() -> &'static str {
    static VERSION: LazyLock<String> = LazyLock::new(|| {
        let suffix = suffix(env!("MOONGAZER_IDENTIFIER"), cfg!(debug_assertions));
        format!("{}{suffix}", env!("CARGO_PKG_VERSION"))
    });
    &VERSION
}

fn suffix(identifier: &str, unoptimized: bool) -> &'static str {
    if is_test_build(identifier) {
        "-beta"
    } else if unoptimized || identifier != RELEASE_IDENTIFIER {
        "-dev"
    } else {
        ""
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_release_goes_by_its_bare_version() {
        assert_eq!(suffix(RELEASE_IDENTIFIER, false), "");
        assert_eq!(suffix(RELEASE_IDENTIFIER, true), "-dev");
        assert_eq!(
            suffix("io.github.capybara-sea.moongazer.dev", false),
            "-dev"
        );
        let test = "io.github.capybara-sea.moongazer.made-up-test";
        assert_eq!(suffix(test, false), "-beta");
    }
}
