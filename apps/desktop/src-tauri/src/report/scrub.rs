// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

//! Takes out of an error's text what could tell whose PC or whose account it is from: file
//! paths, links, long numbers, long codes, and every character that is not ASCII.

/// A UID has nine or ten digits; error codes and the like are shorter.
const LONG_NUMBER: usize = 7;
/// Keys, hashes and security identifiers; the names in the app's own text are shorter.
const LONG_CODE: usize = 24;

pub(super) fn scrub(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut before = None;
    let mut rest = text;
    while let Some(first) = rest.chars().next() {
        let taken = link(rest, before, &mut out)
            .or_else(|| path(rest, before, &mut out))
            .or_else(|| code(rest, before, &mut out))
            .or_else(|| hex(rest, before, &mut out))
            .or_else(|| number(rest, &mut out))
            .unwrap_or_else(|| {
                // The app's own text is English; a name can be in any script.
                out.push(if first.is_ascii_graphic() { first } else { ' ' });
                first.len_utf8()
            });
        before = rest[..taken].chars().next_back();
        rest = &rest[taken..];
        // A line's end as `Debug` writes it is no letter to go on from.
        if text[..text.len() - rest.len()].ends_with("\\n") {
            before = Some('\n');
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// An http link keeps its host, as in "https://example.com/..."; any other is "<link>".
fn link(rest: &str, before: Option<char>, out: &mut String) -> Option<usize> {
    let part = |c: char| c.is_ascii_alphanumeric() || "+.-".contains(c);
    if before.is_some_and(part) {
        return None;
    }
    let scheme = &rest[..rest.find(|c| !part(c)).unwrap_or(rest.len())];
    // One letter is a drive.
    let after = rest[scheme.len()..]
        .strip_prefix("://")
        .filter(|_| scheme.len() > 1)?;
    if !matches!(scheme, "http" | "https") {
        out.push_str("<link>");
        return Some(scheme.len() + 3 + path_end(after));
    }
    let end = after
        .find(|c: char| c.is_whitespace() || "\"'`<>".contains(c))
        .unwrap_or(after.len());
    let (host, more) = after[..end].split_at(after[..end].find(['/', '?', '#']).unwrap_or(end));
    let named = !host.is_empty()
        && host
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || ".-:".contains(c));
    if named {
        out.push_str(scheme);
        out.push_str("://");
        out.push_str(host);
        if !more.is_empty() {
            out.push_str("/...");
        }
    } else {
        out.push_str("<link>");
    }
    Some(scheme.len() + 3 + end)
}

/// "<path>" of a file path that starts at a drive or a root. A path may have spaces in it,
/// so it goes on to a quote, to the line's end or to ": ", whatever else that takes along.
fn path(rest: &str, before: Option<char>, out: &mut String) -> Option<usize> {
    let mut chars = rest.chars();
    let (first, second, third) = (chars.next()?, chars.next()?, chars.next());
    let apart = before.is_none_or(|c| !c.is_ascii_alphanumeric());
    let opens =
        before.is_none_or(|c| !c.is_ascii() || c.is_whitespace() || "\"'`=([{,:>".contains(c));
    let name = |c: char| c.is_alphanumeric() || "._~-".contains(c);
    let found = match first {
        // C:\ and C:/
        _ if first.is_ascii_alphabetic() => {
            apart && second == ':' && matches!(third, Some('\\' | '/'))
        }
        // \\server\share and \Users
        '\\' => opens && (second == '\\' || name(second)),
        // /home and //server/share
        '/' => opens && (name(second) || (second == '/' && third.is_some_and(name))),
        '~' => opens && second == '/',
        _ => false,
    };
    if !found {
        return None;
    }
    out.push_str("<path>");
    Some(path_end(rest))
}

fn path_end(rest: &str) -> usize {
    let end = rest
        .find(|c: char| "\"`<>|\r\n".contains(c))
        .unwrap_or(rest.len());
    rest[..end].find(": ").unwrap_or(end)
}

/// "<code>" of a long run of letters and digits.
fn code(rest: &str, before: Option<char>, out: &mut String) -> Option<usize> {
    let part = |c: char| c.is_ascii_alphanumeric() || "_+/%-".contains(c);
    if before.is_some_and(part) {
        return None;
    }
    let end = rest.find(|c| !part(c)).unwrap_or(rest.len());
    let long = end >= LONG_CODE && rest[..end].contains(|c: char| c.is_ascii_digit());
    long.then(|| {
        out.push_str("<code>");
        end
    })
}

/// A Windows error code like 0x80070005 stays: its eight digits are no account's.
fn hex(rest: &str, before: Option<char>, out: &mut String) -> Option<usize> {
    if before.is_some_and(|c| c.is_ascii_alphanumeric()) {
        return None;
    }
    let digits = rest
        .strip_prefix("0x")
        .or_else(|| rest.strip_prefix("0X"))?;
    let len = digits
        .find(|c: char| !c.is_ascii_alphanumeric())
        .unwrap_or(digits.len());
    let code = (1..=8).contains(&len) && digits[..len].chars().all(|c| c.is_ascii_hexdigit());
    code.then(|| {
        out.push_str(&rest[..len + 2]);
        len + 2
    })
}

/// "<n>" of a long number; a short one stays.
fn number(rest: &str, out: &mut String) -> Option<usize> {
    let len = rest
        .find(|c: char| !c.is_ascii_digit())
        .unwrap_or(rest.len());
    if len == 0 {
        return None;
    }
    out.push_str(if len >= LONG_NUMBER {
        "<n>"
    } else {
        &rest[..len]
    });
    Some(len)
}

#[cfg(test)]
mod tests {
    use super::scrub;

    /// Made up: a nickname, in Chinese.
    const NICKNAME: &str = "\u{865a}\u{6784}\u{7684}\u{6635}\u{79f0}";

    #[test]
    fn paths_go_whatever_holds_them() {
        for (text, scrubbed) in [
            (
                r"opening C:\Users\made-up-user\My Files\a.json: denied (os error 5)",
                "opening <path>: denied (os error 5)",
            ),
            (
                r#"error="could not rename C:\\Users\\made-up-user\\a.tmp to D:/made-up-user/a.json""#,
                r#"error="could not rename <path>""#,
            ),
            (r"\\?\C:\Users\made-up-user\a.json is locked", "<path>"),
            (
                r"task \Moongazer\made-up-user did not start: (os error 2)",
                "task <path>: (os error 2)",
            ),
            (
                "reading /home/made-up-user/.config/a.json: No such file (os error 2)",
                "reading <path>: No such file (os error 2)",
            ),
            (
                "opening \u{201c}/home/made-up-user/a.json\u{201d}: denied",
                "opening <path>: denied",
            ),
            (
                r#"Failed("not read\n/home/made-up-user/a.json")"#,
                r#"Failed("not read\n<path>")"#,
            ),
            ("moved->/home/made-up-user", "moved-><path>"),
            ("no folder at ~/made-up-user", "no folder at <path>"),
            ("share=//made-up-pc/made-up-user", "share=<path>"),
            // Not paths.
            (
                "downloaded 3 / 25 of cache/public/index.json",
                "downloaded 3 / 25 of cache/public/index.json",
            ),
            (
                "moongazer::capture::service and/or text/plain",
                "moongazer::capture::service and/or text/plain",
            ),
        ] {
            assert_eq!(scrub(text), scrubbed, "{text}");
        }
        let named = scrub(&format!(r"saving C:\{NICKNAME}\{NICKNAME}.json failed"));
        assert_eq!(named, "saving <path>");
    }

    #[test]
    fn links_keep_at_most_their_host() {
        let wish = concat!(
            "https://made-up.example/wish/log?auth",
            "key=made%2Bup&uid=123456789"
        );
        for (text, scrubbed) in [
            (
                format!("error sending request for url ({wish})"),
                "error sending request for url (https://made-up.example/...",
            ),
            (
                "http://127.0.0.1:1420 refused".to_owned(),
                "http://127.0.0.1:1420 refused",
            ),
            (
                "https://made-up-user:made-up@made-up.example/a".to_owned(),
                "<link>",
            ),
            (
                "open file:///C:/Users/Made Up User/a.json: denied".to_owned(),
                "open <link>: denied",
            ),
            (
                r#"link="moongazer://made-up-user" was not opened"#.to_owned(),
                r#"link="<link>" was not opened"#,
            ),
            ("a://made-up-user/a".to_owned(), "<path>"),
        ] {
            assert_eq!(scrub(&text), scrubbed, "{text}");
        }
    }

    #[test]
    fn long_numbers_and_codes_go_and_error_codes_stay() {
        for (text, scrubbed) in [
            ("account 123456789 of 1234567890", "account <n> of <n>"),
            ("uid=123456789, level 60", "uid=<n>, level 60"),
            ("id1234567", "id<n>"),
            ("12345\u{200b}6789", "12345 6789"),
            ("key=made%2Bup1%2Fmade%2Bup2%2Fmade", "key=<code>"),
            (
                "(os error 10054) status 503 code 0x80070005",
                "(os error 10054) status 503 code 0x80070005",
            ),
            ("code 0x1234567890abcdef1234567890", "code <code>"),
            ("key bWFkZS11cC1rZXktbWFkZS11cC1rZXk9", "key <code>"),
            (
                "user S-1-5-21-1234567890-1234567890-1234567890-1001",
                "user <code>",
            ),
            ("id 01234567-89ab-cdef-0123-456789abcdef", "id <code>"),
            (
                "CurrentMajorVersionNumber is missing",
                "CurrentMajorVersionNumber is missing",
            ),
        ] {
            assert_eq!(scrub(text), scrubbed, "{text}");
        }
    }

    #[test]
    fn only_ascii_is_left() {
        let text = format!(
            "{NICKNAME} said\t\u{62d2}\u{7edd}\u{8bbf}\u{95ee}\u{3002}\n(os error 5) caf\u{e9}"
        );
        assert_eq!(scrub(&text), "said (os error 5) caf");
        assert_eq!(scrub(""), "");
        assert_eq!(scrub(NICKNAME), "");
    }
}
